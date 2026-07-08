import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { useUploadStore } from '@music-app/store';
import { supabase } from '../config/supabase';
import { localDb } from '../sqliteDb';
import { queueOfflineOperation, getIsOnline, subscribeToTable, notifyTableSubscribers } from '../sqliteSync';
import { getLocalMediaUri } from '../localCache';

const PENDING_UPLOAD_KEY = "pendingUpload";
const CLOUD_NAME = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

export type MediaType = 'video' | 'audio' | 'image' | 'pdf' | 'youtube' | 'facebook' | 'instagram' | 'tiktok';

export interface UploadProgress {
  id: string;
  name: string;
  progress: number;
  status: 'uploading' | 'completed' | 'failed' | 'recovering' | 'processing';
  chunkInfo?: string;
  error?: string;
}

export interface VideoChapter {
  id: string;
  title: string;
  timestamp: number;
}

export interface MediaMetadata {
  id: string;
  uri: string;
  fileName: string;
  mediaType: MediaType;
  timestamp: number;
  fileSize?: number;
  chapters?: VideoChapter[];
}

export interface FeedResponse {
  items: any[];
  lastDoc: any | null;
}

const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export const savePendingUpload = async (metadata: MediaMetadata): Promise<void> => {
  try {
    await AsyncStorage.setItem(PENDING_UPLOAD_KEY, JSON.stringify(metadata));
  } catch (error) {
    console.error('❌ Failed to save pending upload:', error);
  }
};

export const clearPendingUpload = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(PENDING_UPLOAD_KEY);
  } catch (error) {
    console.error('❌ Failed to clear pending upload:', error);
  }
};

export const checkPendingRecovery = async (): Promise<MediaMetadata | null> => {
  try {
    const metadataStr = await AsyncStorage.getItem(PENDING_UPLOAD_KEY);
    if (metadataStr) {
      const metadata: MediaMetadata = JSON.parse(metadataStr);
      const fileInfo = await FileSystem.getInfoAsync(metadata.uri);
      if (fileInfo.exists && fileInfo.size > 0) {
        return metadata;
      } else {
        await clearPendingUpload();
      }
    }
    return null;
  } catch (error) {
    console.error('Error checking pending recovery:', error);
    return null;
  }
};

export const registerOngoingRecording = async (uri: string, mediaType: MediaType): Promise<void> => {
  const fileName = uri.split('/').pop() || `${mediaType}_ongoing`;
  await savePendingUpload({
    id: `ongoing_${Date.now()}`,
    uri,
    fileName,
    mediaType,
    timestamp: Date.now(),
  });
};

export const uploadToCloudinary = async (
  uri: string,
  mediaType: MediaType,
  onProgress: (percent: number) => void
): Promise<{ secure_url: string; public_id: string; type: string }> => {
  const resourceType = mediaType === 'video' || mediaType === 'audio' ? 'video' : 'image';
  const apiUrl = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`;

  const formData = new FormData();
  const fileName = uri.split('/').pop() || `upload.${mediaType === 'video' ? 'mp4' : 'jpg'}`;

  // @ts-ignore
  formData.append('file', {
    uri: Platform.OS === 'android' ? uri : uri.replace('file://', ''),
    name: fileName,
    type: mediaType === 'video' ? 'video/mp4' : mediaType === 'audio' ? 'audio/mpeg' : 'image/jpeg',
  });

  formData.append('upload_preset', UPLOAD_PRESET || '');

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', apiUrl);

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        const percentComplete = Math.round((e.loaded / e.total) * 100);
        onProgress(percentComplete);
      }
    });

    xhr.onload = () => {
      if (xhr.status === 200) {
        const response = JSON.parse(xhr.responseText);
        resolve({
          secure_url: response.secure_url,
          public_id: response.public_id,
          type: resourceType,
        });
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}: ${xhr.responseText}`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.send(formData);
  });
};

