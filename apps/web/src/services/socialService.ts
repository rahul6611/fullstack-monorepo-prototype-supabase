import { supabase } from '../config/supabase';

type LikeableTable =
  | 'performances'
  | 'community_posts'
  | 'music_item_uploads'
  | 'gat_bandish_media';

const COLLECTION_TABLE_MAP: Record<string, LikeableTable> = {
  performances: 'performances',
  communityPosts: 'community_posts',
  uploads: 'music_item_uploads',
  media: 'music_item_uploads',
};


const resolveTable = (collectionName: string): LikeableTable | null => {
  return (COLLECTION_TABLE_MAP[collectionName] as LikeableTable) ?? null;
};


export const toggleLike = async (
  collectionName: string,
  docId: string,
  userId: string,
  _parentPath?: string[], // Retained for API compatibility; not needed in relational model
): Promise<void> => {
  const table = resolveTable(collectionName);
  if (!table) {
    console.warn(`toggleLike: unknown collection "${collectionName}"`);
    return;
  }

  // Fetch current likes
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

  const { error: updateError } = await (supabase
    .from(table)
    .update({ likes, updated_at: new Date().toISOString() }) as any)
    .eq('id', docId);

  if (updateError) {
    console.error('Error updating likes:', updateError);
    throw updateError;
  }
};


 */
export const updateCommentsCount = async (
  collectionName: string,
  docId: string,
  _parentPath?: string[],
): Promise<void> => {
  const { count, error: countError } = await supabase
    .from('media_comments')
    .select('*', { count: 'exact', head: true })
    .eq('media_id', docId);

  if (countError) {
    console.error('Error counting comments:', countError);
    return;
  }

  const actualCount = count ?? 0;
  await _updateCommentsCountOnTable(collectionName, docId, actualCount);
};



export const syncCommentsCount = async (
  collectionName: string,
  docId: string,
  actualCount: number,
  _parentPath?: string[],
): Promise<void> => {
  await _updateCommentsCountOnTable(collectionName, docId, actualCount);
};

const _updateCommentsCountOnTable = async (
  collectionName: string,
  docId: string,
  count: number,
): Promise<void> => {
  const table = resolveTable(collectionName);
  if (!table) {
    console.warn(`syncCommentsCount: unknown collection "${collectionName}"`);
    return;
  }

  const { error } = await (supabase
    .from(table)
    .update({ comments_count: count, updated_at: new Date().toISOString() }) as any)
    .eq('id', docId);

  if (error) {
    console.error('Error syncing comments count:', error);
  }
};
