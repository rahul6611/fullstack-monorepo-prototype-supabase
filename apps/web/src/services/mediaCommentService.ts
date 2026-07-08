import { supabase } from '../config/supabase';
import { updateCommentsCount } from './socialService';

export interface MediaComment {
  id: string;
  mediaId: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: any;
}

const mapComment = (row: any): MediaComment => ({
  id: row.id,
  mediaId: row.media_id,
  authorId: row.author_id,
  authorName: row.author_name,
  text: row.text_content,
  createdAt: row.created_at,
});

export const addMediaComment = async (
  mediaId: string,
  authorId: string,
  authorName: string,
  text: string,
  targetCollection?: string,
  parentPath?: string[]
): Promise<string> => {
  try {
    const dbData = {
      media_id: mediaId,
      author_id: authorId,
      author_name: authorName,
      text_content: text,
    };

    const { data, error } = await supabase.from('media_comments').insert(dbData).select('id').single();
    if (error) throw error;

    if (targetCollection) {
      await updateCommentsCount(targetCollection, mediaId, parentPath);
    }

    return data.id;
  } catch (error) {
    console.error('Error adding media comment:', error);
    throw error;
  }
};

export const subscribeToMediaComments = (
  mediaId: string,
  onUpdate: (comments: MediaComment[]) => void
) => {
  const channel = supabase
    .channel(`comments-${mediaId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'media_comments', filter: `media_id=eq.${mediaId}` },
      async () => {
        const { data } = await supabase
          .from('media_comments')
          .select('*')
          .eq('media_id', mediaId)
          .order('created_at', { ascending: true });
        onUpdate((data ?? []).map(mapComment));
      }
    )
    .subscribe();

  // Initial load
  supabase
    .from('media_comments')
    .select('*')
    .eq('media_id', mediaId)
    .order('created_at', { ascending: true })
    .then(({ data }) => {
      if (data) {
        onUpdate(data.map(mapComment));
      }
    });

  return () => {
    supabase.removeChannel(channel);
  };
};