export const uploadToCloudinaryChunked = async (
  uri: string,
  mediaType: MediaType,
  onProgress: (percent: number) => void
): Promise<{ secure_url: string; public_id: string; type: string }> => {
  return uploadToCloudinary(uri, mediaType, onProgress);
};

export const saveToFirebase = async (
  cloudinaryResponse: { secure_url: string; public_id: string },
  fileName: string,
  fileSize: number,
  type: string,
  chapters: VideoChapter[] = [],
  title?: string
): Promise<string> => {
  const mediaId = generateUUID();
  const userId = (await supabase.auth.getUser()).data.user?.id || 'anonymous';

  let studentName = 'Anonymous';
  let studentEmail = '';
  let instructorId = userId;
  let isInstructorMedia = false;

  const isOnline = getIsOnline();
  let userProfile: any = null;

  if (Platform.OS === 'web' || isOnline) {
    try {
      const { data: profile } = await supabase.from('users').select('*').eq('id', userId).single();
      userProfile = profile;
      if (userProfile) {
        studentName = `${userProfile.first_name} ${userProfile.last_name}`.trim();
        studentEmail = userProfile.email_address || '';
        isInstructorMedia = userProfile.account_type !== 'Student';
      }

      const { data: links } = await supabase.from('student_instructor_links').select('instructor_id').eq('student_id', userId).limit(1);
      if (links && links.length > 0) {
        instructorId = links[0].instructor_id;
      }
    } catch (netErr) {
      console.warn('Network request failed during saveToFirebase user metadata lookup, falling back to local DB:', netErr);
    }
  }

  if (Platform.OS !== 'web' && (!userProfile || instructorId === userId)) {
    try {
      const localUserProfile = await localDb.get('users', userId);
      if (localUserProfile) {
        studentName = `${localUserProfile.first_name} ${localUserProfile.last_name}`.trim();
        studentEmail = localUserProfile.email_address || '';
        isInstructorMedia = localUserProfile.account_type !== 'Student';
      }

      const localLinks = await localDb.list('student_instructor_links', 'student_id = ?', [userId]);
      if (localLinks && localLinks.length > 0) {
        instructorId = localLinks[0].instructor_id;
      }
    } catch (sqliteErr) {
      console.error('Failed to read user metadata from local SQLite DB:', sqliteErr);
    }
  }

  const dbData = {
    id: mediaId,
    submission_id: null,
    student_id: userId === 'anonymous' ? null : userId,
    student_name: studentName,
    student_email: studentEmail,
    instructor_id: instructorId,
    media_url: cloudinaryResponse.secure_url,
    media_type: type === 'audio' ? 'audio' : 'video',
    file_name: fileName,
    title: title || 'Shared Media',
    notes: '',
    file_size: fileSize,
    upload_type: 'Performance',
    is_instructor_media: isInstructorMedia,
    likes: {},
    likes_count: 0,
    comments_count: 0,
    shared_at: new Date().toISOString(),
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('performances').insert(dbData);
    if (error) throw error;
  } else {
    await localDb.insert('performances', dbData);
    await queueOfflineOperation('performances', 'INSERT', mediaId, dbData);
  }
  return mediaId;
};

