import { supabase } from '../config/supabase';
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

// ─── Generate invitation token ────────────────────────────────

const generateInvitationToken = (): string =>
  `inv_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;

// ─── Create invitation ────────────────────────────────────────


export const createStudentInvitation = async (
  instructorId: string,
  instructorEmail: string,
  instructorName: string,
  studentEmail: string,
): Promise<StudentInvitation> => {
  const normalizedEmail = studentEmail.toLowerCase().trim();

  // Check if user already exists
  const { data: existingUsers } = await supabase
    .from('users')
    .select('id, account_type, status, invitation_type, invited_by_instructor_id')
    .eq('email_address', normalizedEmail)
    .limit(1);

  if (existingUsers?.length) {
    const existing = existingUsers[0];
    if (existing.account_type === 'Student') {
      // Check if already linked to this instructor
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

  // Fetch instructor music sub-style types
  const { data: instructorData } = await supabase
    .from('users')
    .select('music_sub_style_types')
    .eq('id', instructorId)
    .single();

  const instructorMusicSubStyleTypes = instructorData?.music_sub_style_types ?? [];

  const token = generateInvitationToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const { data: newUser, error: userErr } = await supabase
    .from('users')
    .insert({
     
      id: `00000000-0000-0000-0000-${Date.now().toString(16).padStart(12, '0')}`,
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


  const redirectTo = `${typeof window !== 'undefined' ? window.location.origin : ''}/signup?invite=${token}`;

  // Send magic link (Supabase equivalent of sendSignInLinkToEmail)
  const { error: otpErr } = await supabase.auth.signInWithOtp({
    email: normalizedEmail,
    options: {
      emailRedirectTo: redirectTo,
      shouldCreateUser: true,
    },
  });

  if (otpErr) {
    console.error('Error sending invitation OTP:', otpErr);
    throw otpErr;
  }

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
};

// ─── Get invitation by token ──────────────────────────────────

export const getInvitationByToken = async (token: string): Promise<StudentInvitation | null> => {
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
};

export const getInvitationByEmail = async (email: string): Promise<StudentInvitation | null> => {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('email_address', email.toLowerCase().trim())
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
};

export const acceptInvitation = async (token: string): Promise<void> => {
  const { error } = await supabase
    .from('users')
    .update({
      status: 'accepted',
      invitation_accepted_at: new Date().toISOString(),
    })
    .eq('invitation_token', token);

  if (error) throw error;
};

export const getInstructorInvitations = async (
  instructorId: string,
): Promise<StudentInvitation[]> => {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('invited_by_instructor_id', instructorId)
    .eq('invitation_type', 'student')
    .order('created_at', { ascending: false });

  if (error) throw error;

  return (data ?? []).map(mapUserRowToInvitation);
};

export const deleteInvitation = async (invitationId: string): Promise<void> => {
  const { error } = await supabase.from('users').delete().eq('id', invitationId);
  if (error) throw error;
};

// ─── Utility ──────────────────────────────────────────────────

export const getInvitationUrl = (token: string, baseUrl?: string): string => {
  const url = baseUrl ?? (typeof window !== 'undefined' ? window.location.origin : '');
  return `${url}/signup?invite=${token}`;
};


export const isEmailLinkSignIn = (): boolean => {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash;
  return hash.includes('access_token') || hash.includes('type=magiclink');
};

export const getStoredInvitationToken = (): string | null =>
  typeof window !== 'undefined' ? window.localStorage.getItem('invitationToken') : null;

export const clearStoredInvitationData = (): void => {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem('emailForSignIn');
  window.localStorage.removeItem('invitationToken');
};

// ─── Helpers ──────────────────────────────────────────────────

const mapUserRowToInvitation = (data: UserRow): StudentInvitation => ({
  id: data.id,
  instructorId: data.invited_by_instructor_id ?? '',
  instructorEmail: '',
  instructorName: '',
  studentEmail: data.email_address,
  token: data.invitation_token ?? '',
  status: data.status as 'pending' | 'accepted' | 'expired',
  createdAt: new Date(data.created_at),
  expiresAt: new Date(data.invitation_expires_at ?? data.created_at),
  acceptedAt: data.invitation_accepted_at ? new Date(data.invitation_accepted_at) : undefined,
  instructorMusicSubStyleTypes: [],
});
