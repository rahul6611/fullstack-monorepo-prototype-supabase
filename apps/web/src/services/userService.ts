import { doc, getDoc, collection, getDocs, query, where, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { User, StudentUser, InstructorUser, UserPreferences } from '../types/user';


export const fetchUserData = async (userId: string): Promise<User | null> => {
  try {
    const userDoc = await getDoc(doc(db, 'users', userId));
    if (userDoc.exists()) {
      return {
        ...userDoc.data() as User,
        firebaseUid: userDoc.id
      };
    }
    return null;
  } catch (error) {
    console.error('Error fetching user data:', error);
    throw error;
  }
};


export const fetchAllUsers = async (): Promise<User[]> => {
  try {
    const querySnapshot = await getDocs(collection(db, 'users'));
    const usersData: User[] = [];
    querySnapshot.forEach((doc) => {
      usersData.push({
        ...doc.data() as User,
        firebaseUid: doc.id
      } as User);
    });
    return usersData;
  } catch (error) {
    console.error('Error fetching all users:', error);
    throw error;
  }
};


export const fetchAllStudents = async (): Promise<Array<StudentUser & { firebaseUid: string }>> => {
  try {
    const q = query(
      collection(db, 'users'),
      where('accountType', '==', 'Student')
    );
    
    const querySnapshot = await getDocs(q);
    const students: Array<StudentUser & { firebaseUid: string }> = [];
    querySnapshot.forEach((doc) => {
      students.push({
        ...doc.data() as StudentUser,
        firebaseUid: doc.id
      });
    });
    
    return students;
  } catch (error) {
    console.error('Error fetching all students:', error);
    throw error;
  }
};

export const fetchAllInstructors = async (): Promise<Array<InstructorUser & { firebaseUid: string }>> => {
  try {
    const q = query(
      collection(db, 'users'),
      where('accountType', 'in', ['Instructor', 'SuperAdmin'])
    );
    
    const querySnapshot = await getDocs(q);
    const instructors: Array<InstructorUser & { firebaseUid: string }> = [];
    querySnapshot.forEach((doc) => {
      instructors.push({
        ...doc.data() as InstructorUser,
        firebaseUid: doc.id
      });
    });
    
    return instructors;
  } catch (error) {
    console.error('Error fetching all instructors:', error);
    throw error;
  }
};

type HideableSystemItemType = 'raag' | 'song' | 'taal' | 'exerciseCollection';

export const hideSystemDefaultItemForUser = async (
  userId: string,
  itemType: HideableSystemItemType,
  itemId: string,
): Promise<void> => {
  const ref = doc(db, 'users', userId);
  await updateDoc(ref, {
    [`hiddenSystemDefaults.${itemType}`]: arrayUnion(itemId),
  });
};

export const unhideSystemDefaultItemForUser = async (
  userId: string,
  itemType: HideableSystemItemType,
  itemId: string,
): Promise<void> => {
  const ref = doc(db, 'users', userId);
  await updateDoc(ref, {
    [`hiddenSystemDefaults.${itemType}`]: arrayRemove(itemId),
  });
};

/**
 * Update user preferences
 * @param userId
 * @param preferences 
 */
export const updateUserPreferences = async (
  userId: string,
  preferences: Partial<UserPreferences>,
): Promise<void> => {
  const ref = doc(db, 'users', userId);
  
  const updateData: Record<string, any> = {};
  Object.entries(preferences).forEach(([key, value]) => {
    updateData[`preferences.${key}`] = value;
  });
  
  await updateDoc(ref, updateData);
};

/**
 * Get user preferences
 * @param userId
 * @returns 
 */
export const getUserPreferences = async (
  userId: string,
): Promise<UserPreferences | null> => {
  const userData = await fetchUserData(userId);
  return userData?.preferences || null;
};
