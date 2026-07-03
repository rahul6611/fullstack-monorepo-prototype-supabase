import { httpsCallable, getFunctions } from 'firebase/functions';
import { app } from '../config/firebase';
import { fetchUserData } from './userService';

/**
 * Get a custom token for account switching using Cloud Function
 * This requires a Cloud Function to be set up with Admin SDK
 */
export const getCustomTokenForUser = async (userId: string): Promise<string | null> => {
  try {
    const functions = getFunctions(app);
    const getCustomToken = httpsCallable(functions, 'getCustomTokenForUser');
    const result = await getCustomToken({ userId });
    return (result.data as any)?.token || null;
  } catch (error: any) {
    console.error('Error getting custom token from Cloud Function:', error);
    // Cloud Function might not be set up, return null to use fallback
    // Check if it's a function not found error
    if (error?.code === 'functions/not-found' || error?.code === 'functions/unavailable') {
      console.log('Cloud Function not available, will try password method');
    }
    return null;
  }
};

/**
 * Attempt to get password from user document in Firestore
 * This is a fallback method if Cloud Functions are not available
 */
export const getUserPassword = async (userId: string): Promise<string | null> => {
  try {
    const userData = await fetchUserData(userId);
    const password = (userData as any)?.password;
    console.log('User data retrieved for', userId, 'Password exists:', !!password);
    return password || null;
  } catch (error) {
    console.error('Error fetching user password:', error);
    return null;
  }
};

