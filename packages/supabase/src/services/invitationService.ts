import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../config/supabase';
import { localDb } from '../sqliteDb';
import { queueOfflineOperation } from '../sqliteSync';
import type { UserRow } from '../types/database';

export interface StudentInvitation {
  id?: string;
  instructorId: string;
  instructorEmail: string;
  instructorName: string;
  studentEmail: string;
  token: string;
  status: 'pending' | 'accepted' | 'expired';
  createdAt: Date;
  expiresAt: Date;
  acceptedAt?: Date;
  instructorMusicSubStyleTypes?: string[];
}

const generateInvitationToken = (): string =>
  `inv_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;

const mapUserRowToInvitation = (data: any): StudentInvitation => ({
  id: data.id,
  instructorId: data.invited_by_instructor_id ?? '',
  instructorEmail: '',
  instructorName: '',
  studentEmail: data.email_address || data.email,
  token: data.invitation_token ?? '',
  status: data.status as 'pending' | 'accepted' | 'expired',
  createdAt: new Date(data.created_at || data.createdAt),
  expiresAt: new Date(data.invitation_expires_at || data.invitationExpiresAt || data.created_at),
  acceptedAt: data.invitation_accepted_at || data.invitationAcceptedAt ? new Date(data.invitation_accepted_at || data.invitationAcceptedAt) : undefined,
  instructorMusicSubStyleTypes: [],
});

export const createStudentInvitation = async (
  instructorId: string,
  instructorEmail: string,
  instructorName: string,
  studentEmail: string
): Promise<StudentInvitation> => {
  const normalizedEmail = studentEmail.toLowerCase().trim();

  if (Platform.OS === 'web') {
    const { data: existingUsers } = await supabase
      .from('users')
      .select('id, account_type, status, invitation_type')
      .eq('email_address', normalizedEmail)
      .limit(1);

    if (existingUsers?.length) {
      const existing = existingUsers[0];
      if (existing.account_type === 'Student') {
        const { data: link } = await supabase
          .from('student_instructor_links')
          .select('id')
          .eq('student_id', existing.id)
          .eq('instructor_id', instructorId)
          .single();

        if (link) throw new Error('This student is already linked to you.');
      }
      if (existing.status === 'pending' && existing.invitation_type === 'student') {
        throw new Error('An invitation has already been sent to this email address.');
      }
    }

    const { data: instructorData } = await supabase
      .from('users')
      .select('music_sub_style_types')
      .eq('id', instructorId)
      .single();

    const instructorMusicSubStyleTypes = instructorData?.music_sub_style_types ?? [];
    const token = generateInvitationToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const tempUserId = `00000000-0000-0000-0000-${Date.now().toString(16).padStart(12, '0')}`;
    const { data: newUser, error: userErr } = await supabase
      .from('users')
      .insert({
        id: tempUserId,
        email_address: normalizedEmail,
        first_name: 'Invited',
        last_name: 'Student',
        account_type: 'Student',
        music_sub_style_types: [],
        status: 'pending',
        invitation_type: 'student',
        invitation_token: token,
        invitation_expires_at: expiresAt.toISOString(),
        is_temporary: true,
        invited_by_instructor_id: instructorId,
        preferences: {},
        hidden_system_defaults: {},
        shared_items_from_students: [],
      })
      .select('id')
      .single();

    if (userErr) throw userErr;

    const redirectTo = `${typeof window !== 'undefined' ? window.location.origin : ''}/signup?invite=${token}`;
    const { error: otpErr } = await supabase.auth.signInWithOtp({
      email: normalizedEmail,
      options: {
        emailRedirectTo: redirectTo,
        shouldCreateUser: true,
      },
    });

    if (otpErr) throw otpErr;

    return {
      id: newUser?.id,
      instructorId,
      instructorEmail,
      instructorName,
      studentEmail: normalizedEmail,
      token,
      status: 'pending',
      createdAt: now,
      expiresAt,
      instructorMusicSubStyleTypes,
    };
  } else {
    const token = generateInvitationToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const id = generateInvitationToken(); 

    const dbData = {
      id,
      email_address: normalizedEmail,
      first_name: 'Invited',
      last_name: 'Student',
      account_type: 'Student',
      status: 'pending',
      invitation_type: 'student',
      invitation_token: token,
      invitation_expires_at: expiresAt.toISOString(),
      is_temporary: 1,
      invited_by_instructor_id: instructorId,
    };

    await localDb.insert('users', dbData);
    await queueOfflineOperation('users', 'INSERT', id, dbData);

    return {
      id,
      instructorId,
      instructorEmail,
      instructorName,
      studentEmail: normalizedEmail,
      token,
      status: 'pending',
      createdAt: now,
      expiresAt,
      instructorMusicSubStyleTypes: [],
    };
  }
};

export const getInvitationByToken = async (token: string): Promise<StudentInvitation | null> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('invitation_token', token)
      .eq('status', 'pending')
      .eq('invitation_type', 'student')
      .single();

    if (error || !data) return null;

    const expiresAt = new Date(data.invitation_expires_at!);
    if (expiresAt < new Date()) {
      await supabase.from('users').update({ status: 'expired' }).eq('id', data.id);
      return null;
    }

    return mapUserRowToInvitation(data);
  } else {
    const rows = await localDb.list('users', 'invitation_token = ? AND status = ?', [token, 'pending']);
    if (rows.length === 0) return null;
    return mapUserRowToInvitation(rows[0]);
  }
};

export const getInvitationByEmail = async (email: string): Promise<StudentInvitation | null> => {
  const normEmail = email.toLowerCase().trim();
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('email_address', normEmail)
      .eq('status', 'pending')
      .eq('invitation_type', 'student')
      .single();

    if (error || !data) return null;

    const expiresAt = new Date(data.invitation_expires_at!);
    if (expiresAt < new Date()) {
      await supabase.from('users').update({ status: 'expired' }).eq('id', data.id);
      return null;
    }

    return mapUserRowToInvitation(data);
  } else {
    const rows = await localDb.list('users', 'email_address = ? AND status = ?', [normEmail, 'pending']);
    if (rows.length === 0) return null;
    return mapUserRowToInvitation(rows[0]);
  }
};

export const acceptInvitation = async (token: string): Promise<void> => {
  if (Platform.OS === 'web') {
    const { error } = await supabase
      .from('users')
      .update({
        status: 'accepted',
        invitation_accepted_at: new Date().toISOString(),
      })
      .eq('invitation_token', token);
    if (error) throw error;
  } else {
    const rows = await localDb.list('users', 'invitation_token = ?', [token]);
    if (rows.length > 0) {
      const user = rows[0];
      const updates = { status: 'accepted', invitation_accepted_at: new Date().toISOString() };
      await localDb.update('users', updates, user.id);
      await queueOfflineOperation('users', 'UPDATE', user.id, { id: user.id, ...updates });
    }
  }
};

export const getInstructorInvitations = async (
  instructorId: string
): Promise<StudentInvitation[]> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('invited_by_instructor_id', instructorId)
      .eq('invitation_type', 'student')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapUserRowToInvitation);
  } else {
    const rows = await localDb.list('users', 'invited_by_instructor_id = ? AND invitation_type = ?', [instructorId, 'student'], 'created_at DESC');
    return rows.map(mapUserRowToInvitation);
  }
};

export const deleteInvitation = async (invitationId: string): Promise<void> => {
  if (Platform.OS === 'web') {
    const { error } = await supabase.from('users').delete().eq('id', invitationId);
    if (error) throw error;
  } else {
    await localDb.delete('users', invitationId);
    await queueOfflineOperation('users', 'DELETE', invitationId, null);
  }
};

export const getInvitationUrl = (token: string, baseUrl?: string): string => {
  const url = baseUrl ?? (typeof window !== 'undefined' ? window.location.origin : '');
  return `${url}/signup?invite=${token}`;
};

export const isEmailLinkSignIn = (): boolean => {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash;
  return hash.includes('access_token') || hash.includes('type=magiclink');
};

export const getStoredInvitationToken = async (): Promise<string | null> => {
  if (Platform.OS === 'web') {
    return typeof window !== 'undefined' ? window.localStorage.getItem('invitationToken') : null;
  } else {
    return await AsyncStorage.getItem('invitationToken');
  }
};

export const clearStoredInvitationData = async (): Promise<void> => {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('emailForSignIn');
      window.localStorage.removeItem('invitationToken');
    }
  } else {
    await AsyncStorage.removeItem('emailForSignIn');
    await AsyncStorage.removeItem('invitationToken');
  }
};
