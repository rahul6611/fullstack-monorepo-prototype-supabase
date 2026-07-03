import { db } from '../config/firebase';
import {
  addDoc,
  collection,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';

export type CommunityPostType = 'text' | 'media';

export type CommunityMediaType =
  | 'video'
  | 'audio'
  | 'image'
  | 'youtube'
  | 'facebook'
  | 'instagram'
  | 'tiktok'
  | 'pdf';

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: 'Instructor' | 'Student' | 'Other';
  postType: CommunityPostType;
  title: string;
  text: string;
  mediaType: CommunityMediaType | null;
  mediaUrl: string | null;
  youtubeId?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  uploadType?: string | null;
  likes?: Record<string, boolean>;
  likesCount?: number;
  commentsCount?: number;
  createdAt: any;
}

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

export async function createCommunityPost(input: CreateCommunityPostInput) {
  const {
    authorId,
    authorName,
    authorRole,
    postType,
    title,
    text,
    mediaType = null,
    mediaUrl = null,
    youtubeId = null,
    fileName = null,
    fileSize = null,
  } = input;

  await addDoc(collection(db, 'communityPosts'), {
    authorId,
    authorName,
    authorRole,
    postType,
    title,
    text,
    mediaType,
    mediaUrl,
    youtubeId,
    fileName,
    fileSize,
    uploadType: input.uploadType || null,
    createdAt: serverTimestamp(),
  });
}

export async function getCommunityPosts(): Promise<CommunityPost[]> {
  const q = query(
    collection(db, 'communityPosts'),
    orderBy('createdAt', 'desc'),
  );

  const snapshot = await getDocs(q);
  const posts: CommunityPost[] = [];

  snapshot.forEach((docSnap) => {
    const data = docSnap.data() as any;
    posts.push({
      id: docSnap.id,
      authorId: data.authorId,
      authorName: data.authorName,
      authorRole: data.authorRole ?? 'Other',
      postType: data.postType,
      title: data.title ?? '',
      text: data.text ?? '',
      mediaType: (data.mediaType ?? null) as CommunityMediaType | null,
      mediaUrl: data.mediaUrl ?? null,
      youtubeId: data.youtubeId ?? null,
      fileName: data.fileName ?? null,
      fileSize: data.fileSize ?? null,
      uploadType: data.uploadType ?? null,
      likes: data.likes ?? {},
      likesCount: data.likesCount ?? 0,
      commentsCount: data.commentsCount ?? 0,
      createdAt: data.createdAt,
    });
  });

  return posts;
}

