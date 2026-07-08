import { supabase } from '../config/supabase';
import type { CommunityPostRow, CommunityPostType, CommunityMediaType } from '../types/database';

export type { CommunityPostRow as CommunityPost, CommunityPostType, CommunityMediaType };

interface CreateCommunityPostInput {
  authorId: string;
  authorName: string;
  authorRole: 'Instructor' | 'Student' | 'Other';
  postType: CommunityPostType;
  title: string;
  text: string;
  mediaType?: CommunityMediaType | null;
  mediaUrl?: string | null;
  youtubeId?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  uploadType?: string | null;
}

export const createCommunityPost = async (input: CreateCommunityPostInput): Promise<string> => {
  const { data, error } = await supabase
    .from('community_posts')
    .insert({
      author_id: input.authorId,
      author_name: input.authorName,
      author_role: input.authorRole,
      post_type: input.postType,
      title: input.title,
      text_content: input.text,
      media_type: input.mediaType ?? null,
      media_url: input.mediaUrl ?? null,
      youtube_id: input.youtubeId ?? null,
      file_name: input.fileName ?? null,
      file_size: input.fileSize ?? null,
      upload_type: input.uploadType ?? null,
    })
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
};

export const getCommunityPosts = async (): Promise<CommunityPostRow[]> => {
  const { data, error } = await supabase
    .from('community_posts')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
};

export const deleteCommunityPost = async (postId: string): Promise<void> => {
  const { error } = await supabase.from('community_posts').delete().eq('id', postId);
  if (error) throw error;
};
