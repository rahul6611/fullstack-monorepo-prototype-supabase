import { supabase } from '../config/supabase';
import type { ClassAssignment, AssignmentSubmission } from '../types/assignment';
import type { ClassAssignmentRow, AssignmentSubmissionRow, AssignmentItem } from '../types/database';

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
    mediaType: row.media_type as 'video' | 'audio',
    fileName: row.file_name,
    fileSize: row.file_size || 0,
    practiceCount: row.practice_count,
    submittedAt: row.submitted_at || row.created_at,
    createdAt: row.created_at,
  };
};

// ─── Class Assignments ────────────────────────────────────────

export const createClassAssignment = async (
  studentId: string,
  instructorId: string,
  classId: string,
  classDate: string,
  classTime?: string,
  initialAssignments?: AssignmentItem[],
  partMinutes?: number[],
): Promise<string> => {
  const now = new Date().toISOString();
  const assignments = (initialAssignments ?? []).map((a, i) => ({
    ...a,
    id: `assign_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 9)}`,
    assignedAt: now,
  }));

  const { data, error } = await supabase
    .from('class_assignments')
    .insert({
      student_id: studentId,
      instructor_id: instructorId,
      class_id: classId,
      class_date: classDate,
      class_time: classTime ?? '',
      assignments,
      ...(partMinutes?.length ? { part_minutes: partMinutes } : {}),
    })
    .select('id')
    .single();

  if (error) {
    console.error('Error creating class assignment:', error);
    throw error;
  }

  return data.id;
};

export const getClassAssignment = async (
  classAssignmentId: string,
): Promise<ClassAssignment | null> => {
  const { data, error } = await supabase
    .from('class_assignments')
    .select('*')
    .eq('id', classAssignmentId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    console.error('Error getting class assignment:', error);
    throw error;
  }

  return mapClassAssignment(data);
};

export const getClassAssignmentsByStudent = async (
  studentId: string,
  instructorId?: string,
): Promise<ClassAssignment[]> => {
  let query = supabase
    .from('class_assignments')
    .select('*')
    .eq('student_id', studentId);

  if (instructorId) {
    query = query.eq('instructor_id', instructorId);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error getting class assignments by student:', error);
    throw error;
  }

  const mapped = (data ?? []).map(mapClassAssignment).filter(Boolean) as ClassAssignment[];

  return mapped.sort((a, b) => {
    const aDate = new Date(a.classDate || '').getTime();
    const bDate = new Date(b.classDate || '').getTime();
    return bDate - aDate;
  });
};

export const getClassAssignmentsByInstructor = async (
  instructorId: string,
  studentId?: string,
): Promise<ClassAssignmentRow[]> => {
  let query = supabase
    .from('class_assignments')
    .select('*')
    .eq('instructor_id', instructorId);

  if (studentId) {
    query = query.eq('student_id', studentId);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error getting class assignments by instructor:', error);
    throw error;
  }

  return (data ?? []).sort((a, b) => {
    const aDate = new Date(a.class_date || '').getTime();
    const bDate = new Date(b.class_date || '').getTime();
    return bDate - aDate;
  });
};

