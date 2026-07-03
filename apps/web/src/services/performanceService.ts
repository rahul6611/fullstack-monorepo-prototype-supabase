import { db } from '../config/firebase';
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  serverTimestamp,
  deleteDoc,
  doc,
  setDoc,
} from 'firebase/firestore';
import { fetchUserData } from './userService';

export interface Performance {
  id: string;
  submissionId?: string; // Link back to original submission
  studentId: string;
  studentName: string;
  studentEmail: string;
  instructorId: string;
  mediaUrl: string;
  mediaType: 'video' | 'audio';
  fileName: string;
  title?: string;
  notes?: string;
  fileSize: number;
  assignmentTitle?: string;
  assignmentId?: string;
  isInstructorMedia?: boolean;
  youtubeId?: string;
  sharedAt: any;
  uploadType?: string;
  likes?: Record<string, boolean>;
  likesCount?: number;
  commentsCount?: number;
  createdAt: any;
  sourceDocPath?: string;
}

/**
 * Share a recording to the community/performances
 */
export const shareRecordingToCommunity = async (
  submissionId: string,
  studentId: string,
  instructorId: string,
  mediaUrl: string,
  mediaType: 'video' | 'audio',
  fileName: string,
  fileSize: number,
  assignmentTitle?: string,
  assignmentId?: string,
  uploadType?: string,
  title?: string,
  notes?: string,
  sourceDocPath?: string
): Promise<string> => {
  try {
    // Get student data for name and email
    const studentData = await fetchUserData(studentId);
    
    const performanceData = {
      submissionId, // Store submissionId to track which submission was shared
      studentId,
      studentName: studentData?.firstName && studentData?.lastName
        ? `${studentData.firstName} ${studentData.lastName}`
        : studentData?.emailAddress || 'Unknown',
      studentEmail: studentData?.emailAddress || '',
      instructorId,
      mediaUrl,
      mediaType,
      fileName,
      title: title || '',
      notes: notes || '',
      fileSize,
      assignmentTitle: assignmentTitle || '',
      assignmentId: assignmentId || '',
      uploadType: uploadType || 'Performance',
      sharedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      sourceDocPath: sourceDocPath || '',
    };

    const docRef = doc(db, 'performances', submissionId);
    await setDoc(docRef, performanceData, { merge: true });
    
    return submissionId;
  } catch (error) {
    console.error('Error sharing recording to community:', error);
    throw error;
  }
};

/**
 * Get all performances shared to community
 * This will show all shared recordings for an instructor and their students
 */
export const getCommunityPerformances = async (
  instructorId?: string
): Promise<Performance[]> => {
  try {
    let q;
    if (instructorId) {
      // Get performances for a specific instructor's students
      q = query(
        collection(db, 'performances'),
        where('instructorId', '==', instructorId),
        orderBy('sharedAt', 'desc')
      );
    } else {
      // Get all performances
      q = query(
        collection(db, 'performances'),
        orderBy('sharedAt', 'desc')
      );
    }

    const querySnapshot = await getDocs(q);
    const performances: Performance[] = [];
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      performances.push({
        id: docSnap.id,
        ...data,
      } as Performance);
    });

    return performances;
  } catch (error) {
    console.error('Error getting community performances:', error);
    throw error;
  }
};

/**
 * Share instructor media to the community
 * This makes the media visible to all instructor's students
 */
