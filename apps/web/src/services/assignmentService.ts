import { db } from '../config/firebase';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import type { ClassAssignment, AssignmentItem, AssignmentSubmission } from '../types/assignment';

export const createClassAssignment = async (
  studentId: string,
  instructorId: string,
  classId: string,
  classDate: string,
  classTime?: string,
  initialAssignments?: AssignmentItem[],
  partMinutes?: number[]
): Promise<string> => {
  try {
    const now = Timestamp.now();
    const assignments = (initialAssignments || []).map((a, i) => ({
      ...a,
      id: `assign_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 9)}`,
      assignedAt: now,
    }));
    const docRef = await addDoc(collection(db, 'classAssignments'), {
      studentId,
      instructorId,
      classId,
      classDate,
      classTime: classTime || '',
      assignments,
      ...(partMinutes && partMinutes.length > 0 ? { partMinutes } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error('Error creating class assignment:', error);
    throw error;
  }
};

export const getClassAssignment = async (classAssignmentId: string): Promise<ClassAssignment | null> => {
  try {
    const docRef = doc(db, 'classAssignments', classAssignmentId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return {
        id: docSnap.id,
        ...docSnap.data(),
      } as ClassAssignment;
    }
    return null;
  } catch (error) {
    console.error('Error getting class assignment:', error);
    throw error;
  }
};

export const getClassAssignmentsByStudent = async (
  studentId: string,
  instructorId?: string
): Promise<ClassAssignment[]> => {
  try {
    let q = query(
      collection(db, 'classAssignments'),
      where('studentId', '==', studentId)
    );

    if (instructorId) {
      q = query(
        collection(db, 'classAssignments'),
        where('studentId', '==', studentId),
        where('instructorId', '==', instructorId)
      );
    }

    const querySnapshot = await getDocs(q);
    const assignments: ClassAssignment[] = [];
    querySnapshot.forEach((docSnap) => {
      assignments.push({
        id: docSnap.id,
        ...docSnap.data(),
      } as ClassAssignment);
    });

    assignments.sort((a, b) => {
      const aDate = new Date(a.classDate || '').getTime();
      const bDate = new Date(b.classDate || '').getTime();
      return bDate - aDate;
    });

    return assignments;
  } catch (error) {
    console.error('Error getting class assignments:', error);
    throw error;
  }
};

export const getClassAssignmentsByInstructor = async (
  instructorId: string,
  studentId?: string
): Promise<ClassAssignment[]> => {
  try {
    let q = query(
      collection(db, 'classAssignments'),
      where('instructorId', '==', instructorId)
    );

    if (studentId) {
      q = query(
        collection(db, 'classAssignments'),
        where('instructorId', '==', instructorId),
        where('studentId', '==', studentId)
      );
    }

    const querySnapshot = await getDocs(q);
    const assignments: ClassAssignment[] = [];
    querySnapshot.forEach((docSnap) => {
      assignments.push({
        id: docSnap.id,
        ...docSnap.data(),
      } as ClassAssignment);
    });

    assignments.sort((a, b) => {
      const aDate = new Date(a.classDate || '').getTime();
      const bDate = new Date(b.classDate || '').getTime();
      return bDate - aDate;
    });

    return assignments;
  } catch (error) {
    console.error('Error getting class assignments:', error);
    throw error;
  }
};

export const addAssignmentToClass = async (
  classAssignmentId: string,
  assignment: Omit<AssignmentItem, 'id' | 'assignedAt'>
): Promise<void> => {
  try {
    const assignedAt = Timestamp.now();

    const docRef = doc(db, 'classAssignments', classAssignmentId);
    const docSnap = await getDoc(docRef);
    
    if (!docSnap.exists()) {
      throw new Error('Class assignment not found');
    }
    
    const currentData = docSnap.data() as ClassAssignment;
    const newAssignment: AssignmentItem = {
      id: `assign_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      ...assignment,
      assignedAt,
    };
    
    await updateDoc(docRef, {
      assignments: [...currentData.assignments, newAssignment],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Error adding assignment:', error);
    throw error;
  }
};

export const updateClassAssignmentPartMinutes = async (
  classAssignmentId: string,
  partMinutes: number[]
): Promise<void> => {
  try {
    const docRef = doc(db, 'classAssignments', classAssignmentId);
    await updateDoc(docRef, {
      partMinutes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Error updating class assignment part minutes:', error);
    throw error;
  }
};

export const updateClassAssignmentDate = async (
  classAssignmentId: string,
  classDate: string
): Promise<void> => {
  try {
    const docRef = doc(db, 'classAssignments', classAssignmentId);
    await updateDoc(docRef, {
      classDate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Error updating class assignment date:', error);
    throw error;
  }
};

export const removeAssignmentFromClass = async (
  classAssignmentId: string,
  assignmentId: string
): Promise<void> => {
  try {
    const docRef = doc(db, 'classAssignments', classAssignmentId);
    const docSnap = await getDoc(docRef);
    
    if (!docSnap.exists()) {
      throw new Error('Class assignment not found');
    }
    
    const currentData = docSnap.data() as ClassAssignment;
    const updatedAssignments = currentData.assignments.filter(a => a.id !== assignmentId);
    
    await updateDoc(docRef, {
      assignments: updatedAssignments,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Error removing assignment:', error);
    throw error;
  }
};

export const removeAssignmentsFromClass = async (
  classAssignmentId: string,
  assignmentIds: string[]
): Promise<void> => {
  if (assignmentIds.length === 0) return;
  try {
    const docRef = doc(db, 'classAssignments', classAssignmentId);
    const docSnap = await getDoc(docRef);
    
    if (!docSnap.exists()) {
      throw new Error('Class assignment not found');
    }
    
    const idsToRemove = new Set(assignmentIds);
    const currentData = docSnap.data() as ClassAssignment;
    const updatedAssignments = (currentData.assignments || []).filter(
      (a) => !idsToRemove.has(a.id)
    );
    
    await updateDoc(docRef, {
      assignments: updatedAssignments,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Error removing assignments:', error);
    throw error;
  }
};

export const deleteClassAssignment = async (classAssignmentId: string): Promise<void> => {
  try {
    const docRef = doc(db, 'classAssignments', classAssignmentId);
    await deleteDoc(docRef);
  } catch (error) {
    console.error('Error deleting class assignment:', error);
    throw error;
  }
};

/** Duplicate a practice plan */
export const duplicatePracticePlan = async (
  sourceClassAssignmentId: string,
  targetStudentId: string,
  targetInstructorId: string,
  targetClassDate: string
): Promise<string> => {
  const sourceAssignment = await getClassAssignment(sourceClassAssignmentId);
  if (!sourceAssignment) {
    throw new Error('Source practice plan not found');
  }

  const sourceAssignments = sourceAssignment.assignments || [];
  const partMinutes = sourceAssignment.partMinutes;

  const now = Timestamp.now();
  const assignmentsWithIds: Record<string, unknown>[] = sourceAssignments.map((a, i) => {
    const raw = a as unknown as Record<string, unknown>;
    const acc = raw.accompanimentType;
    const accompanimentType =
      acc === 'tabla' || acc === 'metronome' || acc === 'none' ? acc : 'tabla';
    const item: Record<string, unknown> = {
      id: `assign_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 9)}`,
      type: (raw.type as string) || 'exercise',
      itemId: String(raw.itemId ?? ''),
      title: String(raw.title ?? ''),
      accompanimentType,
      assignedAt: now,
      assignedBy: String(raw.assignedBy ?? targetInstructorId),
    };
    if (raw.parentItemId != null && String(raw.parentItemId).trim() !== '') {
      item.parentItemId = String(raw.parentItemId);
    }
    if (raw.description != null) item.description = String(raw.description);
    if (Array.isArray(raw.bpm)) item.bpm = raw.bpm.map(Number);
    else if (typeof raw.bpm === 'number') item.bpm = raw.bpm;
    if (typeof raw.repetitions === 'number') item.repetitions = raw.repetitions;
    if (typeof raw.minutes === 'number') item.minutes = raw.minutes;
    return item;
  });

  const docData: Record<string, unknown> = {
    studentId: targetStudentId,
    instructorId: targetInstructorId,
    classId: `practice_plan_${Date.now()}`,
    classDate: targetClassDate,
    classTime: 'Practice plan',
    assignments: assignmentsWithIds,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (partMinutes && partMinutes.length > 0) {
    docData.partMinutes = partMinutes;
  }

  const docRef = await addDoc(collection(db, 'classAssignments'), docData);

  return docRef.id;
};

/** @deprecated duplicatePracticePlan*/
export const duplicateClassAssignments = async (
  sourceClassAssignmentId: string,
  targetStudentId: string,
  targetInstructorId: string,
  targetClassId: string,
  targetClassDate: string,
  targetClassTime?: string
): Promise<string> => {
  return duplicatePracticePlan(
    sourceClassAssignmentId,
    targetStudentId,
    targetInstructorId,
    targetClassDate
  );
};


export const createAssignmentSubmission = async (
  assignmentId: string,
  classAssignmentId: string,
  studentId: string,
  instructorId: string,
  mediaUrl: string,
  mediaType: 'video' | 'audio',
  fileName: string,
  fileSize: number,
  practiceCount: number = 0
): Promise<string> => {
  try {
    const docRef = await addDoc(collection(db, 'assignmentSubmissions'), {
      assignmentId,
      classAssignmentId,
      studentId,
      instructorId,
      mediaUrl,
      mediaType,
      fileName,
      fileSize,
      practiceCount,
      submittedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error('Error creating assignment submission:', error);
    throw error;
  }
};

export const getAssignmentSubmissions = async (
  assignmentId: string,
  classAssignmentId?: string
): Promise<AssignmentSubmission[]> => {
  try {
    let q = query(
      collection(db, 'assignmentSubmissions'),
      where('assignmentId', '==', assignmentId)
    );

    if (classAssignmentId) {
      q = query(
        collection(db, 'assignmentSubmissions'),
        where('assignmentId', '==', assignmentId),
        where('classAssignmentId', '==', classAssignmentId)
      );
    }

    const querySnapshot = await getDocs(q);
    const submissions: AssignmentSubmission[] = [];
    querySnapshot.forEach((docSnap) => {
      submissions.push({
        id: docSnap.id,
        ...docSnap.data(),
      } as AssignmentSubmission);
    });

    submissions.sort((a, b) => {
      const aTime =
        (a.submittedAt as Timestamp | undefined)?.toMillis?.() ?? 0;
      const bTime =
        (b.submittedAt as Timestamp | undefined)?.toMillis?.() ?? 0;
      return bTime - aTime;
    });

    return submissions;
  } catch (error) {
    console.error('Error getting assignment submissions:', error);
    throw error;
  }
};

export const getSubmissionsByClassAssignment = async (
  classAssignmentId: string
): Promise<AssignmentSubmission[]> => {
  try {
    const q = query(
      collection(db, 'assignmentSubmissions'),
      where('classAssignmentId', '==', classAssignmentId)
    );

    const querySnapshot = await getDocs(q);
    const submissions: AssignmentSubmission[] = [];
    querySnapshot.forEach((docSnap) => {
      submissions.push({
        id: docSnap.id,
        ...docSnap.data(),
      } as AssignmentSubmission);
    });

    submissions.sort((a, b) => {
      const aTime =
        (a.submittedAt as Timestamp | undefined)?.toMillis?.() ?? 0;
      const bTime =
        (b.submittedAt as Timestamp | undefined)?.toMillis?.() ?? 0;
      return bTime - aTime;
    });

    return submissions;
  } catch (error) {
    console.error('Error getting submissions by class assignment:', error);
    throw error;
  }
};

export const getSubmissionsByStudent = async (
  studentId: string,
  instructorId?: string
): Promise<AssignmentSubmission[]> => {
  try {
    let q = query(
      collection(db, 'assignmentSubmissions'),
      where('studentId', '==', studentId)
    );

    if (instructorId) {
      q = query(
        collection(db, 'assignmentSubmissions'),
        where('studentId', '==', studentId),
        where('instructorId', '==', instructorId)
      );
    }

    const querySnapshot = await getDocs(q);
    const submissions: AssignmentSubmission[] = [];
    querySnapshot.forEach((docSnap) => {
      submissions.push({
        id: docSnap.id,
        ...docSnap.data(),
      } as AssignmentSubmission);
    });

    submissions.sort((a, b) => {
      const aTime =
        (a.submittedAt as Timestamp | undefined)?.toMillis?.() ?? 0;
      const bTime =
        (b.submittedAt as Timestamp | undefined)?.toMillis?.() ?? 0;
      return bTime - aTime;
    });

    return submissions;
  } catch (error) {
    console.error('Error getting submissions by student:', error);
    throw error;
  }
};