export const saveSocialToFirebase = async (
  url: string,
  type: string,
  title?: string
): Promise<string> => {
  const mediaId = generateUUID();
  const userId = (await supabase.auth.getUser()).data.user?.id || 'anonymous';

  let studentName = 'Anonymous';
  let studentEmail = '';
  let instructorId = userId;
  let isInstructorMedia = false;

  const isOnline = getIsOnline();
  let userProfile: any = null;

  if (Platform.OS === 'web' || isOnline) {
    try {
      const { data: profile } = await supabase.from('users').select('*').eq('id', userId).single();
      userProfile = profile;
      if (userProfile) {
        studentName = `${userProfile.first_name} ${userProfile.last_name}`.trim();
        studentEmail = userProfile.email_address || '';
        isInstructorMedia = userProfile.account_type !== 'Student';
      }

      const { data: links } = await supabase.from('student_instructor_links').select('instructor_id').eq('student_id', userId).limit(1);
      if (links && links.length > 0) {
        instructorId = links[0].instructor_id;
      }
    } catch (netErr) {
      console.warn('Network request failed during saveSocialToFirebase user metadata lookup, falling back to local DB:', netErr);
    }
  }

  if (Platform.OS !== 'web' && (!userProfile || instructorId === userId)) {
    try {
      const localUserProfile = await localDb.get('users', userId);
      if (localUserProfile) {
        studentName = `${localUserProfile.first_name} ${localUserProfile.last_name}`.trim();
        studentEmail = localUserProfile.email_address || '';
        isInstructorMedia = localUserProfile.account_type !== 'Student';
      }

      const localLinks = await localDb.list('student_instructor_links', 'student_id = ?', [userId]);
      if (localLinks && localLinks.length > 0) {
        instructorId = localLinks[0].instructor_id;
      }
    } catch (sqliteErr) {
      console.error('Failed to read user metadata from local SQLite DB:', sqliteErr);
    }
  }

  const dbData = {
    id: mediaId,
    submission_id: null,
    student_id: userId === 'anonymous' ? null : userId,
    student_name: studentName,
    student_email: studentEmail,
    instructor_id: instructorId,
    media_url: url,
    media_type: type === 'audio' ? 'audio' : 'video',
    file_name: 'social_video',
    title: title || 'Social Video',
    notes: '',
    file_size: 0,
    upload_type: 'Performance',
    is_instructor_media: isInstructorMedia,
    likes: {},
    likes_count: 0,
    comments_count: 0,
    shared_at: new Date().toISOString(),
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('performances').insert(dbData);
    if (error) throw error;
  } else {
    await localDb.insert('performances', dbData);
    await queueOfflineOperation('performances', 'INSERT', mediaId, dbData);
  }
  return mediaId;
};

export const updateChapters = async (
  postId: string,
  chapters: VideoChapter[],
  options?: { collectionName?: string; parentId?: string }
): Promise<void> => {
  const dbUpdates = { id: postId, updated_at: new Date().toISOString() };
  if (Platform.OS === 'web') {
    await supabase.from('performances').update(dbUpdates).eq('id', postId);
  } else {
    await localDb.update('performances', dbUpdates, postId);
    await queueOfflineOperation('performances', 'UPDATE', postId, dbUpdates);
  }
};

export const getMediaFeed = async (lastDoc: any = null, pageSize: number = 5): Promise<FeedResponse> => {
  if (Platform.OS === 'web') {
    let q = supabase
      .from('performances')
      .select('*')
      .order('shared_at', { ascending: false })
      .limit(pageSize);

    if (lastDoc) {
      q = q.lt('shared_at', lastDoc);
    }

    const { data, error } = await q;
    if (error) throw error;

    const items = (data ?? []).map((row) => ({
      id: row.id,
      ...row,
      url: row.media_url,
      type: row.media_type,
      likesCount: row.likes_count,
      commentsCount: row.comments_count,
      createdAt: row.shared_at,
    }));

    const nextLastDoc = data && data.length > 0 ? data[data.length - 1].shared_at : null;
    return { items, lastDoc: nextLastDoc };
  } else {
    let rows = [];
    if (lastDoc) {
      rows = await localDb.list('performances', 'shared_at < ?', [lastDoc], 'shared_at DESC');
    } else {
      rows = await localDb.list('performances', undefined, [], 'shared_at DESC');
    }

    const paged = rows.slice(0, pageSize);
    const items = paged.map((row) => ({
      id: row.id,
      ...row,
      url: row.media_url,
      type: row.media_type,
      likesCount: row.likes_count,
      commentsCount: row.comments_count,
      createdAt: row.shared_at,
    }));

    const nextLastDoc = paged.length > 0 ? paged[paged.length - 1].shared_at : null;
    return { items, lastDoc: nextLastDoc };
  }
};

