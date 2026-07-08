import { Platform } from 'react-native';
import { supabase } from '../config/supabase';
import { localDb } from '../sqliteDb';
import { queueOfflineOperation, getIsOnline } from '../sqliteSync';
import type { User, StudentUser, InstructorUser, UserPreferences } from '@music-app/types';

export type HideableSystemItemType = 'raag' | 'song' | 'taal' | 'exerciseCollection';

const mapUser = (row: any): any => {
  if (!row) return null;
  return {
    ...row,
    firebaseUid: row.id, 
    accountType: row.account_type,
    emailAddress: row.email_address,
    musicSubStyleTypes: row.music_sub_style_types || [],
    hiddenSystemDefaults: row.hidden_system_defaults || { raag: [], song: [], taal: [], exerciseCollection: [] },
    preferences: row.preferences || {},
    status: row.status,
    invitationType: row.invitation_type,
    isTemporary: row.is_temporary === 1 || row.is_temporary === true
  };
};

export const fetchUserData = async (userId: string): Promise<User | null> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase.from('users').select('*').eq('id', userId).single();
    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }
    return mapUser(data);
  } else {
    const row = await localDb.get('users', userId);
    return mapUser(row);
  }
};

export const fetchAllUsers = async (): Promise<User[]> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase.from('users').select('*').order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(mapUser);
  } else {
    const rows = await localDb.list('users', undefined, [], 'created_at ASC');
    return rows.map(mapUser);
  }
};

export const fetchAllStudents = async (): Promise<Array<StudentUser & { firebaseUid: string }>> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('account_type', 'Student')
      .order('first_name', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(mapUser);
  } else {
    const rows = await localDb.list('users', "account_type = 'Student'", [], 'first_name ASC');
    return rows.map(mapUser);
  }
};

export const fetchAllInstructors = async (): Promise<Array<InstructorUser & { firebaseUid: string }>> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .in('account_type', ['Instructor', 'SuperAdmin'])
      .order('first_name', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(mapUser);
  } else {
    const rows = await localDb.list('users', "account_type IN ('Instructor', 'SuperAdmin')", [], 'first_name ASC');
    return rows.map(mapUser);
  }
};

export const updateUserPreferences = async (
  userId: string,
  preferences: Partial<UserPreferences>
): Promise<void> => {
  const existing = await fetchUserData(userId);
  const mergedPrefs = {
    ...(existing?.preferences || {}),
    ...preferences
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase
      .from('users')
      .update({ preferences: mergedPrefs })
      .eq('id', userId);
    if (error) throw error;
  } else {
    await localDb.update('users', { preferences: mergedPrefs }, userId);
    await queueOfflineOperation('users', 'UPDATE', userId, { id: userId, preferences: mergedPrefs });
  }
};

export const getUserPreferences = async (userId: string): Promise<UserPreferences | null> => {
  const userData = await fetchUserData(userId);
  return userData?.preferences || null;
};

export const updateUserData = async (userId: string, updates: Partial<any>): Promise<void> => {
  const dbUpdates = { ...updates };
  if (updates.accountType !== undefined) {
    dbUpdates.account_type = updates.accountType;
    delete dbUpdates.accountType;
  }
  if (updates.emailAddress !== undefined) {
    dbUpdates.email_address = updates.emailAddress;
    delete dbUpdates.emailAddress;
  }

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('users').update(dbUpdates).eq('id', userId);
    if (error) throw error;
  } else {
    await localDb.update('users', dbUpdates, userId);
    await queueOfflineOperation('users', 'UPDATE', userId, { id: userId, ...dbUpdates });
  }
};

