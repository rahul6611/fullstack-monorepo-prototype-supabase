import { Platform } from 'react-native';
import { supabase } from '../config/supabase';
import { localDb } from '../sqliteDb';
import { queueOfflineOperation } from '../sqliteSync';
import type { ClassAssignmentRow, AssignmentSubmissionRow, AssignmentItem } from '../types/database';

export interface ClassAssignment {
  id: string;
  studentId: string;
  instructorId: string;
  classId: string;
  classDate: string;
  classTime: string;
  assignments: AssignmentItem[];
  partMinutes?: number[];
  jitsiRoomName?: string;
  recordingUrl?: string;
  recordingPublicId?: string;
  lastRecordingAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  classAssignmentId: string;
  studentId: string;
  instructorId: string;
  mediaUrl: string;
  mediaType: 'video' | 'audio';
  fileName: string;
  fileSize: number;
  practiceCount: number;
  commentsCount?: number;
  likesCount?: number;
  likes?: string[];
  submittedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const mapClassAssignment = (row: any): ClassAssignment | null => {
  if (!row) return null;
  return {
    id: row.id,
    studentId: row.student_id,
    instructorId: row.instructor_id,
    classId: row.class_id,
    classDate: row.class_date,
    classTime: row.class_time || '',
    assignments: row.assignments || [],
    partMinutes: row.part_minutes || [],
    jitsiRoomName: row.jitsi_room_name,
    recordingUrl: row.recording_url,
    recordingPublicId: row.recording_public_id,
    lastRecordingAt: row.last_recording_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const mapAssignmentSubmission = (row: any): AssignmentSubmission | null => {
  if (!row) return null;
  return {
    id: row.id,
    assignmentId: row.assignment_id,
    classAssignmentId: row.class_assignment_id,
    studentId: row.student_id,
    instructorId: row.instructor_id,
    mediaUrl: row.media_url,
    mediaType: row.media_type,
    fileName: row.file_name,
    fileSize: row.file_size,
    practiceCount: row.practice_count ?? 0,
    commentsCount: row.comments_count ?? 0,
    likesCount: row.likes_count ?? 0,
    likes: row.likes || [],
    submittedAt: row.submitted_at || row.created_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

// ─── Class Assignments ────────────────────────────────────────

export const createClassAssignment = async (
  studentId: string,
  instructorId: string,
  classDate: string,
  partMinutes?: number[],
  initialAssignments?: AssignmentItem[],
  classId?: string,
  classTime?: string
): Promise<string> => {
  const classAssignmentId = generateUUID();
  const now = new Date().toISOString();
  const assignments = (initialAssignments ?? []).map((a, i) => ({
    ...a,
    id: a.id || `assign_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 9)}`,
    assignedAt: now,
  }));

  const dbData = {
    id: classAssignmentId,
    student_id: studentId,
    instructor_id: instructorId,
    class_id: classId || `practice_plan_${Date.now()}`,
    class_date: classDate,
    class_time: classTime ?? '',
    assignments,
    part_minutes: partMinutes || [],
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('class_assignments').insert(dbData);
    if (error) throw error;
  } else {
    await localDb.insert('class_assignments', dbData);
    await queueOfflineOperation('class_assignments', 'INSERT', classAssignmentId, dbData);
  }

  return classAssignmentId;
};

export const getClassAssignment = async (
  classAssignmentId: string
): Promise<ClassAssignment | null> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('class_assignments')
      .select('*')
      .eq('id', classAssignmentId)
      .single();
    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }
    return mapClassAssignment(data);
  } else {
    const row = await localDb.get('class_assignments', classAssignmentId);
    return mapClassAssignment(row);
  }
};

export const getClassAssignmentsByStudent = async (
  studentId: string,
  instructorId?: string
): Promise<ClassAssignment[]> => {
  if (Platform.OS === 'web') {
    let query = supabase.from('class_assignments').select('*').eq('student_id', studentId);
    if (instructorId) {
      query = query.eq('instructor_id', instructorId);
    }
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? [])
      .map(mapClassAssignment)
      .filter(Boolean)
      .sort((a: any, b: any) => new Date(b.classDate || '').getTime() - new Date(a.classDate || '').getTime()) as ClassAssignment[];
  } else {
    let rows = [];
    if (instructorId) {
      rows = await localDb.list('class_assignments', 'student_id = ? AND instructor_id = ?', [studentId, instructorId]);
    } else {
      rows = await localDb.list('class_assignments', 'student_id = ?', [studentId]);
    }
    return rows
      .map(mapClassAssignment)
      .filter(Boolean)
      .sort((a: any, b: any) => new Date(b.classDate || '').getTime() - new Date(a.classDate || '').getTime()) as ClassAssignment[];
  }
};

export const getClassAssignmentsByInstructor = async (
  instructorId: string,
  studentId?: string
): Promise<ClassAssignment[]> => {
  if (Platform.OS === 'web') {
    let query = supabase.from('class_assignments').select('*').eq('instructor_id', instructorId);
    if (studentId) {
      query = query.eq('student_id', studentId);
    }
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? [])
      .map(mapClassAssignment)
      .filter(Boolean)
      .sort((a: any, b: any) => new Date(b.classDate || '').getTime() - new Date(a.classDate || '').getTime()) as ClassAssignment[];
  } else {
    let rows = [];
    if (studentId) {
      rows = await localDb.list('class_assignments', 'instructor_id = ? AND student_id = ?', [instructorId, studentId]);
    } else {
      rows = await localDb.list('class_assignments', 'instructor_id = ?', [instructorId]);
    }
    return rows
      .map(mapClassAssignment)
      .filter(Boolean)
      .sort((a: any, b: any) => new Date(b.classDate || '').getTime() - new Date(a.classDate || '').getTime()) as ClassAssignment[];
  }
};