export const toggleMediaLike = async (postId: string, userId: string, isLiked: boolean): Promise<void> => {
  if (Platform.OS === 'web') {
    const { data } = await supabase.from('performances').select('likes').eq('id', postId).single();
    const likes = { ...(data?.likes || {}) };
    if (isLiked) {
      delete likes[userId];
    } else {
      likes[userId] = true;
    }
    const likesCount = Object.keys(likes).length;
    await supabase.from('performances').update({ likes, likes_count: likesCount }).eq('id', postId);
  } else {
    const post = await localDb.get('performances', postId);
    if (post) {
      const likes = { ...(post.likes || {}) };
      if (isLiked) {
        delete likes[userId];
      } else {
        likes[userId] = true;
      }
      const likesCount = Object.keys(likes).length;
      const updates = { likes, likes_count: likesCount };
      await localDb.update('performances', updates, postId);
      await queueOfflineOperation('performances', 'UPDATE', postId, { id: postId, ...updates });
    }
  }
};

export const addComment = async (
  postId: string,
  userId: string,
  userName: string,
  text: string,
  collectionName: string = 'media'
): Promise<any> => {
  const commentId = generateUUID();
  const dbData = {
    id: commentId,
    media_id: postId,
    author_id: userId,
    author_name: userName,
    text_content: text,
  };

  const table = collectionName === 'communityPosts' ? 'community_posts' : 'performances';

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('media_comments').insert(dbData);
    if (error) throw error;

    const { data: post } = await supabase.from(table).select('comments_count').eq('id', postId).single();
    const currentCount = post?.comments_count || 0;
    await supabase.from(table).update({ comments_count: currentCount + 1 }).eq('id', postId);
  } else {
    await localDb.insert('media_comments', dbData);
    await queueOfflineOperation('media_comments', 'INSERT', commentId, dbData);
    notifyTableSubscribers('media_comments');

    const post = await localDb.get(table, postId);
    if (post) {
      const currentCount = post.comments_count || 0;
      await localDb.update(table, { comments_count: currentCount + 1 }, postId);
      await queueOfflineOperation(table, 'UPDATE', postId, { id: postId, comments_count: currentCount + 1 });
      notifyTableSubscribers(table);
    }
  }

  return {
    id: commentId,
    userId,
    userName,
    text,
    createdAt: new Date().toISOString(),
  };
};

