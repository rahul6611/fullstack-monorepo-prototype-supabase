import { Platform } from 'react-native';
import { supabase } from '../config/supabase';
import { localDb } from '../sqliteDb';
import { queueOfflineOperation } from '../sqliteSync';
import { fetchUserData } from './userService';
import type { PerformanceRow } from '../types/database';

export type { PerformanceRow as Performance };

const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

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
  sourceDocPath?: string
): Promise<string> => {
  const studentData = await fetchUserData(studentId);

  const row: Omit<PerformanceRow, 'created_at' | 'updated_at'> = {
    id: submissionId,
    submission_id: submissionId,
    student_id: studentId,
    student_name:
      studentData?.first_name && studentData?.last_name
        ? `${studentData.first_name} ${studentData.last_name}`
        : studentData?.email_address ?? 'Unknown',
    student_email: studentData?.email_address ?? '',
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

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('performances').upsert(row, { onConflict: 'id' });
    if (error) throw error;
  } else {
    await localDb.insert('performances', row);
    await queueOfflineOperation('performances', 'INSERT', submissionId, row);
  }

  return submissionId;
};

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
  const instructorData = await fetchUserData(instructorId);
  const targetId = submissionId || generateUUID();

  const row = {
    id: targetId,
    submission_id: submissionId ?? null,
    student_id: null,
    student_name:
      instructorData?.first_name && instructorData?.last_name
        ? `${instructorData.first_name} ${instructorData.last_name} (Instructor)`
        : instructorData?.email_address ?? 'Instructor',
    student_email: instructorData?.email_address ?? '',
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

  if (Platform.OS === 'web') {
    if (submissionId) {
      const { error } = await supabase.from('performances').upsert(row, { onConflict: 'id' });
      if (error) throw error;
    } else {
      const { error } = await supabase.from('performances').insert(row);
      if (error) throw error;
    }
  } else {
    await localDb.insert('performances', row);
    await queueOfflineOperation('performances', 'INSERT', targetId, row);
  }

  return targetId;
};

// ─── Query Operations ─────────────────────────────────────────

export const getCommunityPerformances = async (
  instructorId?: string
): Promise<PerformanceRow[]> => {
  if (Platform.OS === 'web') {
    let query = supabase.from('performances').select('*').order('shared_at', { ascending: false });
    if (instructorId) {
      query = query.eq('instructor_id', instructorId);
    }
    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  } else {
    let rows = [];
    if (instructorId) {
      rows = await localDb.list('performances', 'instructor_id = ?', [instructorId], 'shared_at DESC');
    } else {
      rows = await localDb.list('performances', undefined, [], 'shared_at DESC');
    }
    return rows as PerformanceRow[];
  }
};

export const getStudentPerformances = async (
  studentId: string
): Promise<PerformanceRow[]> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('performances')
      .select('*')
      .eq('student_id', studentId)
      .order('shared_at', { ascending: false });
    if (error) throw error;
    return data ?? [];
  } else {
    const rows = await localDb.list('performances', 'student_id = ?', [studentId], 'shared_at DESC');
    return rows as PerformanceRow[];
  }
};

export const isSubmissionShared = async (
  submissionId: string,
  _studentId: string
): Promise<boolean> => {
  if (Platform.OS === 'web') {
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
  } else {
    const rows = await localDb.list('performances', 'submission_id = ?', [submissionId]);
    return rows.length > 0;
  }
};

export const getSharedSubmissionIds = async (
  studentId: string
): Promise<Set<string>> => {
  const ids = new Set<string>();
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('performances')
      .select('submission_id')
      .eq('student_id', studentId);
    if (error) {
      console.error('Error getting shared submission IDs:', error);
      return ids;
    }
    data?.forEach((row) => {
      if (row.submission_id) ids.add(row.submission_id);
    });
  } else {
    const rows = await localDb.list('performances', 'student_id = ?', [studentId]);
    rows.forEach((row) => {
      if (row.submission_id) ids.add(row.submission_id);
    });
  }
  return ids;
};

export const getSharedSubmissionIdsByInstructor = async (
  instructorId: string
): Promise<Set<string>> => {
  const ids = new Set<string>();
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('performances')
      .select('submission_id')
      .eq('instructor_id', instructorId);
    if (error) {
      console.error('Error getting shared submission IDs for instructor:', error);
      return ids;
    }
    data?.forEach((row) => {
      if (row.submission_id) ids.add(row.submission_id);
    });
  } else {
    const rows = await localDb.list('performances', 'instructor_id = ?', [instructorId]);
    rows.forEach((row) => {
      if (row.submission_id) ids.add(row.submission_id);
    });
  }
  return ids;
};

export const unshareFromCommunity = async (submissionId: string): Promise<void> => {
  if (Platform.OS === 'web') {
    const { error } = await supabase
      .from('performances')
      .delete()
      .eq('submission_id', submissionId);
    if (error) {
      console.error('Error unsharing from community:', error);
      throw error;
    }
  } else {
    const rows = await localDb.list('performances', 'submission_id = ?', [submissionId]);
    for (const r of rows) {
      await localDb.delete('performances', r.id);
      await queueOfflineOperation('performances', 'DELETE', r.id, null);
    }
  }
};
