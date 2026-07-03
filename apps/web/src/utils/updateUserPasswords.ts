/**
 * Utility script to update existing users with passwords
 * 
 * This is a helper function to add passwords to existing user documents in Firestore.
 * Run this in the browser console or create a temporary admin page to execute it.
 * 
 * WARNING: This requires knowing the passwords. You should only use this if:
 * 1. You have access to the original passwords
 * 2. Or you're resetting passwords for users
 * 
 * Usage example:
 * import { updateInstructorPassword } from './utils/updateUserPasswords';
 * await updateInstructorPassword('instructor-uid-here', 'their-password');
 */

import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '../config/firebase';

/**
 * Update password for a specific user
 */
export const updateUserPassword = async (userId: string, password: string): Promise<void> => {
  try {
    const userRef = doc(db, 'users', userId);
    const userDoc = await getDoc(userRef);
    
    if (!userDoc.exists()) {
      throw new Error(`User with ID ${userId} not found`);
    }
    
    await updateDoc(userRef, {
      password: password
    });
    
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
    const { collection, query, where, getDocs } = await import('firebase/firestore');
    const usersQuery = query(
      collection(db, 'users'),
      where('emailAddress', '==', email.toLowerCase().trim()),
      where('accountType', '==', 'Instructor')
    );
    
    const querySnapshot = await getDocs(usersQuery);
    
    if (querySnapshot.empty) {
      throw new Error(`No instructor found with email: ${email}`);
    }
    
    const userDoc = querySnapshot.docs[0];
    await updateDoc(userDoc.ref, {
      password: password
    });
    
    console.log(`✅ Password updated for instructor: ${email}`);
  } catch (error) {
    console.error(`❌ Error updating password for instructor ${email}:`, error);
    throw error;
  }
};

