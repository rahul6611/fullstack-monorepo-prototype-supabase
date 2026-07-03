import { db } from '../config/firebase';
import { updateCommentsCount } from './socialService';
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  serverTimestamp,
  onSnapshot,
} from 'firebase/firestore';

export interface MediaComment {
  id: string;
  mediaId: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: any;
}

export const addMediaComment = async (
  mediaId: string,
  authorId: string,
  authorName: string,
  text: string,
  targetCollection?: string,
  parentPath?: string[]
): Promise<string> => {
  try {
    const docRef = await addDoc(collection(db, 'mediaComments'), {
      mediaId,
      authorId,
      authorName,
      text,
      createdAt: serverTimestamp(),
    });

    if (targetCollection) {
      await updateCommentsCount(targetCollection, mediaId, parentPath);
    }

    return docRef.id;
  } catch (error) {
    console.error('Error adding media comment:', error);
    throw error;
  }
};

export const subscribeToMediaComments = (
  mediaId: string,
  onUpdate: (comments: MediaComment[]) => void
) => {
  const q = query(
    collection(db, 'mediaComments'),
    where('mediaId', '==', mediaId)
  );

  return onSnapshot(q, (snapshot) => {
    const comments = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data({ serverTimestamps: 'estimate' }),
    })) as MediaComment[];

    comments.sort((a, b) => {
      const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : (a.createdAt instanceof Date ? a.createdAt : new Date(0));
      const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : (b.createdAt instanceof Date ? b.createdAt : new Date(0));
      return dateA.getTime() - dateB.getTime();
    });

    onUpdate(comments);
  });
};
