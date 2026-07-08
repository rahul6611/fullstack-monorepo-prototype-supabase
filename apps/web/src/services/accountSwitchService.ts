import { supabase } from '../config/supabase';
import { fetchUserData } from './userService';

export const getCustomTokenForUser = async (userId: string): Promise<string | null> => {
  try {
    const { data, error } = await supabase.functions.invoke('get-custom-token', {
      body: { userId }
    });
    if (error) throw error;
    return data?.token || null;
  } catch (error) {
    console.error('Error invoking Edge Function get-custom-token:', error);
    return null;
  }
};

export const getUserPassword = async (userId: string): Promise<string | null> => {
  try {
    const userData = await fetchUserData(userId);
    const password = (userData as any)?.password;
    return password || null;
  } catch (error) {
    console.error('Error fetching user password:', error);
    return null;
  }
};