export const subscribeToComments = (postId: string, callback: (comments: any[]) => void) => {
  if (Platform.OS === 'web') {
    const channel = supabase
      .channel(`comments-${postId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'media_comments', filter: `media_id=eq.${postId}` },
        async () => {
          const { data } = await supabase
            .from('media_comments')
            .select('*')
            .eq('media_id', postId)
            .order('created_at', { ascending: true });
          callback(
            (data ?? []).map((c) => ({
              id: c.id,
              userId: c.author_id,
              userName: c.author_name,
              text: c.text_content,
              createdAt: c.created_at,
            }))
          );
        }
      )
      .subscribe();

    // Initial load
    supabase
      .from('media_comments')
      .select('*')
      .eq('media_id', postId)
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        if (data) {
          callback(
            data.map((c) => ({
              id: c.id,
              userId: c.author_id,
              userName: c.author_name,
              text: c.text_content,
              createdAt: c.created_at,
            }))
          );
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  } else {
    // SQLite local query and callback
    const loadLocal = () => {
      localDb
        .list('media_comments', 'media_id = ?', [postId], 'created_at ASC')
        .then((rows) => {
          callback(
            rows.map((c) => ({
              id: c.id,
              userId: c.author_id,
              userName: c.author_name,
              text: c.text_content,
              createdAt: c.created_at,
            }))
          );
        })
        .catch(console.error);
    };

    loadLocal();

    const unsubscribe = subscribeToTable('media_comments', () => {
      loadLocal();
    });
    return unsubscribe;
  }
};

export const pickMedia = async (mediaType: MediaType): Promise<string | null> => {
  try {
    let result;
    const options: ImagePicker.ImagePickerOptions = {
      allowsEditing: true,
      quality: 1,
    };

    if (mediaType === 'image') {
      result = await ImagePicker.launchImageLibraryAsync({ ...options, mediaTypes: ImagePicker.MediaTypeOptions.Images });
    } else if (mediaType === 'video') {
      result = await ImagePicker.launchImageLibraryAsync({ ...options, mediaTypes: ImagePicker.MediaTypeOptions.Videos });
    } else {
      result = await ImagePicker.launchImageLibraryAsync({ ...options, mediaTypes: ImagePicker.MediaTypeOptions.All });
    }

    if (!result.canceled && result.assets && result.assets.length > 0) {
      return result.assets[0].uri;
    }
    return null;
  } catch (error) {
    console.error('Error picking media:', error);
    return null;
  }
};

export const processCapturedMedia = async (
  uri: string,
  mediaType: MediaType,
  onProgress: (progress: UploadProgress) => void,
  onComplete: (url: string) => void,
  onError: (error: string) => void,
  title?: string
): Promise<void> => {
  const { addUpload, updateUpload } = useUploadStore.getState();
  const fileName = uri.split('/').pop() || `${mediaType}_${Date.now()}`;
  const uploadId = `upload_${Date.now()}`;

  try {
    const fileInfo = await FileSystem.getInfoAsync(uri);
    const fileSize = fileInfo.exists ? fileInfo.size : 0;

    addUpload({
      id: uploadId,
      name: fileName,
      progress: 0,
      status: 'uploading',
      chunkInfo: 'Starting upload...',
    });

    onProgress({
      id: uploadId,
      name: fileName,
      progress: 0,
      status: 'uploading',
      chunkInfo: 'Starting upload...',
    });

    const isOnline = getIsOnline();
    if (!isOnline && Platform.OS !== 'web') {
      console.log('📶 Offline detected in processCapturedMedia. Saving locally...');
      
      const safeFilename = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const localUri = FileSystem.documentDirectory + safeFilename;
      
      await FileSystem.copyAsync({
        from: uri,
        to: localUri
      });
      
      console.log(`📦 Media file copied to local storage: ${localUri}`);

      const mockCloudinaryResponse = {
        secure_url: localUri,
        public_id: `offline_${Date.now()}`
      };

      updateUpload(uploadId, { status: 'processing', chunkInfo: 'Saving to local database...', progress: 99 });

      const mediaId = await saveToFirebase(mockCloudinaryResponse, fileName, fileSize, mediaType, [], title);

      updateUpload(uploadId, { status: 'completed', progress: 100, chunkInfo: 'Saved offline! Will sync when online.' });

      onProgress({
        id: uploadId,
        name: fileName,
        progress: 100,
        status: 'completed',
        chunkInfo: 'Saved offline! Will sync when online.',
      });

      onComplete(localUri);
      return;
    }

    await savePendingUpload({
      id: uploadId,
      uri,
      fileName,
      mediaType,
      timestamp: Date.now(),
      fileSize,
    });

    const cloudinaryResponse = await uploadToCloudinary(uri, mediaType, (percent) => {
      updateUpload(uploadId, { progress: percent, chunkInfo: `Uploading: ${percent}%` });
      onProgress({
        id: uploadId,
        name: fileName,
        progress: percent,
        status: 'uploading',
        chunkInfo: `Uploading: ${percent}%`,
      });
    });

    updateUpload(uploadId, { status: 'processing', chunkInfo: 'Saving to database...', progress: 99 });

    await saveToFirebase(cloudinaryResponse, fileName, fileSize, mediaType, [], title);

    await clearPendingUpload();

    updateUpload(uploadId, { status: 'completed', progress: 100, chunkInfo: 'Completed!' });

    onProgress({
      id: uploadId,
      name: fileName,
      progress: 100,
      status: 'completed',
      chunkInfo: 'Completed!',
    });

    onComplete(cloudinaryResponse.secure_url);
  } catch (error: any) {
    console.error('❌ Upload failed:', error);
    updateUpload(uploadId, { status: 'failed', error: error.message || 'Upload failed' });
    onError(error.message || 'Upload failed');
  }
};
