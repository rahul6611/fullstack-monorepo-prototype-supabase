import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../config/firebase';

export interface ContentManagementData {
  musicStyles: string[];
  categoryTypes: Record<string, string[]>; // key: "styleId-categoryTypeId", value: subCategoryIds[]
  contentType: string;
  timestamp: any;
  userId?: string;
  userEmail?: string;
}

export interface ContentManagementLog {
  action: string;
  data: ContentManagementData;
  timestamp: any;
  userId?: string;
  userEmail?: string;
  metadata?: Record<string, any>;
}

/**
 * Save content management data to Firebase
 */
export const saveContentManagementData = async (
  data: Omit<ContentManagementData, 'timestamp' | 'userId' | 'userEmail'>,
  userId?: string,
  userEmail?: string
): Promise<string> => {
  try {
    const contentData: ContentManagementData = {
      ...data,
      timestamp: serverTimestamp(),
      userId,
      userEmail,
    };

    const docRef = await addDoc(collection(db, 'contentManagement'), contentData);
    console.log('✅ Content management data saved:', docRef.id);
    return docRef.id;
  } catch (error: any) {
    console.error('❌ Failed to save content management data:', error);
    throw new Error(`Failed to save: ${error.message || 'Unknown error'}`);
  }
};

/**
 * Log content management actions
 */
export const logContentManagementAction = async (
  action: string,
  data: Omit<ContentManagementData, 'timestamp' | 'userId' | 'userEmail'>,
  userId?: string,
  userEmail?: string,
  metadata?: Record<string, any>
): Promise<string> => {
  try {
    const logEntry: ContentManagementLog = {
      action,
      data: {
        ...data,
        timestamp: serverTimestamp(),
        userId,
        userEmail,
      },
      timestamp: serverTimestamp(),
      userId,
      userEmail,
      metadata,
    };

    const docRef = await addDoc(collection(db, 'contentManagementLogs'), logEntry);
    console.log('✅ Content management action logged:', docRef.id);
    return docRef.id;
  } catch (error: any) {
    console.error('❌ Failed to log content management action:', error);
    throw new Error(`Failed to log: ${error.message || 'Unknown error'}`);
  }
};

/**
 * Save content management data with logging
 */
export const saveContentWithLogging = async (
  data: Omit<ContentManagementData, 'timestamp' | 'userId' | 'userEmail'>,
  userId?: string,
  userEmail?: string
): Promise<{ dataId: string; logId: string }> => {
  try {
    const dataId = await saveContentManagementData(data, userId, userEmail);
    
    const logId = await logContentManagementAction(
      'content_created',
      data,
      userId,
      userEmail,
      { dataId }
    );

    return { dataId, logId };
  } catch (error: any) {
    console.error('❌ Failed to save content with logging:', error);
    throw error;
  }
};
