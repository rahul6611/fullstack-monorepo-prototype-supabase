import { supabase } from '../config/supabase';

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
 * Save content management data to Supabase
 */
export const saveContentManagementData = async (
  data: Omit<ContentManagementData, 'timestamp' | 'userId' | 'userEmail'>,
  userId?: string,
  userEmail?: string
): Promise<string> => {
  try {
    const dbData = {
      music_styles: data.musicStyles,
      category_types: data.categoryTypes,
      content_type: data.contentType,
      user_id: userId || null,
      user_email: userEmail || null,
    };

    const { data: insertedData, error } = await supabase
      .from('content_management')
      .insert(dbData)
      .select('id')
      .single();
    if (error) throw error;
    console.log('✅ Content management data saved to Supabase:', insertedData.id);
    return insertedData.id;
  } catch (error: any) {
    console.error('❌ Failed to save content management data:', error);
    throw new Error(`Failed to save: ${error.message || 'Unknown error'}`);
  }
};

/**
 * Log content management actions in Supabase
 */
export const logContentManagementAction = async (
  action: string,
  data: Omit<ContentManagementData, 'timestamp' | 'userId' | 'userEmail'>,
  userId?: string,
  userEmail?: string,
  metadata?: Record<string, any>
): Promise<string> => {
  try {
    const logData = {
      action,
      data: {
        musicStyles: data.musicStyles,
        categoryTypes: data.categoryTypes,
        contentType: data.contentType,
        userId: userId || null,
        userEmail: userEmail || null,
      },
      user_id: userId || null,
      user_email: userEmail || null,
      metadata: metadata || {},
    };

    const { data: insertedLog, error } = await supabase
      .from('content_management_logs')
      .insert(logData)
      .select('id')
      .single();
    if (error) throw error;
    console.log('✅ Content management action logged in Supabase:', insertedLog.id);
    return insertedLog.id;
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
