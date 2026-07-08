
import { supabase } from '../config/supabase';
import type { UserRow, AccountType } from '../types/database';
import type { User, StudentUser, InstructorUser, SuperAdminUser } from '../types/user';

// ─── Type aliases mirroring src/types/user.ts ────────────────

export type { AccountType };

export interface UserPreferences {
  notationSystem?: string;
  showTablaTab?: boolean;
  showPakhawajTab?: boolean;
  showMridangamTab?: boolean;
}

export type HideableSystemItemType = 'raag' | 'song' | 'taal' | 'exerciseCollection';

export const mapUserRowToUser = (row: any): User | null => {
  if (!row) return null;
  const base = {
    userId: row.id,
    firebaseUid: row.id,
    firstName: row.first_name || '',
    lastName: row.last_name || '',
    emailAddress: row.email_address || '',
    accountType: row.account_type as any,
    musicSubStyleTypes: row.music_sub_style_types || [],
    hiddenSystemDefaults: row.hidden_system_defaults || {},
    preferences: row.preferences || {},
  };

  if (row.account_type === 'Student') {
    return {
      ...base,
      accountType: 'Student',
      joiningDate: row.joining_date || '',
      activeStatus: row.active_status === undefined ? true : !!row.active_status,
      instructorIds: row.instructor_ids || [],
      instructorEmails: row.instructor_emails || [],
      sharedItems: row.shared_items || [],
      assignedModules: row.assigned_modules || [],
    } as StudentUser;
  }

  if (row.account_type === 'Instructor') {
    return {
      ...base,
      accountType: 'Instructor',
      studentsArray: row.students_array || [],
      createdModules: row.created_modules || [],
      sharedItemsFromStudents: row.shared_items_from_students || [],
    } as InstructorUser;
  }

  if (row.account_type === 'SuperAdmin') {
    return {
      ...base,
      accountType: 'SuperAdmin',
      permissions: row.permissions || [],
    } as SuperAdminUser;
  }

  return base as any;
};

// ─── Read Operations ─────────────────────────────────────────


export const fetchUserData = async (userId: string): Promise<User | null> => {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null; // row not found
    console.error('Error fetching user data:', error);
    throw error;
  }

  return mapUserRowToUser(data);
};


export const fetchAllUsers = async (): Promise<User[]> => {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Error fetching all users:', error);
    throw error;
  }

  return (data ?? []).map(mapUserRowToUser).filter(Boolean) as User[];
};


export const fetchAllStudents = async (): Promise<User[]> => {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('account_type', 'Student' satisfies AccountType)
    .order('first_name', { ascending: true });

  if (error) {
    console.error('Error fetching all students:', error);
    throw error;
  }

  return (data ?? []).map(mapUserRowToUser).filter(Boolean) as User[];
};


export const fetchAllInstructors = async (): Promise<User[]> => {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .in('account_type', ['Instructor', 'SuperAdmin'] satisfies AccountType[])
    .order('first_name', { ascending: true });

  if (error) {
    console.error('Error fetching all instructors:', error);
    throw error;
  }

  return (data ?? []).map(mapUserRowToUser).filter(Boolean) as User[];
};

// ─── Update Operations ────────────────────────────────────────

export const hideSystemDefaultItemForUser = async (
  userId: string,
  itemType: HideableSystemItemType,
  itemId: string,
): Promise<void> => {
  const { data: user, error: fetchError } = await supabase
    .from('users')
    .select('hidden_system_defaults')
    .eq('id', userId)
    .single();

  if (fetchError || !user) throw new Error('User not found');

  const defaults = { ...(user.hidden_system_defaults as Record<string, any>) };
  const existing: string[] = (defaults[itemType] as string[]) ?? [];
  if (!existing.includes(itemId)) {
    defaults[itemType] = [...existing, itemId];
  }

  const { error } = await supabase
    .from('users')
    .update({ hidden_system_defaults: defaults })
    .eq('id', userId);

  if (error) {
    console.error('Error hiding system default item:', error);
    throw error;
  }
};


export const unhideSystemDefaultItemForUser = async (
  userId: string,
  itemType: HideableSystemItemType,
  itemId: string,
): Promise<void> => {
  const { data: user, error: fetchError } = await supabase
    .from('users')
    .select('hidden_system_defaults')
    .eq('id', userId)
    .single();

  if (fetchError || !user) throw new Error('User not found');

  const defaults = { ...(user.hidden_system_defaults as Record<string, any>) };
  const existing: string[] = (defaults[itemType] as string[]) ?? [];
  defaults[itemType] = existing.filter((id) => id !== itemId);

  const { error } = await supabase
    .from('users')
    .update({ hidden_system_defaults: defaults })
    .eq('id', userId);

  if (error) {
    console.error('Error unhiding system default item:', error);
    throw error;
  }
};

/**
 * Firebase: updateDoc(ref, { [`preferences.${key}`]: value, ... })
 */
export const updateUserPreferences = async (
  userId: string,
  preferences: Partial<UserPreferences>,
): Promise<void> => {
  const { data: user, error: fetchError } = await supabase
    .from('users')
    .select('preferences')
    .eq('id', userId)
    .single();

  if (fetchError || !user) throw new Error('User not found');

  const merged = {
    ...(user.preferences as Record<string, unknown>),
    ...preferences,
  };

  const { error } = await supabase
    .from('users')
    .update({ preferences: merged })
    .eq('id', userId);

  if (error) {
    console.error('Error updating user preferences:', error);
    throw error;
  }
};

/**
 * Firebase: getDoc(userId) then return data.preferences
 */
export const getUserPreferences = async (
  userId: string,
): Promise<UserPreferences | null> => {
  const user = await fetchUserData(userId);
  if (!user) return null;
  return (user.preferences as UserPreferences) || null;
};


export const updateUserData = async (
  userId: string,
  updates: Partial<UserRow>,
): Promise<void> => {
  const { error } = await supabase
    .from('users')
    .update(updates)
    .eq('id', userId);

  if (error) {
    console.error('Error updating user data:', error);
    throw error;
  }
};