export const getInstructorStudents = async (instructorId: string): Promise<Array<StudentUser & { firebaseUid: string }>> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('student_instructor_links')
      .select('student_id, users!student_instructor_links_student_id_fkey(*)')
      .eq('instructor_id', instructorId)
      .eq('active_status', true);
    if (error) throw error;
    return (data ?? []).map((d: any) => mapUser(d.users)).filter(Boolean);
  } else {
    const links = await localDb.list('student_instructor_links', 'instructor_id = ? AND active_status = 1', [instructorId]);
    const studentIds = links.map(l => l.student_id);
    if (studentIds.length === 0) return [];
    const placeholders = studentIds.map(() => '?').join(',');
    const students = await localDb.list('users', `id IN (${placeholders})`, studentIds);
    return students.map(mapUser);
  }
};

export const unlinkStudentFromInstructor = async (studentId: string, instructorId: string): Promise<void> => {
  if (Platform.OS === 'web') {
    const { error } = await supabase
      .from('student_instructor_links')
      .delete()
      .eq('student_id', studentId)
      .eq('instructor_id', instructorId);
    if (error) throw error;
  } else {
    const links = await localDb.list(
      'student_instructor_links',
      'student_id = ? AND instructor_id = ?',
      [studentId, instructorId]
    );
    if (links.length > 0) {
      const link = links[0];
      await localDb.delete('student_instructor_links', link.id);
      await queueOfflineOperation('student_instructor_links', 'DELETE', link.id, null);
    }
  }
};

export const hideSystemDefaultItemForUser = async (
  userId: string,
  itemType: HideableSystemItemType,
  itemId: string
): Promise<void> => {
  const user = await fetchUserData(userId);
  if (!user) throw new Error('User not found');

  const defaults = { ...(user.hiddenSystemDefaults || {}) };
  const existing: string[] = defaults[itemType] || [];
  if (!existing.includes(itemId)) {
    defaults[itemType] = [...existing, itemId];
  }

  if (Platform.OS === 'web') {
    const { error } = await supabase
      .from('users')
      .update({ hidden_system_defaults: defaults })
      .eq('id', userId);
    if (error) throw error;
  } else {
    await localDb.update('users', { hidden_system_defaults: defaults }, userId);
    await queueOfflineOperation('users', 'UPDATE', userId, { id: userId, hidden_system_defaults: defaults });
  }
};

export const unhideSystemDefaultItemForUser = async (
  userId: string,
  itemType: HideableSystemItemType,
  itemId: string
): Promise<void> => {
  const user = await fetchUserData(userId);
  if (!user) throw new Error('User not found');

  const defaults = { ...(user.hiddenSystemDefaults || {}) };
  const existing: string[] = defaults[itemType] || [];
  defaults[itemType] = existing.filter((id) => id !== itemId);

  if (Platform.OS === 'web') {
    const { error } = await supabase
      .from('users')
      .update({ hidden_system_defaults: defaults })
      .eq('id', userId);
    if (error) throw error;
  } else {
    await localDb.update('users', { hidden_system_defaults: defaults }, userId);
    await queueOfflineOperation('users', 'UPDATE', userId, { id: userId, hidden_system_defaults: defaults });
  }
};

export const linkStudentToInstructor = async (
  studentId: string,
  instructorId: string
): Promise<void> => {
  const linkId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
  
  const dbData = {
    id: linkId,
    student_id: studentId,
    instructor_id: instructorId,
    active_status: 1,
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase
      .from('student_instructor_links')
      .upsert({ student_id: studentId, instructor_id: instructorId }, {
        onConflict: 'student_id,instructor_id',
      });
    if (error) throw error;
  } else {
    const links = await localDb.list('student_instructor_links', 'student_id = ? AND instructor_id = ?', [studentId, instructorId]);
    if (links.length > 0) {
      await localDb.update('student_instructor_links', { active_status: 1 }, links[0].id);
      await queueOfflineOperation('student_instructor_links', 'UPDATE', links[0].id, { id: links[0].id, active_status: true });
    } else {
      await localDb.insert('student_instructor_links', dbData);
      await queueOfflineOperation('student_instructor_links', 'INSERT', linkId, dbData);
    }
  }
};
