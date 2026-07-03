import type { SocialVideoType } from '../utils/socialEmbed';

export type ArticleHeaderBlock = 'title' | 'header';

export type ArticleMediaType = 'image' | 'video' | 'embed';

export type ArticleSectionType =
  | 'subtitle'
  | 'paragraph'
  | 'content-media'
  | 'pdf'
  | 'image'
  | 'image-grid'
  | 'notation-table'
  | 'audio'
  | 'video'
  | 'list';

export interface ArticleSection {
  id?: string;
  type: ArticleSectionType | string;
  text?: string;
  src?: string;
  mediaType?: ArticleMediaType | 'pdf';
  socialType?: SocialVideoType;
  alt?: string;
  order?: number;
  images?: { src: string; alt?: string; caption?: string }[];
  items?: string[];
  duration?: string;
  data?: {
    sections: { bol: string[]; lyric: string[]; notation: string[] }[];
  };
  [key: string]: unknown;
}

export interface ArticleData {
  id?: string;
  title: string;
  headerOrder?: ArticleHeaderBlock[];
  bannerImage?: string;
  bannerVideo?: string | null;
  bannerEmbedUrl?: string;
  bannerSocialType?: SocialVideoType;
  hasPlayButton?: boolean;
  description?: string;
  sections?: ArticleSection[];
  creationMode?: 'content' | 'pdf';
  pdfUrl?: string;
  uploadFileType?: 'image' | 'pdf';
  heroImage?: string;
  createdBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
