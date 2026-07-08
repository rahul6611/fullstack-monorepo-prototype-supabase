import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { MdPerson, MdKeyboardArrowDown, MdAudiotrack, MdImage, MdPlayArrow, MdRefresh, MdWarning, MdVideocam, MdClose, MdShare, MdDownload, MdFavorite, MdFavoriteBorder } from "react-icons/md";
import { FiFileText, FiPlus, FiMessageSquare } from "react-icons/fi";
import { FaRegMessage, FaMessage } from "react-icons/fa6";
import { downloadFile } from '../utils/downloadHelper';
import { useNavigationConfig } from "../hooks/useNavigationConfig";
import PdfViewer from './PdfViewer';
import { useAuth } from "../contexts/AuthContext";
import { fetchUserData } from "../services/userService";
import { getCommunityPerformances, getStudentPerformances, shareInstructorMediaToCommunity } from "../services/performanceService";
import { ROUTES } from "../utils/routes";
import { supabase } from "../config/supabase";

import {
  formatFileSize,
} from "../services/mediaUploadService";
import { createCommunityPost, getCommunityPosts, type CommunityPost } from "../services/communityPostService";
import "./Library.css";
import "./VideoUpload.css";
import AddMediaModal, { type SavedMediaData } from "./AddMediaModal";
import MediaComments from "./MediaComments";
import { MediaLoopToggle } from "./MediaLoopToggle";
import VideoPlayer from "./VideoPlayer";
import { buildYoutubeEmbedSrc } from "../utils/youtubeEmbed";
import { getSocialTypeLabel, parseSocialVideo } from "../utils/socialEmbed";
import { toggleLike } from "../services/socialService";

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
const CHUNK_SIZE = 5 * 1024 * 1024;
const MAX_RETRIES = 5;

interface UploadItem {
  id: string;
  url: string;
  type: string;
  fileName: string;
  progress: number;
  status: 'uploading' | 'completed' | 'failed' | 'paused' | 'recovering';
  totalChunks: number;
  uploadedChunks: number;
}

interface UploadProgress {
  fileId: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  uploadedChunks: number[];
  totalChunks: number;
  status: 'pending' | 'uploading' | 'completed' | 'failed' | 'paused';
  timestamp: number;
  lastUpdate: number;
  chunkUrls: { [key: number]: string };
}

interface UploadChunk {
  index: number;
  total: number;
  blob: Blob;
  fileId: string;
}

