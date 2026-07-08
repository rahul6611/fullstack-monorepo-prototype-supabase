import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { supabase } from './config/supabase';
import { localDb, getDb } from './sqliteDb';

const LAST_SYNC_KEY = 'last_sync_timestamp';
let isOnline = true;
let syncQueueRunning = false;
let realtimeSubscription: any = null;

if (Platform.OS !== 'web') {
  NetInfo.addEventListener(state => {
    const nextOnline = !!state.isConnected && !!state.isInternetReachable;
    if (nextOnline && !isOnline) {
      isOnline = true;
      console.log('🌐 Connectivity restored. Running offline sync queue and updates...');
      runSyncQueue().catch(console.error);
      AsyncStorage.getItem('current_user_id').then(userId => {
        if (userId) syncRemoteToLocal(userId).catch(console.error);
      });
    } else {
      isOnline = nextOnline;
    }
  });
}

export function getIsOnline(): boolean {
  return isOnline;
}

export function setIsOnline(val: boolean) {
  isOnline = val;
}

export async function queueOfflineOperation(
  table: string,
  operation: 'INSERT' | 'UPDATE' | 'DELETE',
  recordId: string,
  payload: any
): Promise<void> {
  const db = await getDb();
  if (!db) return;

  const serializedPayload = payload ? JSON.stringify(payload) : null;
  const createdAt = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO sync_queue (table_name, operation, record_id, payload, created_at) VALUES (?, ?, ?, ?, ?)`,
    [table, operation, recordId, serializedPayload, createdAt]
  );

  console.log(`📥 Queued offline operation: ${operation} on ${table} (ID: ${recordId})`);
  runSyncQueue().catch(console.error);
}

export async function runSyncQueue(): Promise<void> {
  if (Platform.OS === 'web') return;
  if (!isOnline) return;
  if (syncQueueRunning) return;

  const db = await getDb();
  if (!db) return;

  syncQueueRunning = true;
  console.log('🔄 Checking offline sync queue...');

  try {
    while (isOnline) {
      const pendingItem = await db.getFirstAsync(
        'SELECT * FROM sync_queue ORDER BY id ASC LIMIT 1'
      ) as { id: number; table_name: string; operation: string; record_id: string; payload: string } | null;

      if (!pendingItem) {
        break;
      }

      console.log(`⏳ Syncing queued item ${pendingItem.id}: ${pendingItem.operation} on ${pendingItem.table_name}`);
      const payloadObj = pendingItem.payload ? JSON.parse(pendingItem.payload) : null;

      let success = false;
      let isValidationError = false;

      try {
        if (pendingItem.operation === 'INSERT' || pendingItem.operation === 'UPDATE') {
          const updatedPayload = { ...payloadObj };

          if (updatedPayload.media_url && (
            updatedPayload.media_url.startsWith('file://') || 
            updatedPayload.media_url.startsWith('/') ||
            updatedPayload.media_url.startsWith('content://')
          )) {
            const mediaType = updatedPayload.media_type || (updatedPayload.media_url.includes('.mp4') ? 'video' : 'image');
            console.log(`☁️ Offline sync queue: Uploading local media file to Cloudinary: ${updatedPayload.media_url}`);
            
            const { uploadToCloudinary } = await import('./services/mediaService');
            const uploadResult = await uploadToCloudinary(
              updatedPayload.media_url,
              mediaType,
              (percent) => {
                console.log(`Syncing media file upload progress: ${percent}%`);
              }
            );
            
            console.log(`✅ Offline sync queue: Media upload complete. Cloudinary URL: ${uploadResult.secure_url}`);
            
            await localDb.update(pendingItem.table_name, { media_url: uploadResult.secure_url }, pendingItem.record_id);
            
            updatedPayload.media_url = uploadResult.secure_url;
          }

          const { error } = await supabase
            .from(pendingItem.table_name)
            .upsert(updatedPayload);
          if (error) throw error;
          success = true;
        } else if (pendingItem.operation === 'DELETE') {
          const { error } = await supabase
            .from(pendingItem.table_name)
            .delete()
            .eq('id', pendingItem.record_id);
          if (error) throw error;
          success = true;
        }
      } catch (err: any) {
        console.error(`❌ Sync error for queue item ${pendingItem.id}:`, err);
        if (err.status && err.status >= 400 && err.status < 500) {
          isValidationError = true;
        }
        if (!err.status || err.status >= 500) {
          isOnline = false;
        }
      }

      if (success || isValidationError) {
        await db.runAsync('DELETE FROM sync_queue WHERE id = ?', [pendingItem.id]);
        console.log(`✅ Cleared sync queue item ${pendingItem.id}`);
      } else {
        break;
      }
    }
  } finally {
    syncQueueRunning = false;
    console.log('🔄 Sync queue check finished.');
  }
}

const INCREMENTAL_COLUMNS: Record<string, string> = {
  users: 'updated_at',
  music_items: 'updated_at',
  music_item_uploads: 'updated_at',
  music_item_notations: 'updated_at',
  gat_bandish_entries: 'updated_at',
  gat_bandish_media: 'updated_at',
  exercise_collections: 'updated_at',
  modules: 'updated_at',
  class_assignments: 'updated_at',
  performances: 'updated_at',
  community_posts: 'updated_at',
  media_comments: 'updated_at',
  bols: 'updated_at',
  student_instructor_links: 'created_at',
  shared_items: 'created_at',
  student_module_assignments: 'created_at',
  assignment_submissions: 'created_at'
};

export async function syncRemoteToLocal(userId?: string): Promise<void> {
  if (Platform.OS === 'web') return;
  if (!isOnline) return;

  let effectiveUserId = userId;
  if (!effectiveUserId) {
    const { data: { session } } = await supabase.auth.getSession();
    effectiveUserId = session?.user?.id;
  }
  if (!effectiveUserId) {
    console.log('📥 No logged-in user found for remote-to-local sync. Skipping sync.');
    return;
  }
  const targetUserId = effectiveUserId;

  console.log(`📥 Starting remote-to-local database sync for user ${targetUserId}...`);
  await AsyncStorage.setItem('current_user_id', targetUserId);

  const lastSyncTime = await AsyncStorage.getItem(LAST_SYNC_KEY);
  const nextSyncTime = new Date().toISOString();

  const tables = [
    'users',
    'student_instructor_links',
    'shared_items',
    'music_items',
    'music_item_uploads',
    'music_item_notations',
    'gat_bandish_entries',
    'gat_bandish_media',
    'exercise_collections',
    'modules',
    'student_module_assignments',
    'class_assignments',
    'assignment_submissions',
    'performances',
    'community_posts',
    'media_comments',
    'bols'
  ];

  for (const table of tables) {
    try {
      let q = supabase.from(table).select('*');

      if (['student_instructor_links', 'shared_items'].includes(table)) {
        q = q.or(`student_id.eq.${targetUserId},instructor_id.eq.${targetUserId}`);
      } else if (table === 'student_module_assignments') {
        q = q.eq('student_id', targetUserId);
      } else if (['class_assignments', 'assignment_submissions'].includes(table)) {
        q = q.or(`student_id.eq.${targetUserId},instructor_id.eq.${targetUserId}`);
      }

      const timestampCol = INCREMENTAL_COLUMNS[table];
      if (lastSyncTime && timestampCol) {
        q = q.gt(timestampCol, lastSyncTime);
      }

      const { data, error } = await q;

      if (error) {
        console.error(`Failed to pull remote table ${table}:`, error.message);
        continue;
      }

      if (data && data.length > 0) {
        console.log(`📥 Pulled ${data.length} new/updated records for table ${table}`);
        for (const row of data) {
          await localDb.insert(table, row);
        }
      }
    } catch (err) {
      console.error(`Error syncing table ${table} from remote:`, err);
    }
  }

  await AsyncStorage.setItem(LAST_SYNC_KEY, nextSyncTime);
  console.log('✅ Remote-to-local database sync complete.');
}

const listeners: Record<string, Set<() => void>> = {};

export function subscribeToTable(table: string, callback: () => void): () => void {
  if (!listeners[table]) {
    listeners[table] = new Set();
  }
  listeners[table].add(callback);
  return () => {
    listeners[table]?.delete(callback);
  };
}

export function notifyTableSubscribers(table: string) {
  const tableListeners = listeners[table];
  if (tableListeners) {
    tableListeners.forEach(cb => {
      try { cb(); } catch (e) { console.error(`Error in table listener for ${table}:`, e); }
    });
  }
}

export function setupRealtimeSync() {
  if (Platform.OS === 'web') return () => {};
  if (realtimeSubscription) return () => {};

  console.log('📡 Setting up Supabase Realtime subscriptions for local SQLite sync...');

  const VALID_SQLITE_TABLES = new Set([
    'users',
    'student_instructor_links',
    'shared_items',
    'music_items',
    'music_item_uploads',
    'music_item_notations',
    'gat_bandish_entries',
    'gat_bandish_media',
    'exercise_collections',
    'modules',
    'student_module_assignments',
    'class_assignments',
    'assignment_submissions',
    'performances',
    'community_posts',
    'media_comments',
    'bols'
  ]);

  realtimeSubscription = supabase
    .channel('sqlite-sync-channel')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public' },
      async (payload) => {
        const table = payload.table;
        const eventType = payload.eventType;

        if (!VALID_SQLITE_TABLES.has(table)) {
          return;
        }

        try {
          if (eventType === 'DELETE') {
            if (payload.old && payload.old.id) {
              console.log(`🗑️ Realtime delete: table ${table}, ID ${payload.old.id}`);
              await localDb.delete(table, payload.old.id);
              notifyTableSubscribers(table);
            }
          } else if (eventType === 'INSERT' || eventType === 'UPDATE') {
            if (payload.new) {
              console.log(`📥 Realtime insert/update: table ${table}, ID ${payload.new.id}`);
              await localDb.insert(table, payload.new);
              notifyTableSubscribers(table);
            }
          }
        } catch (error) {
          console.error(`❌ Failed to apply realtime change to SQLite for ${table}:`, error);
        }
      }
    )
    .subscribe();

  return () => {
    cleanupRealtimeSync();
  };
}

export function cleanupRealtimeSync() {
  if (realtimeSubscription) {
    supabase.removeChannel(realtimeSubscription);
    realtimeSubscription = null;
    console.log('📡 Cleaned up Supabase Realtime subscriptions.');
  }
}