export const addAssignmentToClass = async (
  classAssignmentId: string,
  assignment: Omit<AssignmentItem, 'id' | 'assignedAt'>,
): Promise<void> => {
  const current = await getClassAssignment(classAssignmentId);
  if (!current) throw new Error('Class assignment not found');

  const newAssignment: AssignmentItem = {
    id: `assign_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    ...assignment,
    assignedAt: new Date().toISOString(),
  };

  const { error } = await supabase
    .from('class_assignments')
    .update({ assignments: [...current.assignments, newAssignment] })
    .eq('id', classAssignmentId);

  if (error) throw error;
};

export const updateClassAssignmentPartMinutes = async (
  classAssignmentId: string,
  partMinutes: number[],
): Promise<void> => {
  const { error } = await supabase
    .from('class_assignments')
    .update({ part_minutes: partMinutes })
    .eq('id', classAssignmentId);

  if (error) throw error;
};

export const updateClassAssignmentDate = async (
  classAssignmentId: string,
  classDate: string,
): Promise<void> => {
  const { error } = await supabase
    .from('class_assignments')
    .update({ class_date: classDate })
    .eq('id', classAssignmentId);

  if (error) throw error;
};

export const removeAssignmentFromClass = async (
  classAssignmentId: string,
  assignmentId: string,
): Promise<void> => {
  const current = await getClassAssignment(classAssignmentId);
  if (!current) throw new Error('Class assignment not found');

  const updated = current.assignments.filter((a) => a.id !== assignmentId);

  const { error } = await supabase
    .from('class_assignments')
    .update({ assignments: updated })
    .eq('id', classAssignmentId);

  if (error) throw error;
};

export const removeAssignmentsFromClass = async (
  classAssignmentId: string,
  assignmentIds: string[],
): Promise<void> => {
  if (!assignmentIds.length) return;

  const current = await getClassAssignment(classAssignmentId);
  if (!current) throw new Error('Class assignment not found');

  const idsToRemove = new Set(assignmentIds);
  const updated = current.assignments.filter((a) => !idsToRemove.has(a.id));

  const { error } = await supabase
    .from('class_assignments')
    .update({ assignments: updated })
    .eq('id', classAssignmentId);

  if (error) throw error;
};

export const deleteClassAssignment = async (classAssignmentId: string): Promise<void> => {
  const { error } = await supabase
    .from('class_assignments')
    .delete()
    .eq('id', classAssignmentId);

  if (error) throw error;
};

export const duplicateClassAssignments = async (
  sourceClassAssignmentId: string,
  targetStudentId: string,
  targetInstructorId: string,
  classId: string,
  targetClassDate: string,
  classTime: string,
): Promise<string> => {
  const source = await getClassAssignment(sourceClassAssignmentId);
  if (!source) throw new Error('Source practice plan not found');

  const now = new Date().toISOString();
  const assignments: AssignmentItem[] = (source.assignments ?? []).map((a, i) => ({
    ...a,
    id: `assign_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 9)}`,
    assignedAt: now,
    assignedBy: a.assignedBy ?? targetInstructorId,
  }));

  const { data, error } = await supabase
    .from('class_assignments')
    .insert({
      student_id: targetStudentId,
      instructor_id: targetInstructorId,
      class_id: classId,
      class_date: targetClassDate,
      class_time: classTime,
      assignments,
      ...(source.partMinutes?.length ? { part_minutes: source.partMinutes } : {}),
    })
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
};

export const duplicatePracticePlan = async (
  sourceClassAssignmentId: string,
  targetStudentId: string,
  targetInstructorId: string,
  targetClassDate: string,
): Promise<string> => {
  const source = await getClassAssignment(sourceClassAssignmentId);
  if (!source) throw new Error('Source practice plan not found');

  const now = new Date().toISOString();
  const assignments: AssignmentItem[] = (source.assignments ?? []).map((a, i) => ({
    ...a,
    id: `assign_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 9)}`,
    assignedAt: now,
    assignedBy: a.assignedBy ?? targetInstructorId,
  }));

  const { data, error } = await supabase
    .from('class_assignments')
    .insert({
      student_id: targetStudentId,
      instructor_id: targetInstructorId,
      class_id: `practice_plan_${Date.now()}`,
      class_date: targetClassDate,
      class_time: 'Practice plan',
      assignments,
      ...(source.partMinutes?.length ? { part_minutes: source.partMinutes } : {}),
    })
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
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
  practiceCount: number = 0,
): Promise<string> => {
  const { data, error } = await supabase
    .from('assignment_submissions')
    .insert({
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
    })
    .select('id')
    .single();

  if (error) {
    console.error('Error creating assignment submission:', error);
    throw error;
  }

  return data.id;
};

export const getAssignmentSubmissions = async (
  assignmentId: string,
  classAssignmentId?: string,
): Promise<AssignmentSubmission[]> => {
  let query = supabase
    .from('assignment_submissions')
    .select('*')
    .eq('assignment_id', assignmentId);

  if (classAssignmentId) {
    query = query.eq('class_assignment_id', classAssignmentId);
  }

  const { data, error } = await query.order('submitted_at', { ascending: false });

  if (error) {
    console.error('Error getting assignment submissions:', error);
    throw error;
  }

  return (data ?? []).map(mapAssignmentSubmission).filter(Boolean) as AssignmentSubmission[];
};

export const getSubmissionsByClassAssignment = async (
  classAssignmentId: string,
): Promise<AssignmentSubmission[]> => {
  const { data, error } = await supabase
    .from('assignment_submissions')
    .select('*')
    .eq('class_assignment_id', classAssignmentId)
    .order('submitted_at', { ascending: false });

  if (error) {
    console.error('Error getting submissions by class assignment:', error);
    throw error;
  }

  return (data ?? []).map(mapAssignmentSubmission).filter(Boolean) as AssignmentSubmission[];
};

export const getSubmissionsByStudent = async (
  studentId: string,
  instructorId?: string,
): Promise<AssignmentSubmission[]> => {
  let query = supabase
    .from('assignment_submissions')
    .select('*')
    .eq('student_id', studentId);

  if (instructorId) {
    query = query.eq('instructor_id', instructorId);
  }

  const { data, error } = await query.order('submitted_at', { ascending: false });

  if (error) {
    console.error('Error getting submissions by student:', error);
    throw error;
  }

  return (data ?? []).map(mapAssignmentSubmission).filter(Boolean) as AssignmentSubmission[];
};
