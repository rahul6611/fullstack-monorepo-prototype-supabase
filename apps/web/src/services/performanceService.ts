import { supabase } from '../config/supabase';
import { fetchUserData } from './userService';
import type { PerformanceRow } from '../types/database';

export type { PerformanceRow as Performance };

// ─── Share / Unshare ─────────────────────────────────────────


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
  sourceDocPath?: string,
): Promise<string> => {
  const studentData = await fetchUserData(studentId);

  const row: Omit<PerformanceRow, 'created_at' | 'updated_at'> = {
    id: submissionId,
    submission_id: submissionId,
    student_id: studentId,
    student_name:
      studentData?.firstName && studentData?.lastName
        ? `${studentData.firstName} ${studentData.lastName}`
        : studentData?.emailAddress ?? 'Unknown',
    student_email: studentData?.emailAddress ?? '',
    instructor_id: instructorId,
    media_url: mediaUrl,
    media_type: mediaType,
    file_name: fileName,
    title: title ?? '',
    notes: notes ?? '',
    file_size: fileSize,
    assignment_title: assignmentTitle ?? '',
    assignment_id: assignmentId ?? '',
    upload_type: uploadType ?? 'Performance',
    is_instructor_media: false,
    youtube_id: null,
    source_doc_path: sourceDocPath ?? null,
    likes: {},
    likes_count: 0,
    comments_count: 0,
    shared_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from('performances')
    .upsert(row, { onConflict: 'id' });

  if (error) {
    console.error('Error sharing recording to community:', error);
    throw error;
  }

  return submissionId;
};

/**
 * Firebase: addDoc / setDoc for instructor media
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
  sourceDocPath?: string,
): Promise<string> => {
  const instructorData = await fetchUserData(instructorId);

  const row: Omit<PerformanceRow, 'id' | 'created_at' | 'updated_at'> = {
    submission_id: submissionId ?? null,
    student_id: null,
    student_name:
      instructorData?.firstName && instructorData?.lastName
        ? `${instructorData.firstName} ${instructorData.lastName} (Instructor)`
        : instructorData?.emailAddress ?? 'Instructor',
    student_email: instructorData?.emailAddress ?? '',
    instructor_id: instructorId,
    media_url: mediaUrl,
    media_type: mediaType,
    file_name: fileName,
    title: title ?? '',
    notes: notes ?? '',
    file_size: fileSize,
    assignment_title: '',
    assignment_id: '',
    upload_type: uploadType,
    is_instructor_media: true,
    youtube_id: youtubeId ?? null,
    source_doc_path: sourceDocPath ?? null,
    likes: {},
    likes_count: 0,
    comments_count: 0,
    shared_at: new Date().toISOString(),
  };

  if (submissionId) {
    const { error } = await supabase
      .from('performances')
      .upsert({ ...row, id: submissionId }, { onConflict: 'id' });
    if (error) throw error;
    return submissionId;
  }

  const { data, error } = await supabase
    .from('performances')
    .insert(row)
    .select('id')
    .single();

  if (error) {
    console.error('Error sharing instructor media:', error);
    throw error;
  }

  return data.id;
};

// ─── Query Operations ─────────────────────────────────────────


export const getCommunityPerformances = async (
  instructorId?: string,
): Promise<PerformanceRow[]> => {
  let query = supabase
    .from('performances')
    .select('*')
    .order('shared_at', { ascending: false });

  if (instructorId) {
    query = query.eq('instructor_id', instructorId);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error getting community performances:', error);
    throw error;
  }

  return data ?? [];
};

/**
 * Firebase: query(collection(db,'performances'), where('studentId','==',studentId))
 */
export const getStudentPerformances = async (
  studentId: string,
): Promise<PerformanceRow[]> => {
  const { data, error } = await supabase
    .from('performances')
    .select('*')
    .eq('student_id', studentId)
    .order('shared_at', { ascending: false });

  if (error) {
    console.error('Error getting student performances:', error);
    throw error;
  }

  return data ?? [];
};


export const isSubmissionShared = async (
  submissionId: string,
  _studentId: string,
): Promise<boolean> => {
  const { data, error } = await supabase
    .from('performances')
    .select('id')
    .eq('submission_id', submissionId)
    .limit(1);

  if (error) {
    console.error('Error checking if submission is shared:', error);
    return false;
  }

  return (data?.length ?? 0) > 0;
};


export const getSharedSubmissionIds = async (
  studentId: string,
): Promise<Set<string>> => {
  const { data, error } = await supabase
    .from('performances')
    .select('submission_id')
    .eq('student_id', studentId);

  if (error) {
    console.error('Error getting shared submission IDs:', error);
    return new Set();
  }

  const ids = new Set<string>();
  data?.forEach((row) => {
    if (row.submission_id) ids.add(row.submission_id);
  });
  return ids;
};


export const getSharedSubmissionIdsByInstructor = async (
  instructorId: string,
): Promise<Set<string>> => {
  const { data, error } = await supabase
    .from('performances')
    .select('submission_id')
    .eq('instructor_id', instructorId);

  if (error) {
    console.error('Error getting shared submission IDs for instructor:', error);
    return new Set();
  }

  const ids = new Set<string>();
  data?.forEach((row) => {
    if (row.submission_id) ids.add(row.submission_id);
  });
  return ids;
};


export const unshareFromCommunity = async (submissionId: string): Promise<void> => {
  const { error } = await supabase
    .from('performances')
    .delete()
    .eq('submission_id', submissionId);

  if (error) {
    console.error('Error unsharing from community:', error);
    throw error;
  }
};
