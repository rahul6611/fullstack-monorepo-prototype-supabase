import type { ArticleData } from '../types/article';
import { getSocialVideoThumbnail, type SocialVideoType } from './socialEmbed';

export type ArticleCardMedia =
  | { kind: 'image'; src: string }
  | { kind: 'embed'; url: string; socialType: SocialVideoType };

export const getArticleHeroImage = (article: Pick<
  ArticleData,
  'heroImage' | 'bannerImage' | 'bannerEmbedUrl' | 'bannerSocialType' | 'sections'
>): string => {
  const bannerThumb = getSocialVideoThumbnail(article.bannerEmbedUrl, article.bannerSocialType);
  if (article.bannerImage) return article.bannerImage;
  if (bannerThumb) return bannerThumb;
  if (article.heroImage) return article.heroImage;

  const sorted = [...(article.sections ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  for (const section of sorted) {
    if (section.mediaType === 'image' && section.src) return section.src;
    const sectionThumb = getSocialVideoThumbnail(
      section.src,
      section.socialType,
    );
    if (sectionThumb) return sectionThumb;
  }

  return '';
};

export const getArticleCardMedia = (article: ArticleData): ArticleCardMedia | null => {
  const hero = getArticleHeroImage(article);
  if (hero) return { kind: 'image', src: hero };

  if (article.bannerEmbedUrl && article.bannerSocialType) {
    return {
      kind: 'embed',
      url: article.bannerEmbedUrl,
      socialType: article.bannerSocialType,
    };
  }

  const sorted = [...(article.sections ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  for (const section of sorted) {
    if (section.mediaType === 'embed' && section.src && section.socialType) {
      return {
        kind: 'embed',
        url: section.src,
        socialType: section.socialType,
      };
    }
  }

  return null;
};

export const isPortraitSocialType = (type: SocialVideoType): boolean =>
  type === 'instagram' || type === 'tiktok';