const chunkedUploadService = {
  async saveUploadProgress(progress: UploadProgress) {
    const db = await this.openDB();
    const tx = db.transaction('uploads', 'readwrite');
    progress.lastUpdate = Date.now();
    tx.objectStore('uploads').put(progress);
  },

  async saveChunkBlob(fileId: string, chunkIndex: number, blob: Blob) {
    const db = await this.openDB();
    const tx = db.transaction('chunks', 'readwrite');
    const key = `${fileId}_${chunkIndex}`;
    tx.objectStore('chunks').put({
      key,
      fileId,
      chunkIndex,
      blob,
      timestamp: Date.now(),
      uploaded: false
    });
  },

  async markChunkUploaded(fileId: string, chunkIndex: number) {
    const db = await this.openDB();
    const tx = db.transaction('chunks', 'readwrite');
    const key = `${fileId}_${chunkIndex}`;
    const getReq = tx.objectStore('chunks').get(key);
    getReq.onsuccess = () => {
      const chunk = getReq.result;
      if (chunk) {
        chunk.uploaded = true;
        tx.objectStore('chunks').put(chunk);
      }
    };
  },

  async getUploadProgress(fileId: string): Promise<UploadProgress | null> {
    const db = await this.openDB();
    const tx = db.transaction('uploads', 'readonly');
    return new Promise((resolve, reject) => {
      const req = tx.objectStore('uploads').get(fileId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  },

  async getAllPendingUploads(): Promise<UploadProgress[]> {
    const db = await this.openDB();
    const tx = db.transaction('uploads', 'readonly');
    return new Promise((resolve, reject) => {
      const req = tx.objectStore('uploads').getAll();
      req.onsuccess = () => {
        const result = req.result.filter((u: UploadProgress) =>
          u.status === 'paused' || u.status === 'failed' || u.status === 'uploading'
        );
        resolve(result);
      };
      req.onerror = () => reject(req.error);
    });
  },

  async getChunk(fileId: string, chunkIndex: number): Promise<Blob | null> {
    const db = await this.openDB();
    const tx = db.transaction('chunks', 'readonly');
    return new Promise((resolve, reject) => {
      const key = `${fileId}_${chunkIndex}`;
      const req = tx.objectStore('chunks').get(key);
      req.onsuccess = () => resolve(req.result?.blob || null);
      req.onerror = () => reject(req.error);
    });
  },

  async deleteChunks(fileId: string) {
    const db = await this.openDB();
    const tx = db.transaction('chunks', 'readwrite');
    const store = tx.objectStore('chunks');
    const range = IDBKeyRange.bound(`${fileId}_0`, `${fileId}_999999`);
    store.delete(range);
  },

  async deleteUpload(fileId: string) {
    const db = await this.openDB();
    const uploads = db.transaction('uploads', 'readwrite');
    uploads.objectStore('uploads').delete(fileId);
    await this.deleteChunks(fileId);
  },

  openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('MusicAppUploads', 3);
      req.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains('uploads')) {
          db.createObjectStore('uploads', { keyPath: 'fileId' });
        }
        if (!db.objectStoreNames.contains('chunks')) {
          db.createObjectStore('chunks', { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async* splitIntoChunks(file: File, fileId: string): AsyncGenerator<UploadChunk> {
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);

    for (let i = 0; i < totalChunks; i++) {
      const start = i * CHUNK_SIZE;
      const end = Math.min(start + CHUNK_SIZE, file.size);
      const blob = file.slice(start, end);

      yield {
        index: i,
        total: totalChunks,
        blob,
        fileId,
      };
    }
  },

  async uploadChunk(
    chunk: UploadChunk,
    cloudName: string,
    uploadPreset: string,
    onRetry?: (attempt: number) => void,
    signal?: AbortSignal
  ): Promise<string> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        if (signal?.aborted) throw new Error('Upload cancelled');

        await this.saveChunkBlob(chunk.fileId, chunk.index, chunk.blob);

        const formData = new FormData();
        formData.append('file', chunk.blob);
        formData.append('upload_preset', uploadPreset);
        formData.append('public_id', `${chunk.fileId}_chunk_${chunk.index}`);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 60000);

        const response = await fetch(
          `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
          {
            method: 'POST',
            body: formData,
            signal: controller.signal,
          }
        );

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        if (!data.secure_url) {
          throw new Error('No secure_url in response');
        }

        await this.markChunkUploaded(chunk.fileId, chunk.index);
        return data.secure_url;
      } catch (error) {
        console.error(`Chunk upload attempt ${attempt + 1} failed:`, error);
        lastError = error instanceof Error ? error : new Error(String(error));

        if (attempt < MAX_RETRIES - 1) {
          onRetry?.(attempt + 1);
          await new Promise(resolve =>
            setTimeout(resolve, Math.pow(2, attempt) * 1000)
          );
        }
      }
    }

    throw lastError || new Error('Chunk upload failed after retries');
  },

  async uploadFile(
    file: File,
    cloudName: string,
    uploadPreset: string,
    onProgress?: (progress: number, uploadedChunks: number, totalChunks: number) => void,
    signal?: AbortSignal
  ): Promise<{ secure_url: string; type: string; fileName: string }> {
    const fileId = `${file.name}_${Date.now()}_${Math.random()}`;
    const progress: UploadProgress = {
      fileId,
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
      uploadedChunks: [],
      totalChunks: 0,
      status: 'pending',
      timestamp: Date.now(),
      lastUpdate: Date.now(),
      chunkUrls: {},
    };

    try {
      progress.status = 'uploading';
      await this.saveUploadProgress(progress);

      let chunkCount = 0;

      for await (const chunk of this.splitIntoChunks(file, fileId)) {
        if (signal?.aborted) {
          progress.status = 'paused';
          await this.saveUploadProgress(progress);
          throw new Error('Upload paused');
        }

        if (progress.totalChunks === 0) {
          progress.totalChunks = chunk.total;
        }

        if (progress.uploadedChunks.includes(chunk.index)) {
          progress.chunkUrls[chunk.index] = '';
          chunkCount++;
          onProgress?.((chunkCount / chunk.total) * 100, chunkCount, chunk.total);
          continue;
        }

        try {
          const url = await this.uploadChunk(
            chunk,
            cloudName,
            uploadPreset,
            (attempt) => console.log(`Retrying chunk ${chunk.index + 1}/${chunk.total}`),
            signal
          );

          progress.chunkUrls[chunk.index] = url;
          progress.uploadedChunks.push(chunk.index);
          chunkCount++;

          await this.saveUploadProgress(progress);
          onProgress?.((chunkCount / chunk.total) * 100, chunkCount, chunk.total);
        } catch (error) {
          console.error(`Failed to upload chunk ${chunk.index}:`, error);
          progress.status = 'failed';
          await this.saveUploadProgress(progress);
          throw error;
        }
      }

      progress.status = 'completed';
      await this.saveUploadProgress(progress);
      await this.deleteChunks(fileId);

      return {
        secure_url: progress.chunkUrls[0],
        type: file.type.startsWith('video') ? 'video' : file.type.startsWith('audio') ? 'audio' : file.type === 'application/pdf' ? 'pdf' : 'image',
        fileName: file.name,
      };
    } catch (error) {
      if (progress.status !== 'paused') {
        progress.status = 'failed';
        await this.saveUploadProgress(progress);
      }
      throw error;
    }
  },
};

const VideoUpload = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const navigationConfig = useNavigationConfig();
  const { currentUser } = useAuth();

  const [mediaList, setMediaList] = useState<any[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [uploads, setUploads] = useState<Map<string, UploadItem>>(new Map());
  const [cameraActive, setCameraActive] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<any | null>(null);
  const [mediaPreviewLoop, setMediaPreviewLoop] = useState(false);
  const [pendingRecovery, setPendingRecovery] = useState<UploadProgress[]>([]);
  const [showRecovery, setShowRecovery] = useState(false);
  const [userData, setUserData] = useState<any>(null);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [showYoutubeInput, setShowYoutubeInput] = useState(false);
  const [performanceList, setPerformanceList] = useState<any[]>([]);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>([]);
  const [limitCount, setLimitCount] = useState(10);
  const [hasMoreMedia, setHasMoreMedia] = useState(true);
  const [hasMorePerformances, setHasMorePerformances] = useState(true);
  const [isAddMediaModalOpen, setIsAddMediaModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const formatDisplayDate = (timestamp: any) => {
    if (!timestamp) return t('communityFeed.recent');
    try {
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      return date.toLocaleString([], {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch (e) {
      return t('communityFeed.recent');
    }
  };

  const userDisplayName = useMemo(() => {
    if (userData) {
      if (userData.firstName && userData.lastName) {
        return `${userData.firstName} ${userData.lastName}`;
      }
      return (userData as any).firstName || (userData as any).lastName || (userData as any).displayName || currentUser?.displayName || t('communityFeed.unknown');
    }
    return currentUser?.displayName || t('communityFeed.unknown');
  }, [userData, currentUser]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());

  // Check for pending uploads on mount
  useEffect(() => {
    const checkPendingUploads = async () => {
      const pending = await chunkedUploadService.getAllPendingUploads();
      if (pending.length > 0) {
        setPendingRecovery(pending);
        setShowRecovery(true);
      }
    };
    checkPendingUploads();
  }, []);

  // Prevent data loss on page unload
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (uploads.size > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [uploads]);

  useEffect(() => {
    if (currentUser) {
      const loadUserData = async () => {
        try {
          const data = await fetchUserData(currentUser.uid);
          setUserData(data);
        } catch (error) {
          console.error('Error loading user data:', error);
        }
      };
      loadUserData();
    }
  }, [currentUser]);

  useEffect(() => {
    setMediaPreviewLoop(false);
  }, [selectedMedia?.id]);

  useEffect(() => {
    if (!currentUser || !userData) return;
    if (userData.accountType === 'Instructor' || userData.accountType === 'SuperAdmin') {
      const fetchMedia = async () => {
        const { data } = await supabase
          .from('media')
          .select('*')
          .eq('uploaded_by', currentUser.uid)
          .order('created_at', { ascending: false })
          .limit(limitCount);
        if (data) {
          const media = data.map((d: any) => ({
            id: d.id,
            url: d.url,
            type: d.type,
            fileName: d.file_name,
            fileSize: d.file_size,
            cloudinaryPublicId: d.cloudinary_public_id,
            uploadedBy: d.uploaded_by,
            createdAt: d.created_at,
          }));
          setMediaList(media);
          setHasMoreMedia(data.length === limitCount);
        }
      };

      fetchMedia();

      const channel = supabase
        .channel('media-updates')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'media', filter: `uploaded_by=eq.${currentUser.uid}` },
          () => {
            fetchMedia();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [currentUser, userData, limitCount]);

  useEffect(() => {
    setIsLoading(true);
    const fetchPosts = async () => {
      const { data } = await supabase
        .from('community_posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limitCount);
      if (data) {
        const posts = data.map((d: any) => ({
          id: d.id,
          title: d.title,
          content: d.content,
          postType: d.post_type,
          authorId: d.author_id,
          authorName: d.author_name,
          likesCount: d.likes_count,
          commentsCount: d.comments_count,
          likes: d.likes || [],
          createdAt: d.created_at,
        })) as any;
        setCommunityPosts(posts);
      }
      setIsLoading(false);
    };

    fetchPosts();

    const channel = supabase
      .channel('posts-updates')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'community_posts' },
        () => {
          fetchPosts();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [limitCount]);

  useEffect(() => {
    if (!currentUser || !userData) return;

    const fetchPerformances = async () => {
      let instId = currentUser.uid;
      if (userData.accountType === 'Student') {
        const { data: linkData } = await supabase
          .from('student_instructor_links')
          .select('instructor_id')
          .eq('student_id', currentUser.uid)
          .eq('active_status', true)
          .limit(1)
          .single();
        instId = linkData?.instructor_id || '';
      }

      if (!instId) return;

      const { data } = await supabase
        .from('performances')
        .select('*')
        .eq('instructor_id', instId)
        .order('created_at', { ascending: false })
        .limit(limitCount);
      if (data) {
        const performancesList = data.map((d: any) => ({
          id: d.id,
          studentId: d.student_id,
          studentName: d.student_name,
          instructorId: d.instructor_id,
          mediaUrl: d.media_url,
          mediaType: d.media_type,
          title: d.title,
          likesCount: d.likes_count,
          commentsCount: d.comments_count,
          likes: d.likes || [],
          createdAt: d.created_at,
          isInstructorMedia: d.is_instructor_media,
        }));
        setPerformanceList(performancesList);
        setHasMorePerformances(data.length === limitCount);
      }
      setIsLoading(false);
    };

    fetchPerformances();

    const channel = supabase
      .channel('performances-updates')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'performances' },
        () => {
          fetchPerformances();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser, userData, limitCount]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      abortControllersRef.current.forEach(controller => controller.abort());
    };
  }, []);

  const recoverUpload = async (uploadProgress: UploadProgress) => {
    const uploadId = uploadProgress.fileId;

    setUploads(prev => new Map(prev).set(uploadId, {
      id: uploadId,
      url: '',
      type: uploadProgress.fileType,
      fileName: uploadProgress.fileName,
      progress: Math.round((uploadProgress.uploadedChunks.length / uploadProgress.totalChunks) * 100),
      status: 'recovering',
      totalChunks: uploadProgress.totalChunks,
      uploadedChunks: uploadProgress.uploadedChunks.length,
    }));

    const controller = new AbortController();
    abortControllersRef.current.set(uploadId, controller);

    try {
      // Reconstruct file from chunks
      const chunks: Blob[] = [];
      for (let i = 0; i < uploadProgress.totalChunks; i++) {
        const chunk = await chunkedUploadService.getChunk(uploadProgress.fileId, i);
        if (chunk) chunks.push(chunk);
      }

      if (chunks.length === 0) {
        throw new Error('No chunks found for recovery');
      }

      const blob = new Blob(chunks);
      const file = new File([blob], uploadProgress.fileName, { type: uploadProgress.fileType });

      const result = await chunkedUploadService.uploadFile(
        file,
        CLOUD_NAME,
        UPLOAD_PRESET,
        (progress, uploadedChunks, totalChunks) => {
          setUploads(prev => {
            const updated = new Map(prev);
            const item = updated.get(uploadId);
            if (item) {
              item.progress = Math.round(progress);
              item.uploadedChunks = uploadedChunks;
              item.totalChunks = totalChunks;
              item.status = 'uploading';
            }
            return updated;
          });
        },
        controller.signal
      );

      await supabase.from('media').insert({
        url: result.secure_url,
        type: result.type,
        file_name: result.fileName,
        file_size: uploadProgress.fileSize,
        uploaded_by: currentUser?.uid || null,
      });

      if (userData?.accountType === 'Instructor' && currentUser) {
        try {
          await shareInstructorMediaToCommunity(
            currentUser.uid,
            result.secure_url,
            result.type === 'video' ? 'video' : 'audio',
            result.fileName,
            uploadProgress.fileSize
          );
        } catch (error) {
          console.error('Error auto-sharing to community:', error);
        }
      }

      setUploads(prev => {
        const updated = new Map(prev);
        const item = updated.get(uploadId);
        if (item) {
          item.progress = 100;
          item.status = 'completed';
        }
        return updated;
      });

      await chunkedUploadService.deleteUpload(uploadProgress.fileId);

      setTimeout(() => {
        setUploads(prev => {
          const updated = new Map(prev);
          updated.delete(uploadId);
          return updated;
        });
      }, 2000);

      setShowRecovery(false);
    } catch (error) {
      console.error('Recovery failed:', error);
      setUploads(prev => {
        const updated = new Map(prev);
        const item = updated.get(uploadId);
        if (item) {
          item.status = 'failed';
        }
        return updated;
      });
    }
  };



  const handleAddMediaSave = async (data: SavedMediaData) => {
    try {
      let mediaUrl = '';
      let mediaType: 'video' | 'audio' | 'image' | 'youtube' | 'facebook' | 'instagram' | 'tiktok' | 'pdf' | null = null;
      let youtubeId: string | null = data.youtubeId || null;

      if (data.type !== 'text') {
        await supabase.from('media').insert({
          url: data.url,
          type: data.type,
          file_name: data.fileName || data.title,
          title: data.title,
          notes: data.notes || '',
          file_size: data.fileSize || 0,
          youtube_id: data.youtubeId || '',
          upload_type: data.uploadType || '',
          uploaded_by: currentUser?.uid || null,
          uploaded_by_name: userDisplayName,
        });
        mediaUrl = data.url;
        mediaType = data.type === 'youtube' ? 'youtube' : (data.type as any);
      }

      if (currentUser) {
        const authorRole =
          userData?.accountType === 'Instructor'
            ? 'Instructor'
            : userData?.accountType === 'Student'
              ? 'Student'
              : 'Other';

        await createCommunityPost({
          authorId: currentUser.uid,
          authorName: userDisplayName,
          authorRole,
          postType: data.type === 'text' ? 'text' : 'media',
          title: data.title,
          text: data.notes || '',
          mediaType,
          mediaUrl: data.type === 'text' ? null : mediaUrl,
          youtubeId,
          uploadType: data.uploadType || '',
          fileName: data.fileName || data.title,
          fileSize: data.fileSize || 0,
        });
      
        const optimisticPost: any = {
          id: `temp-${Date.now()}`,
          authorId: currentUser.uid,
          authorName: userDisplayName,
          authorRole,
          postType: data.type === 'text' ? 'text' : 'media',
          title: data.title,
          text: data.notes || '',
          mediaType,
          mediaUrl: data.type === 'text' ? null : mediaUrl,
          youtubeId,
          uploadType: data.uploadType || '',
          fileName: data.fileName || data.title,
          fileSize: data.fileSize || 0,
          createdAt: new Date(),
        };

        setCommunityPosts(prev => [optimisticPost, ...prev]);
      }
    } catch (error) {
      console.error('Error saving media:', error);
      throw error;
    }
  };

  const handleLike = async (item: any) => {
    if (!currentUser || !item.id) return;

    const isLiked = !!item.likes?.[currentUser.uid];
    const newLikes = { ...(item.likes || {}) };
    if (isLiked) {
      delete newLikes[currentUser.uid];
    } else {
      newLikes[currentUser.uid] = true;
    }
    const newLikesCount = Object.keys(newLikes).length;

    const updater = (list: any[]) => list.map(i => 
      i.id === item.id ? { ...i, likes: newLikes, likesCount: newLikesCount } : i
    );

    if (item.postType) {
      setCommunityPosts(prev => updater(prev));
    } else {
      setPerformanceList(prev => updater(prev));
    }

    try {
      const collectionName = item.postType ? 'communityPosts' : 'performances';
      await toggleLike(collectionName, item.id, currentUser.uid);
    } catch (error) {
      console.error('Error liking:', error);
      if (item.postType) {
        setCommunityPosts(prev => prev.map(i => i.id === item.id ? item : i));
      } else {
        setPerformanceList(prev => prev.map(i => i.id === item.id ? item : i));
      }
    }
  };

  const getFeedItemTime = (item: any): number => {
    const ts = item?.sharedAt || item?.createdAt;
    if (!ts) return 0;
    if (typeof ts?.toDate === 'function') return ts.toDate().getTime();
    if (ts instanceof Date) return ts.getTime();
    const parsed = new Date(ts).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  };

  const sortedFeedItems = useMemo(() => {
    return [...communityPosts, ...performanceList]
      .filter((item: any) => {
        if (item.uploadType === 'Practice') {
          return item.authorId === currentUser?.uid ||
            item.studentId === currentUser?.uid ||
            userData?.accountType === 'Instructor' ||
            userData?.accountType === 'SuperAdmin';
        }
        return true;
      })
      .sort((a: any, b: any) => getFeedItemTime(b) - getFeedItemTime(a));
  }, [communityPosts, performanceList, currentUser?.uid, userData?.accountType]);

  return (
    <>
      <div className="page-container">
        <div className="video-upload-page-container">
          {showRecovery && pendingRecovery.length > 0 && (
            <div className="video-upload-recovery-banner">
              <div className="video-upload-recovery-content">
                <MdWarning className="video-upload-recovery-icon" />
                <div>
                  <h3>{t('communityFeed.interruptedTitle')}</h3>
                  <p>{t('communityFeed.interruptedDesc', { count: pendingRecovery.length })}</p>
                </div>
              </div>
              <div className="video-upload-recovery-actions">
                {pendingRecovery.map((upload) => (
                  <button
                    key={upload.fileId}
                    className="video-upload-recovery-btn"
                    onClick={() => recoverUpload(upload)}
                  >
                    <MdRefresh /> {t('communityFeed.recover')} {upload.fileName}
                  </button>
                ))}
                <button
                  className="video-upload-recovery-dismiss"
                  onClick={() => setShowRecovery(false)}
                >
                  {t('communityFeed.dismiss')}
                </button>
              </div>
            </div>
          )}

          {cameraActive && (
            <div className="video-upload-camera-preview-wrapper">
              <div className="video-upload-camera-preview-container">
                <video
                  ref={videoPreviewRef}
                  className="video-upload-camera-preview"
                  muted
                  playsInline
                  autoPlay
                />
                <div className="video-upload-recording-indicator">
                  {isRecording && (
                    <div className="video-upload-recording-dot"></div>
                  )}
                  <span>{isRecording ? 'Recording...' : 'Camera Ready'}</span>
                </div>
              </div>
            </div>
          )}

          {uploads.size > 0 && (
            <div className="video-upload-progress-container">
              <div className="video-upload-progress-header">
                <h3>Upload Progress</h3>
                <span className="video-upload-progress-count">{uploads.size} file(s)</span>
              </div>
              {Array.from(uploads.values()).map((upload) => (
                <div key={upload.id} className="video-upload-progress-item">
                  <div className="video-upload-progress-info">
                    <span className="video-upload-progress-name">{upload.fileName}</span>
                    <span className={`video-upload-progress-percentage ${upload.status}`}>{upload.progress}%</span>
                  </div>
                  <div className="video-upload-progress-chunk-info">
                    Chunk: {upload.uploadedChunks}/{upload.totalChunks} | Status: {upload.status}
                  </div>
                  <div className="video-upload-progress-bar-container">
                    <div
                      className={`video-upload-progress-bar ${upload.status}`}
                      style={{ width: `${upload.progress}%` }}
                    />
                  </div>
                  {upload.status === 'failed' && (
                    <span className="video-upload-progress-error">{t('communityFeed.failedToUpload')}</span>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="video-upload-media-section">
            <div className="video-upload-list">
              {/* Community Feed Header - Text on left, Button on right */}
              <div className="video-upload-list-header">
                <h2 className="video-upload-media-title">
                  {t('communityFeed.title')}
                </h2>

            {userData && (userData.accountType === 'Instructor' || userData.accountType === 'Student') && (
                  <button
                    className="add-media-main-btn"
                    onClick={() => setIsAddMediaModalOpen(true)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 20px',
                      backgroundColor: '#0d0d0d',
                      color: 'white',
                      border: 'none',
                      borderRadius: '10px',
                      fontSize: '1rem',
                      fontWeight: '600',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                    }}
                  >
                    <FiPlus style={{ fontSize: '1.2rem' }} />
                    <span>{t('communityFeed.addMedia')}</span>
                  </button>
                )}
              </div>
              {isLoading ? (
                <div className="video-upload-list-grid">
                  {[...Array(6)].map((_, index) => (
                    <div key={`skeleton-${index}`} className="skeleton-card">
                      <div className="skeleton-preview">
                        <div className="skeleton-shimmer"></div>
                      </div>
                      <div className="skeleton-info">
                        <div className="skeleton-line title">
                          <div className="skeleton-shimmer"></div>
                        </div>
                        <div className="skeleton-line short">
                          <div className="skeleton-shimmer"></div>
                        </div>
                        <div className="skeleton-line">
                          <div className="skeleton-shimmer"></div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : performanceList.length === 0 && communityPosts.length === 0 ? (
                <div className="video-upload-empty-state" style={{ marginBottom: '32px' }}>
                  <p>{t('communityFeed.emptyMessage')}</p>
                </div>
              ) : (
                <>
                  <div className="video-upload-list-grid">
                    {sortedFeedItems.map((item: any) => {
                      const displayAuthor = item.authorName || item.studentName || t('auth.student');
                      const dateSource = item.sharedAt || item.createdAt;
                      const displayDate = dateSource ? formatDisplayDate(dateSource) : '';
                      const displayNotes = item.text || item.notes;
                      const displayTitle =
                        (typeof item.title === 'string' && item.title.trim()) ||
                        (typeof item.text === 'string' && item.text.trim()) ||
                        (typeof item.notes === 'string' && item.notes.trim()) ||
                        item.fileName ||
                        t('communityFeed.untitled');

                      return (
                      <div key={item.id} className="video-upload-item">
                        {item.postType === 'text' ? (
                          <>
                            <div className="video-upload-item-preview" 
                              onClick={() => setSelectedMedia({
                                ...item,
                                type: 'text',
                                url: null
                              })}
                              style={{ cursor: 'pointer', background: '#f8f9ff', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-start', padding: '16px', overflow: 'hidden', position: 'relative' }}>
                              <div className="video-upload-item-badge">
                                <FiFileText size={12} /> {t('communityFeed.textBadge')}
                              </div>
                              <p style={{
                                fontSize: '15px',
                                fontWeight: 700,
                                color: '#111827',
                                margin: '0 0 6px 0',
                                width: '100%',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}>
                                {item.title || t('communityFeed.textPost')}
                              </p>
                              {displayNotes && (
                                <p style={{
                                  fontSize: '13px',
                                  color: '#4b5563',
                                  margin: 0,
                                  lineHeight: '1.45',
                                  display: '-webkit-box',
                                  WebkitLineClamp: '4',
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                  width: '100%',
                                }}>
                                  {displayNotes}
                                </p>
                              )}
                            </div>
                              <div className="video-upload-item-info">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                  <p style={{ fontSize: '12px', color: '#6b7280', margin: '0' }}>
                                    {t('communityFeed.by')}: {displayAuthor}{displayDate && ` • ${displayDate}`}
                                  </p>
                                  {item.uploadType && (
                                    <span className="video-upload-item-category-tag" style={{ margin: 0 }}>
                                      {t(`categories.${item.uploadType.toLowerCase()}`).toUpperCase()}
                                    </span>
                                  )}
                                </div>
                                <div className="video-upload-item-social">
                                  <div className="social-action" onClick={(e) => { e.stopPropagation(); handleLike(item); }}>
                                    {item.likes?.[currentUser?.uid || ''] ? <MdFavorite className="liked" /> : <MdFavoriteBorder />}
                                    <span>{item.likesCount || 0}</span>
                                  </div>
                                  <div className="social-action" onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedMedia({
                                      ...item,
                                      type: 'text',
                                      url: null
                                    });
                                  }}>
                                    {(item.commentsCount || 0) > 0 ? <FaMessage className="filled" /> : <FaRegMessage />}
                                    <span>{item.commentsCount || 0}</span>
                                  </div>
                                </div>
                              </div>
                           </>
                        ) : (
                          <>
                        <div className="video-upload-item-preview" onClick={() => setSelectedMedia({
                          ...item,
                          type: item.mediaType,
                          url: item.mediaUrl
                        })}>
                          {(() => {
                            const parsedSocial = parseSocialVideo(item.mediaUrl || '', item.mediaType || undefined);
                            if (item.youtubeId || parsedSocial?.type === 'youtube') {
                              const youtubeId = item.youtubeId || parsedSocial?.id || '';
                              return (
                            <>
                              <img
                                src={`https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`}
                                alt="YouTube thumbnail"
                                className="video-upload-item-media"
                              />
                              <div className="video-upload-item-play-button">
                                <MdPlayArrow />
                              </div>
                              <div className="video-upload-item-badge">
                                <MdVideocam /> YouTube
                              </div>
                            </>
                              );
                            }
                            if (parsedSocial) {
                              return (
                                <>
                                  {parsedSocial.thumbnailUrl ? (
                                    <img
                                      src={parsedSocial.thumbnailUrl}
                                      alt={`${getSocialTypeLabel(parsedSocial.type)} thumbnail`}
                                      className="video-upload-item-media"
                                    />
                                  ) : (
                                    <div className="video-upload-item-audio-placeholder">
                                      <MdVideocam />
                                    </div>
                                  )}
                                  <div className="video-upload-item-play-button">
                                    <MdPlayArrow />
                                  </div>
                                  <div className="video-upload-item-badge">
                                    <MdVideocam /> {getSocialTypeLabel(parsedSocial.type)}
                                  </div>
                                </>
                              );
                            }
                            if (item.mediaType === "video") {
                              return (
                            <>
                              <video
                                src={item.mediaUrl}
                                className="video-upload-item-media"
                                preload="metadata"
                                muted
                                playsInline
                                onLoadedMetadata={(e) => {
                                  const video = e.target as HTMLVideoElement;
                                  video.currentTime = 0.1;
                                }}
                              />
                              <div className="video-upload-item-play-button">
                                <MdPlayArrow />
                              </div>
                              <div className="video-upload-item-badge">
                                <MdVideocam /> Video
                              </div>
                            </>
                              );
                            }
                            if (item.mediaType === "audio") {
                              return (
                            <>
                              <div className="video-upload-item-audio-placeholder">
                                <MdAudiotrack />
                              </div>
                              <div className="video-upload-item-play-button">
                                <MdPlayArrow />
                              </div>
                              <div className="video-upload-item-badge">
                                <MdAudiotrack /> Audio
                              </div>
                            </>
                              );
                            }
                            if (item.mediaType === "image") {
                              return (
                            <>
                              <img src={item.mediaUrl || ''} alt={item.fileName || t('addMedia.typeImage')} className="video-upload-item-media" />
                              <div className="video-upload-item-badge">
                                <MdImage /> {t('communityFeed.imageBadge')}
                              </div>
                            </>
                              );
                            }
                            if (item.mediaType === "pdf") {
                              return (
                            <>
                              <div className="video-upload-item-audio-placeholder">
                                <FiFileText />
                              </div>
                              <div className="video-upload-item-badge">
                                <FiFileText /> {t('communityFeed.pdfBadge')}
                              </div>
                            </>
                              );
                            }
                            return (
                            <>
                              <div className="video-upload-item-audio-placeholder">
                                <MdImage />
                              </div>
                              <div className="video-upload-item-badge">
                                <MdImage /> {t('communityFeed.imageBadge')}
                              </div>
                            </>
                            );
                          })()}
                        </div>
                        <div className="video-upload-item-info">
                           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                             <p className="video-upload-item-name" style={{ fontSize: '15px', color: '#000', fontWeight: '700', marginBottom: 0 }}>
                               {displayTitle}
                             </p>
                             <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                               {item.uploadType && (
                                 <span className="video-upload-item-category-tag" style={{ margin: 0 }}>
                                   {t(`categories.${item.uploadType.toLowerCase()}`).toUpperCase()}
                                 </span>
                               )}
                             </div>
                           </div>
                           <p style={{ fontSize: '12px', color: '#6b7280', margin: '0 0 8px 0' }}>
                             {t('communityFeed.by')}: {displayAuthor}{displayDate && ` • ${displayDate}`}
                           </p>
                           {item.assignmentTitle && (
                            <p className="video-upload-item-size" style={{ fontSize: '12px', color: '#2563eb', fontWeight: '600', marginTop: '4px' }}>
                              {t('communityFeed.assignment')}: {item.assignmentTitle}
                            </p>
                          )}
                          {displayNotes && (
                            <p className="video-upload-item-notes" style={{
                              fontSize: '12px',
                              color: '#4b5563',
                              marginTop: '8px',
                              lineHeight: '1.4',
                              display: '-webkit-box',
                              WebkitLineClamp: '2',
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden'
                            }}>
                              {displayNotes}
                            </p>
                          )}
                           <div className="video-upload-item-social">
                             <div className="social-action" onClick={(e) => { e.stopPropagation(); handleLike(item); }}>
                               {item.likes?.[currentUser?.uid || ''] ? <MdFavorite className="liked" /> : <MdFavoriteBorder />}
                               <span>{item.likesCount || 0}</span>
                             </div>
                             <div className="social-action" onClick={(e) => {
                               e.stopPropagation();
                               setSelectedMedia({
                                 ...item,
                                 type: item.mediaType || item.type,
                                 url: item.mediaUrl || item.url
                               });
                             }}>
                               {(item.commentsCount || 0) > 0 ? <FaMessage className="filled" /> : <FaRegMessage />}
                               <span>{item.commentsCount || 0}</span>
                             </div>
                           </div>                          
                        </div>
                          </>
                        )}
                      </div>
                      );
                    })}
                  </div>
                  {hasMorePerformances && (
                    <div style={{ display: 'flex', justifyContent: 'center', marginTop: '32px', marginBottom: '32px', width: '100%' }}>
                      <button
                        onClick={() => setLimitCount(prev => prev + 12)}
                        className="load-more-btn"
                      >
                        {t('communityFeed.loadMore')}
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* Instructor Library Section */}
              {/* {(userData?.accountType === 'Instructor' || userData?.accountType === 'SuperAdmin') && (
                <>
                  <h2 className="video-upload-media-title" style={{ fontSize: '1.2rem', fontWeight: 'bold', marginTop: '48px', marginBottom: '16px', color: '#333', borderTop: '1px solid #cbd5e0', paddingTop: '24px' }}>
                    My Library
                  </h2>
                  {mediaList.length === 0 ? (
                    <div className="video-upload-empty-state">
                      <p>No media uploaded yet. Start by uploading your first file!</p>
                    </div>
                  ) : (
                    <>
                      <div className="video-upload-list-grid">
                        {mediaList.map((item) => (
                          <div key={item.id} className="video-upload-item">
                            <div className="video-upload-item-preview" onClick={() => setSelectedMedia(item)}>
                              {item.type === "youtube" ? (
                                <>
                                  <img
                                    src={`https://img.youtube.com/vi/${item.youtubeId || extractYouTubeId(item.url) || ''}/maxresdefault.jpg`}
                                    alt="YouTube thumbnail"
                                    className="video-upload-item-media"
                                  />
                                  <div className="video-upload-item-play-button">
                                    <MdPlayArrow />
                                  </div>
                                  <div className="video-upload-item-badge">
                                    <MdVideocam /> YouTube
                                  </div>
                                </>
                              ) : item.type === "video" ? (
                                <>
                                  <video
                                    src={item.url}
                                    className="video-upload-item-media"
                                    preload="metadata"
                                    muted
                                    playsInline
                                    onLoadedMetadata={(e) => {
                                      const video = e.target as HTMLVideoElement;
                                      video.currentTime = 0.1;
                                    }}
                                  />
                                  <div className="video-upload-item-play-button">
                                    <MdPlayArrow />
                                  </div>
                                  <div className="video-upload-item-badge">
                                    <MdVideocam /> Video
                                  </div>
                                </>
                              ) : item.type === "audio" ? (
                                <>
                                  <div className="video-upload-item-audio-placeholder">
                                    <MdAudiotrack />
                                  </div>
                                  <div className="video-upload-item-play-button">
                                    <MdPlayArrow />
                                  </div>
                                  <div className="video-upload-item-badge">
                                    <MdAudiotrack /> Audio
                                  </div>
                                </>
                              ) : item.type === "pdf" ? (
                                <>
                                  <div className="video-upload-item-audio-placeholder">
                                    <FiFileText />
                                  </div>
                                  <div className="video-upload-item-badge">
                                    <FiFileText /> PDF
                                  </div>
                                </>
                              ) : (
                                <>
                                  <img src={item.url || ''} alt={item.fileName || t('addMedia.typeImage')} className="video-upload-item-media" />
                                  <div className="video-upload-item-badge">
                                    <MdImage /> {t('addMedia.typeImage')}
                                  </div>
                                </>
                              )}
                            </div>
                            <div className="video-upload-item-info">
                              <p className="video-upload-item-name" style={{ fontSize: '15px', color: '#000', fontWeight: '700', marginBottom: '4px' }}>
                                {item.title || item.fileName || t('communityFeed.untitled')}
                              </p>
                              <p style={{ fontSize: '12px', color: '#6b7280', margin: '0' }}>
                                {t('communityFeed.by')}: {item.uploadedByName || t('communityFeed.unknown')} • {formatDisplayDate(item.createdAt)}
                              </p>
                              {item.notes && (
                                <p className="video-upload-item-notes" style={{
                                  fontSize: '12px',
                                  color: '#4b5563',
                                  marginTop: '8px',
                                  lineHeight: '1.4',
                                  display: '-webkit-box',
                                  WebkitLineClamp: '2',
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden'
                                }}>
                                  {item.notes}
                                </p>
                              )}
                              {!item.notes && <p style={{ fontSize: '12px', color: '#9ca3af', marginTop: '4px' }}>{item.fileSize ? formatFileSize(item.fileSize) : t('communityFeed.media')}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                      {hasMoreMedia && (
                        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '32px', marginBottom: '32px', width: '100%' }}>
                          <button
                            onClick={() => setLimitCount(prev => prev + 12)}
                            className="load-more-btn"
                          >
                            {t('communityFeed.loadMore')}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </>
              )} */}
            </div>
          </div>
        </div >
      </div >

      {selectedMedia && (() => {
        const showMediaLoopToggle = false;
        return (
        <div className="video-upload-modal-overlay" onClick={() => setSelectedMedia(null)}>
          <div className="video-upload-modal-content" onClick={(e) => e.stopPropagation()}>
            <button
              className="video-upload-modal-close"
              onClick={() => setSelectedMedia(null)}
            >
              <MdClose />
            </button>

            <div className="video-upload-modal-header">
              <h2>
                {selectedMedia.title || selectedMedia.assignmentTitle || selectedMedia.fileName || t('communityFeed.textPost')}
              </h2>
              <div className="video-upload-modal-subheader">
                <span>{selectedMedia.authorName || selectedMedia.studentName || selectedMedia.uploadedByName || userDisplayName}</span>
                <span className="separator">•</span>
                <span>{formatDisplayDate(selectedMedia.sharedAt || selectedMedia.createdAt)}</span>
              </div>

              {selectedMedia.fileSize > 0 && (
                <p className="video-upload-modal-size">
                  Size: {formatFileSize(selectedMedia.fileSize)}
                </p>
              )}
            </div>


            <div className="video-upload-modal-body">
              {selectedMedia.type === "youtube" ? (
                (() => {
                  const youtubeId = parseSocialVideo(selectedMedia.url || '', 'youtube')?.id || selectedMedia.youtubeId;
                  if (!youtubeId) {
                    return (
                      <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
                        <p>Unable to extract YouTube video ID. Please check the URL.</p>
                        <p style={{ fontSize: '12px', marginTop: '8px' }}>URL: {selectedMedia.url}</p>
                      </div>
                    );
                  }
                  return (
                    <div className="video-upload-modal-youtube">
                      <iframe
                        src={buildYoutubeEmbedSrc(youtubeId, showMediaLoopToggle && mediaPreviewLoop)}
                        title={selectedMedia.fileName}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        frameBorder="0"
                      />
                    </div>
                  );
                })()
              ) : (selectedMedia.type === "facebook" || selectedMedia.type === "instagram" || selectedMedia.type === "tiktok") ? (
                (() => {
                  const parsed = parseSocialVideo(selectedMedia.url || '', selectedMedia.type);
                  if (!parsed) {
                    return <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>Invalid {getSocialTypeLabel(selectedMedia.type)} URL</div>;
                  }
                  return (
                    <div className="video-upload-modal-youtube">
                      <iframe
                        src={parsed.embedUrl}
                        title={selectedMedia.fileName || `${getSocialTypeLabel(parsed.type)} video`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        frameBorder="0"
                      />
                    </div>
                  );
                })()
              ) : selectedMedia.type === "video" ? (
                <VideoPlayer
                  src={selectedMedia.url}
                  controls
                  className="video-upload-modal-video"
                  autoPlay
                  loop={showMediaLoopToggle && mediaPreviewLoop}
                  style={{ width: '100%', maxHeight: '70vh', objectFit: 'contain', outline: 'none' }}
                />
              ) : selectedMedia.type === "audio" ? (
                <div className="video-upload-modal-audio-container">
                  <div className="video-upload-modal-audio-icon">
                    <MdAudiotrack />
                  </div>
                  <audio
                    src={selectedMedia.url}
                    controls
                    className="video-upload-modal-audio"
                    autoPlay
                  />
                </div>
              ) : selectedMedia.type === "pdf" ? (
                <div className="raag-media-preview-pdf-wrapper">
                  <PdfViewer url={selectedMedia.url} />
                </div>
              ) : selectedMedia.type === "text" || selectedMedia.postType === "text" ? (
                <div className="video-upload-modal-text-content">
                  <p className="video-upload-modal-text">
                    {selectedMedia.text || selectedMedia.notes}
                  </p>
                </div>
              ) : (
                <img
                  src={selectedMedia.url}
                  alt={selectedMedia.fileName}
                  className="video-upload-modal-image"
                />
              )}

            </div>

            <div className="raag-media-preview-footer">
              {showMediaLoopToggle && (
                <MediaLoopToggle
                  enabled={mediaPreviewLoop}
                  onToggle={() => setMediaPreviewLoop((v) => !v)}
                  label={t('common.loop')}
                />
              )}
              {selectedMedia.url && (
                <a
                  href={selectedMedia.url}
                  onClick={(e) => {
                    e.preventDefault();
                    downloadFile(selectedMedia.url!, selectedMedia.fileName || 'media');
                  }}
                  className="raag-media-preview-download"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MdDownload size={18} /> {t('common.download')}
                </a>
              )}
            </div>

            {(selectedMedia.type === 'video' || selectedMedia.type === 'audio' || selectedMedia.type === 'image' || 
               selectedMedia.mediaType === 'video' || selectedMedia.mediaType === 'audio' || selectedMedia.mediaType === 'image' ||
               selectedMedia.postType === 'text' || selectedMedia.type === 'text' || 
               selectedMedia.type === 'youtube' || selectedMedia.mediaType === 'youtube' || 
               selectedMedia.type === 'pdf') && (
              <MediaComments 
                mediaId={selectedMedia.id} 
                authorName={userDisplayName}
                targetCollection={
                  selectedMedia.postType ? 'communityPosts' : 
                  (selectedMedia.isPerformance || (selectedMedia as any).studentId ? 'performances' : 'media')
                }
                onCommentAdded={() => {
                }}
              />
            )}

          </div>
        </div>
        );
      })()}

      <AddMediaModal
        isOpen={isAddMediaModalOpen}
        onClose={() => setIsAddMediaModalOpen(false)}
        onSave={handleAddMediaSave}
        title={t('addMedia.shareToCommunityTitle')}
        allowCommunityShare={false}
        defaultType="text"
        userRole={userData?.accountType}
      />
    </>
  );
};

export default VideoUpload;