export const updateClassAssignment = async (
  classAssignmentId: string,
  updates: {
    classDate?: string;
    partMinutes?: number[];
    assignments?: AssignmentItem[];
  }
): Promise<void> => {
  const dbUpdates: any = {};
  if (updates.classDate !== undefined) dbUpdates.class_date = updates.classDate;
  if (updates.partMinutes !== undefined) dbUpdates.part_minutes = updates.partMinutes;
  if (updates.assignments !== undefined) dbUpdates.assignments = updates.assignments;

  if (Platform.OS === 'web') {
    const { error } = await supabase
      .from('class_assignments')
      .update(dbUpdates)
      .eq('id', classAssignmentId);
    if (error) throw error;
  } else {
    await localDb.update('class_assignments', dbUpdates, classAssignmentId);
    await queueOfflineOperation('class_assignments', 'UPDATE', classAssignmentId, {
      id: classAssignmentId,
      ...dbUpdates,
    });
  }
};

export const addAssignmentToClass = async (
  classAssignmentId: string,
  assignment: Omit<AssignmentItem, 'id' | 'assignedAt'>
): Promise<void> => {
  const current = await getClassAssignment(classAssignmentId);
  if (!current) throw new Error('Class assignment not found');

  const newAssignment: AssignmentItem = {
    id: `assign_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    ...assignment,
    assignedAt: new Date().toISOString(),
  };

  const updatedAssignments = [...current.assignments, newAssignment];

  if (Platform.OS === 'web') {
    const { error } = await supabase
      .from('class_assignments')
      .update({ assignments: updatedAssignments })
      .eq('id', classAssignmentId);
    if (error) throw error;
  } else {
    const dbUpdates = {
      assignments: updatedAssignments
    };
    await localDb.update('class_assignments', dbUpdates, classAssignmentId);
    await queueOfflineOperation('class_assignments', 'UPDATE', classAssignmentId, {
      id: classAssignmentId,
      assignments: updatedAssignments,
    });
  }
};

export const removeAssignmentFromClass = async (
  classAssignmentId: string,
  assignmentId: string
): Promise<void> => {
  const current = await getClassAssignment(classAssignmentId);
  if (!current) throw new Error('Class assignment not found');

  const updated = current.assignments.filter((a) => a.id !== assignmentId);

  if (Platform.OS === 'web') {
    const { error } = await supabase
      .from('class_assignments')
      .update({ assignments: updated })
      .eq('id', classAssignmentId);
    if (error) throw error;
  } else {
    const dbUpdates = { assignments: updated };
    await localDb.update('class_assignments', dbUpdates, classAssignmentId);
    await queueOfflineOperation('class_assignments', 'UPDATE', classAssignmentId, {
      id: classAssignmentId,
      assignments: updated,
    });
  }
};

export const deleteClassAssignment = async (classAssignmentId: string): Promise<void> => {
  if (Platform.OS === 'web') {
    const { error } = await supabase.from('class_assignments').delete().eq('id', classAssignmentId);
    if (error) throw error;
  } else {
    await localDb.delete('class_assignments', classAssignmentId);
    await queueOfflineOperation('class_assignments', 'DELETE', classAssignmentId, null);
  }
};

export const duplicatePracticePlan = async (
  sourceClassAssignmentId: string,
  targetStudentId: string,
  targetInstructorId: string,
  targetClassDate: string
): Promise<string> => {
  const source = await getClassAssignment(sourceClassAssignmentId);
  if (!source) throw new Error('Source practice plan not found');

  const newId = generateUUID();
  const now = new Date().toISOString();
  const assignments: AssignmentItem[] = (source.assignments ?? []).map((a, i) => ({
    ...a,
    id: `assign_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 9)}`,
    assignedAt: now,
    assignedBy: a.assignedBy ?? targetInstructorId,
  }));

  const dbData = {
    id: newId,
    student_id: targetStudentId,
    instructor_id: targetInstructorId,
    class_id: `practice_plan_${Date.now()}`,
    class_date: targetClassDate,
    class_time: 'Practice plan',
    assignments,
    part_minutes: source.partMinutes || [],
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('class_assignments').insert(dbData);
    if (error) throw error;
  } else {
    await localDb.insert('class_assignments', dbData);
    await queueOfflineOperation('class_assignments', 'INSERT', newId, dbData);
  }

  return newId;
};

// ─── Assignment Submissions ───────────────────────────────────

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
  const submissionId = generateUUID();
  const dbData = {
    id: submissionId,
    assignment_id: assignmentId,
    class_assignment_id: classAssignmentId,
    student_id: studentId,
    instructor_id: instructorId,
    media_url: mediaUrl,
    media_type: mediaType,
    file_name: fileName,
    file_size: fileSize,
    practice_count: practiceCount,
    submitted_at: new Date().toISOString(),
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('assignment_submissions').insert(dbData);
    if (error) throw error;
  } else {
    await localDb.insert('assignment_submissions', dbData);
    await queueOfflineOperation('assignment_submissions', 'INSERT', submissionId, dbData);
  }
  return submissionId;
};

export const getAssignmentSubmissions = async (
  assignmentId: string,
  classAssignmentId?: string
): Promise<AssignmentSubmission[]> => {
  if (Platform.OS === 'web') {
    let query = supabase.from('assignment_submissions').select('*').eq('assignment_id', assignmentId);
    if (classAssignmentId) {
      query = query.eq('class_assignment_id', classAssignmentId);
    }
    const { data, error } = await query.order('submitted_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapAssignmentSubmission).filter(Boolean) as AssignmentSubmission[];
  } else {
    let rows = [];
    if (classAssignmentId) {
      rows = await localDb.list('assignment_submissions', 'assignment_id = ? AND class_assignment_id = ?', [assignmentId, classAssignmentId], 'submitted_at DESC');
    } else {
      rows = await localDb.list('assignment_submissions', 'assignment_id = ?', [assignmentId], 'submitted_at DESC');
    }
    return rows.map(mapAssignmentSubmission).filter(Boolean) as AssignmentSubmission[];
  }
};

export const getSubmissionsByClassAssignment = async (
  classAssignmentId: string
): Promise<AssignmentSubmission[]> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('assignment_submissions')
      .select('*')
      .eq('class_assignment_id', classAssignmentId)
      .order('submitted_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapAssignmentSubmission).filter(Boolean) as AssignmentSubmission[];
  } else {
    const rows = await localDb.list('assignment_submissions', 'class_assignment_id = ?', [classAssignmentId], 'submitted_at DESC');
    return rows.map(mapAssignmentSubmission).filter(Boolean) as AssignmentSubmission[];
  }
};

export const getSubmissionsByStudent = async (
  studentId: string,
  instructorId?: string
): Promise<AssignmentSubmission[]> => {
  if (Platform.OS === 'web') {
    let query = supabase.from('assignment_submissions').select('*').eq('student_id', studentId);
    if (instructorId) {
      query = query.eq('instructor_id', instructorId);
    }
    const { data, error } = await query.order('submitted_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapAssignmentSubmission).filter(Boolean) as AssignmentSubmission[];
  } else {
    let rows = [];
    if (instructorId) {
      rows = await localDb.list('assignment_submissions', 'student_id = ? AND instructor_id = ?', [studentId, instructorId], 'submitted_at DESC');
    } else {
      rows = await localDb.list('assignment_submissions', 'student_id = ?', [studentId], 'submitted_at DESC');
    }
    return rows.map(mapAssignmentSubmission).filter(Boolean) as AssignmentSubmission[];
  }
};

export const getClassAssignmentById = getClassAssignment;

export const ensureJitsiRoomForAssignment = async (
  classAssignmentId: string,
  jitsiRoomName: string
): Promise<void> => {
  if (Platform.OS === 'web') {
    const { error } = await supabase
      .from('class_assignments')
      .update({ jitsi_room_name: jitsiRoomName })
      .eq('id', classAssignmentId);
    if (error) throw error;
  } else {
    const dbUpdates = { jitsi_room_name: jitsiRoomName };
    await localDb.update('class_assignments', dbUpdates, classAssignmentId);
    await queueOfflineOperation('class_assignments', 'UPDATE', classAssignmentId, {
      id: classAssignmentId,
      ...dbUpdates,
    });
  }
};
