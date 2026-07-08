import { Platform } from 'react-native';
import { supabase } from '../config/supabase';
import { localDb } from '../sqliteDb';
import { queueOfflineOperation } from '../sqliteSync';

type LikeableTable =
  | 'performances'
  | 'community_posts'
  | 'music_item_uploads'
  | 'gat_bandish_media';

const COLLECTION_TABLE_MAP: Record<string, LikeableTable> = {
  performances: 'performances',
  communityPosts: 'community_posts',
  uploads: 'music_item_uploads',
  media: 'performances', 
};

const resolveTable = (collectionName: string): LikeableTable | null => {
  return (COLLECTION_TABLE_MAP[collectionName] as LikeableTable) ?? null;
};

// ─── Toggle Like ──────────────────────────────────────────────

export const toggleLike = async (
  collectionName: string,
  docId: string,
  userId: string,
  _parentPath?: string[]
): Promise<void> => {
  const table = resolveTable(collectionName);
  if (!table) {
    console.warn(`toggleLike: unknown collection "${collectionName}"`);
    return;
  }

  if (Platform.OS === 'web') {
    const { data: current, error: fetchError } = await (supabase
      .from(table)
      .select('likes') as any)
      .eq('id', docId)
      .single();

    if (fetchError) {
      console.error('Error fetching likes:', fetchError);
      throw fetchError;
    }

    const likes: Record<string, boolean> = { ...(current?.likes ?? {}) };
    if (likes[userId]) {
      delete likes[userId];
    } else {
      likes[userId] = true;
    }
    const likesCount = Object.keys(likes).length;

    const { error: updateError } = await (supabase
      .from(table)
      .update({ likes, likes_count: likesCount, updated_at: new Date().toISOString() }) as any)
      .eq('id', docId);

    if (updateError) {
      console.error('Error updating likes:', updateError);
      throw updateError;
    }
  } else {
    const row = await localDb.get(table, docId);
    if (!row) return;

    const likes = { ...(row.likes ?? {}) };
    if (likes[userId]) {
      delete likes[userId];
    } else {
      likes[userId] = true;
    }
    const likesCount = Object.keys(likes).length;

    const updates = { likes, likes_count: likesCount, updated_at: new Date().toISOString() };
    await localDb.update(table, updates, docId);
    await queueOfflineOperation(table, 'UPDATE', docId, { id: docId, ...updates });
  }
};

// ─── Comments Count ───────────────────────────────────────────

export const updateCommentsCount = async (
  collectionName: string,
  docId: string,
  _parentPath?: string[]
): Promise<void> => {
  const table = resolveTable(collectionName);
  if (!table) return;

  if (Platform.OS === 'web') {
    const { count, error: countError } = await supabase
      .from('media_comments')
      .select('*', { count: 'exact', head: true })
      .eq('media_id', docId);

    if (countError) {
      console.error('Error counting comments:', countError);
      return;
    }

    const actualCount = count ?? 0;
    await supabase
      .from(table)
      .update({ comments_count: actualCount, updated_at: new Date().toISOString() } as any)
      .eq('id', docId);
  } else {
    const comments = await localDb.list('media_comments', 'media_id = ?', [docId]);
    const actualCount = comments.length;
    await localDb.update(table, { comments_count: actualCount }, docId);
    await queueOfflineOperation(table, 'UPDATE', docId, { id: docId, comments_count: actualCount });
  }
};

export const syncCommentsCount = async (
  collectionName: string,
  docId: string,
  actualCount: number,
  _parentPath?: string[]
): Promise<void> => {
  const table = resolveTable(collectionName);
  if (!table) return;

  if (Platform.OS === 'web') {
    await supabase
      .from(table)
      .update({ comments_count: actualCount, updated_at: new Date().toISOString() } as any)
      .eq('id', docId);
  } else {
    await localDb.update(table, { comments_count: actualCount }, docId);
    await queueOfflineOperation(table, 'UPDATE', docId, { id: docId, comments_count: actualCount });
  }
};
