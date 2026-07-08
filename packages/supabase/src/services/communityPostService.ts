import { Platform } from 'react-native';
import { supabase } from '../config/supabase';
import { localDb } from '../sqliteDb';
import { queueOfflineOperation, getIsOnline, subscribeToTable, notifyTableSubscribers } from '../sqliteSync';
import type { CommunityPostRow, CommunityPostType, CommunityMediaType } from '../types/database';
import * as FileSystem from 'expo-file-system/legacy';
import { useUploadStore } from '@music-app/store';
import { 
  uploadToCloudinary, 
  savePendingUpload, 
  clearPendingUpload,
  type UploadProgress
} from './mediaService';

export type { CommunityPostRow as CommunityPost, CommunityPostType, CommunityMediaType };

interface CreateCommunityPostInput {
  authorId: string;
  authorName: string;
  authorRole: 'Instructor' | 'Student' | 'Other';
  postType: CommunityPostType;
  title: string;
  text: string;
  mediaType?: CommunityMediaType | null;
  mediaUrl?: string | null;
  youtubeId?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  uploadType?: string | null;
}

const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export const createCommunityPost = async (input: CreateCommunityPostInput): Promise<string> => {
  const postId = generateUUID();
  const dbData = {
    id: postId,
    author_id: input.authorId,
    author_name: input.authorName,
    author_role: input.authorRole,
    post_type: input.postType,
    title: input.title,
    text_content: input.text,
    media_type: input.mediaType ?? null,
    media_url: input.mediaUrl ?? null,
    youtube_id: input.youtubeId ?? null,
    file_name: input.fileName ?? null,
    file_size: input.fileSize ?? null,
    upload_type: input.uploadType ?? null,
    likes: {},
    likes_count: 0,
    comments_count: 0,
    created_at: new Date().toISOString(),
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('community_posts').insert(dbData);
    if (error) throw error;
  } else {
    await localDb.insert('community_posts', dbData);
    await queueOfflineOperation('community_posts', 'INSERT', postId, dbData);
    notifyTableSubscribers('community_posts');
  }
  return postId;
};

export const getCommunityPosts = async (): Promise<CommunityPostRow[]> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('community_posts')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data ?? [];
  } else {
    const rows = await localDb.list('community_posts', undefined, [], 'created_at DESC');
    return rows as CommunityPostRow[];
  }
};

export const deleteCommunityPost = async (postId: string): Promise<void> => {
  if (Platform.OS === 'web') {
    const { error } = await supabase.from('community_posts').delete().eq('id', postId);
    if (error) throw error;
  } else {
    await localDb.delete('community_posts', postId);
    await queueOfflineOperation('community_posts', 'DELETE', postId, null);
    notifyTableSubscribers('community_posts');
  }
};

export const subscribeToCommunityPosts = (callback: (posts: CommunityPostRow[]) => void): (() => void) => {
  const loadPosts = async () => {
    try {
      const posts = await getCommunityPosts();
      callback(posts);
    } catch (e) {
      console.error('Error loading community posts in subscription:', e);
    }
  };

  // Initial load
  loadPosts();

  if (Platform.OS === 'web') {
    const channel = supabase
      .channel('public:community_posts_feed')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'community_posts' },
        () => {
          loadPosts();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  } else {
    const unsubscribe = subscribeToTable('community_posts', () => {
      loadPosts();
    });
    return unsubscribe;
  }
};

export const processCapturedCommunityPostMedia = async (
  uri: string,
  mediaType: CommunityMediaType,
  input: Omit<CreateCommunityPostInput, 'mediaUrl' | 'fileName' | 'fileSize' | 'mediaType'>,
  onProgress: (progress: UploadProgress) => void,
  onComplete: (postId: string) => void,
  onError: (error: string) => void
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
      console.log('📶 Offline detected in processCapturedCommunityPostMedia. Saving locally...');
      
      const safeFilename = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const localUri = FileSystem.documentDirectory + safeFilename;
      
      await FileSystem.copyAsync({
        from: uri,
        to: localUri
      });
      
      console.log(`📦 Media file copied to local storage: ${localUri}`);

      updateUpload(uploadId, { status: 'processing', chunkInfo: 'Saving to local database...', progress: 99 });

      const postId = await createCommunityPost({
        ...input,
        mediaType,
        mediaUrl: localUri,
        fileName,
        fileSize,
      });

      updateUpload(uploadId, { status: 'completed', progress: 100, chunkInfo: 'Saved offline! Will sync when online.' });

      onProgress({
        id: uploadId,
        name: fileName,
        progress: 100,
        status: 'completed',
        chunkInfo: 'Saved offline! Will sync when online.',
      });

      onComplete(postId);
      return;
    }

    await savePendingUpload({
      id: uploadId,
      uri,
      fileName,
      mediaType: mediaType as any,
      timestamp: Date.now(),
      fileSize,
    });

    const cloudinaryResponse = await uploadToCloudinary(uri, mediaType as any, (percent) => {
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

    const postId = await createCommunityPost({
      ...input,
      mediaType,
      mediaUrl: cloudinaryResponse.secure_url,
      fileName,
      fileSize,
    });

    await clearPendingUpload();

    updateUpload(uploadId, { status: 'completed', progress: 100, chunkInfo: 'Completed!' });

    onProgress({
      id: uploadId,
      name: fileName,
      progress: 100,
      status: 'completed',
      chunkInfo: 'Completed!',
    });

    onComplete(postId);
  } catch (error: any) {
    console.error('❌ Upload failed:', error);
    updateUpload(uploadId, { status: 'failed', error: error.message || 'Upload failed' });
    onError(error.message || 'Upload failed');
  }
};

