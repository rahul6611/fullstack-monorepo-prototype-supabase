import { supabase } from '../config/supabase';
import type { ArticleData, ArticleSection } from '../types/article';
import { getArticleHeroImage } from '../utils/articleMedia';

const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const mapArticle = (row: any): ArticleData | null => {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    headerOrder: row.header_order || [],
    bannerImage: row.banner_image,
    bannerVideo: row.banner_video,
    bannerEmbedUrl: row.banner_embed_url,
    bannerSocialType: row.banner_social_type,
    sections: row.sections || [],
    creationMode: row.creation_mode,
    pdfUrl: row.pdf_url,
    heroImage: row.hero_image,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const sanitizeSections = (sections: ArticleSection[]): ArticleSection[] =>
  sections.map((section, index) => {
    const cleaned: Record<string, unknown> = {
      id: section.id || generateUUID(),
      type: section.type,
      order: section.order ?? index,
    };
    if (section.text !== undefined) cleaned.text = section.text;
    if (section.src) cleaned.src = section.src;
    if (section.mediaType) cleaned.mediaType = section.mediaType;
    if (section.socialType) cleaned.socialType = section.socialType;
    if (section.alt) cleaned.alt = section.alt;
    return cleaned as ArticleSection;
  });

export const createArticle = async (
  input: Omit<ArticleData, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> => {
  if (!input.createdBy) {
    throw new Error('AUTH_REQUIRED');
  }

  const articleId = generateUUID();
  const dbData = {
    id: articleId,
    title: input.title.trim() || 'Untitled',
    header_order: input.headerOrder ?? ['title', 'header'],
    banner_image: input.bannerImage || '',
    banner_video: input.bannerVideo ?? null,
    banner_embed_url: input.bannerEmbedUrl || null,
    banner_social_type: input.bannerSocialType || null,
    sections: sanitizeSections(input.sections ?? []),
    creation_mode: input.creationMode ?? 'content',
    pdf_url: input.pdfUrl || '',
    hero_image:
      input.heroImage ||
      getArticleHeroImage({
        heroImage: '',
        bannerImage: input.bannerImage,
        bannerEmbedUrl: input.bannerEmbedUrl,
        bannerSocialType: input.bannerSocialType,
        sections: input.sections,
      }),
    created_by: input.createdBy,
  };

  const { error } = await supabase.from('articles').insert(dbData);
  if (error) throw error;

  return articleId;
};

export const getAllArticles = async (createdBy?: string): Promise<ArticleData[]> => {
  if (!createdBy) return [];

  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .eq('created_by', createdBy);
  if (error) throw error;

  return (data ?? [])
    .map(mapArticle)
    .filter(Boolean)
    .sort((a: any, b: any) => a.title.localeCompare(b.title)) as ArticleData[];
};

export const getArticle = async (articleId: string): Promise<ArticleData | null> => {
  const { data, error } = await supabase.from('articles').select('*').eq('id', articleId).single();
  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }
  return mapArticle(data);
};

type ArticleUpdateInput = Partial<
  Pick<
    ArticleData,
    | 'title'
    | 'headerOrder'
    | 'bannerImage'
    | 'bannerVideo'
    | 'sections'
    | 'creationMode'
    | 'pdfUrl'
    | 'heroImage'
  >
> & {
  bannerEmbedUrl?: string | null;
  bannerSocialType?: ArticleData['bannerSocialType'] | null;
};

export const updateArticle = async (
  articleId: string,
  updates: ArticleUpdateInput
): Promise<void> => {
  const dbUpdates: any = { id: articleId, updated_at: new Date().toISOString() };

  if (updates.title !== undefined) dbUpdates.title = updates.title;
  if (updates.headerOrder !== undefined) dbUpdates.header_order = updates.headerOrder;
  if (updates.bannerImage !== undefined) dbUpdates.banner_image = updates.bannerImage;
  if (updates.bannerVideo !== undefined) dbUpdates.banner_video = updates.bannerVideo;
  if (updates.bannerEmbedUrl !== undefined) dbUpdates.banner_embed_url = updates.bannerEmbedUrl || null;
  if (updates.bannerSocialType !== undefined) dbUpdates.banner_social_type = updates.bannerSocialType || null;
  if (updates.sections !== undefined) dbUpdates.sections = sanitizeSections(updates.sections);
  if (updates.creationMode !== undefined) dbUpdates.creation_mode = updates.creationMode;
  if (updates.pdfUrl !== undefined) dbUpdates.pdf_url = updates.pdfUrl;
  if (updates.heroImage !== undefined) dbUpdates.hero_image = updates.heroImage;

  const { error } = await supabase.from('articles').update(dbUpdates).eq('id', articleId);
  if (error) throw error;
};

export const deleteArticle = async (articleId: string): Promise<void> => {
  const { error } = await supabase.from('articles').delete().eq('id', articleId);
  if (error) throw error;
};
