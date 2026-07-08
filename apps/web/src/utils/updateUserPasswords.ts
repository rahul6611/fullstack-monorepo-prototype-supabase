import { supabase } from '../config/supabase';

/**
 * Update password for a specific user
 */
export const updateUserPassword = async (userId: string, password: string): Promise<void> => {
  try {
    const { error } = await supabase.from('users').update({ password }).eq('id', userId);
    if (error) throw error;
    console.log(`✅ Password updated for user: ${userId}`);
  } catch (error) {
    console.error(`❌ Error updating password for user ${userId}:`, error);
    throw error;
  }
};

/**
 * Update password for an instructor by email
 */
export const updateInstructorPasswordByEmail = async (email: string, password: string): Promise<void> => {
  try {
    const { error } = await supabase
      .from('users')
      .update({ password })
      .eq('email_address', email.toLowerCase().trim())
      .eq('account_type', 'Instructor');
    if (error) throw error;
    console.log(`✅ Password updated for instructor: ${email}`);
  } catch (error) {
    console.error(`❌ Error updating password for instructor ${email}:`, error);
    throw error;
  }
};