export const shareInstructorMediaToCommunity = async (
  instructorId: string,
  mediaUrl: string,
  mediaType: 'video' | 'audio',
  fileName: string,
  fileSize: number,
  youtubeId?: string,
  submissionId?: string,
  uploadType: string = 'Instruction',
  title?: string,
  notes?: string,
  sourceDocPath?: string
): Promise<string> => {
  try {
    // Get instructor data for name
    const instructorData = await fetchUserData(instructorId);
    
    const performanceData = {
      submissionId: submissionId || '',
      studentId: '', // Empty for instructor media
      studentName: instructorData?.firstName && instructorData?.lastName
        ? `${instructorData.firstName} ${instructorData.lastName} (Instructor)`
        : instructorData?.emailAddress || 'Instructor',
      studentEmail: instructorData?.emailAddress || '',
      instructorId,
      mediaUrl,
      mediaType,
      fileName,
      title: title || '',
      notes: notes || '',
      fileSize,
      assignmentTitle: '',
      assignmentId: '',
      uploadType: uploadType,
      isInstructorMedia: true, // Flag to identify instructor-shared media
      youtubeId: youtubeId || '',
      sharedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      sourceDocPath: sourceDocPath || '',
    };

    if (submissionId) {
      const docRef = doc(db, 'performances', submissionId);
      await setDoc(docRef, performanceData, { merge: true });
      return submissionId;
    } else {
      const docRef = await addDoc(collection(db, 'performances'), performanceData);
      return docRef.id;
    }
  } catch (error) {
    console.error('Error sharing instructor media to community:', error);
    throw error;
  }
};

/**
 * Get performances for a specific student
 */
export const getStudentPerformances = async (
  studentId: string
): Promise<Performance[]> => {
  try {
    const q = query(
      collection(db, 'performances'),
      where('studentId', '==', studentId),
      orderBy('sharedAt', 'desc')
    );

    const querySnapshot = await getDocs(q);
    const performances: Performance[] = [];
    
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      performances.push({
        id: docSnap.id,
        ...data,
      } as Performance);
    });

    return performances;
  } catch (error) {
    console.error('Error getting student performances:', error);
    throw error;
  }
};

/**
 * Check if a submission has already been shared to community
 */
export const isSubmissionShared = async (
  submissionId: string,
  studentId: string
): Promise<boolean> => {
  try {
    const q = query(
      collection(db, 'performances'),
      where('studentId', '==', studentId)
    );

    const querySnapshot = await getDocs(q);
    
    // Check if any performance has the same submissionId or mediaUrl
    for (const doc of querySnapshot.docs) {
      const data = doc.data();
      // We can check by submissionId if we store it, or by mediaUrl
      // For now, we'll check by mediaUrl since we don't store submissionId
      // But we should add submissionId to the performance document
      if (data.submissionId === submissionId) {
        return true;
      }
    }
    
    return false;
  } catch (error) {
    console.error('Error checking if submission is shared:', error);
    return false;
  }
};

/**
 * Get all shared submission IDs for a student
 */
export const getSharedSubmissionIds = async (
  studentId: string
): Promise<Set<string>> => {
  try {
    const q = query(
      collection(db, 'performances'),
      where('studentId', '==', studentId)
    );

    const querySnapshot = await getDocs(q);
    const sharedIds = new Set<string>();
    
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      if (data.submissionId) {
        sharedIds.add(data.submissionId);
      }
    });

    return sharedIds;
  } catch (error) {
    console.error('Error getting shared submission IDs:', error);
    return new Set();
  }
};

/**
 * Get all shared submission IDs for an instructor
 */
export const getSharedSubmissionIdsByInstructor = async (
  instructorId: string
): Promise<Set<string>> => {
  try {
    const q = query(
      collection(db, 'performances'),
      where('instructorId', '==', instructorId)
    );

    const querySnapshot = await getDocs(q);
    const sharedIds = new Set<string>();

    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      if (data.submissionId) {
        sharedIds.add(data.submissionId);
      }
    });

    return sharedIds;
  } catch (error) {
    console.error('Error getting shared submission IDs for instructor:', error);
    return new Set();
  }
};

/**
 * Unshare a recording from the community
 */
export const unshareFromCommunity = async (
  submissionId: string
): Promise<void> => {
  try {
    const q = query(
      collection(db, 'performances'),
      where('submissionId', '==', submissionId)
    );

    const querySnapshot = await getDocs(q);
    const deletePromises = querySnapshot.docs.map((docSnap) =>
      deleteDoc(doc(db, 'performances', docSnap.id))
    );

    await Promise.all(deletePromises);
  } catch (error) {
    console.error('Error unsharing from community:', error);
    throw error;
  }
};

