import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../config/firebase';
import type { ArticleData, ArticleSection } from '../types/article';
import { getArticleHeroImage } from '../utils/articleMedia';

const COLLECTION_NAME = 'articles';

const sanitizeSections = (sections: ArticleSection[]): ArticleSection[] =>
  sections.map((section, index) => {
    const cleaned: Record<string, unknown> = {
      id: section.id || uuidv4(),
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
  input: Omit<ArticleData, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> => {
  if (!input.createdBy) {
    throw new Error('AUTH_REQUIRED');
  }

  const articleId = uuidv4();
  const articleRef = doc(db, COLLECTION_NAME, articleId);

  await setDoc(articleRef, {
    id: articleId,
    title: input.title.trim() || 'Untitled',
    headerOrder: input.headerOrder ?? ['title', 'header'],
    bannerImage: input.bannerImage || '',
    bannerVideo: input.bannerVideo ?? null,
    ...(input.bannerEmbedUrl ? { bannerEmbedUrl: input.bannerEmbedUrl } : {}),
    ...(input.bannerSocialType ? { bannerSocialType: input.bannerSocialType } : {}),
    sections: sanitizeSections(input.sections ?? []),
    creationMode: input.creationMode ?? 'content',
    pdfUrl: input.pdfUrl || '',
    ...(input.uploadFileType ? { uploadFileType: input.uploadFileType } : {}),
    heroImage:
      input.heroImage ||
      getArticleHeroImage({
        heroImage: '',
        bannerImage: input.bannerImage,
        bannerEmbedUrl: input.bannerEmbedUrl,
        bannerSocialType: input.bannerSocialType,
        sections: input.sections,
      }),
    createdBy: input.createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return articleId;
};

export const getAllArticles = async (createdBy?: string): Promise<ArticleData[]> => {
  if (!createdBy) return [];

  const colRef = collection(db, COLLECTION_NAME);
  const q = query(colRef, where('createdBy', '==', createdBy));
  const snapshot = await getDocs(q);
  const articles = snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ArticleData, 'id'>),
  })) as ArticleData[];

  return articles.sort((a, b) => a.title.localeCompare(b.title));
};

export const getArticle = async (articleId: string): Promise<ArticleData | null> => {
  const ref = doc(db, COLLECTION_NAME, articleId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<ArticleData, 'id'>) };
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
    | 'uploadFileType'
    | 'heroImage'
  >
> & {
  bannerEmbedUrl?: string | null;
  bannerSocialType?: ArticleData['bannerSocialType'] | null;
};

export const updateArticle = async (
  articleId: string,
  updates: ArticleUpdateInput,
): Promise<void> => {
  const ref = doc(db, COLLECTION_NAME, articleId);
  const updateData: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (updates.title !== undefined) updateData.title = updates.title;
  if (updates.headerOrder !== undefined) updateData.headerOrder = updates.headerOrder;
  if (updates.bannerImage !== undefined) updateData.bannerImage = updates.bannerImage;
  if (updates.bannerVideo !== undefined) updateData.bannerVideo = updates.bannerVideo;
  if (updates.bannerEmbedUrl !== undefined) {
    updateData.bannerEmbedUrl = updates.bannerEmbedUrl || null;
  }
  if (updates.bannerSocialType !== undefined) {
    updateData.bannerSocialType = updates.bannerSocialType || null;
  }
  if (updates.sections !== undefined) updateData.sections = sanitizeSections(updates.sections);
  if (updates.creationMode !== undefined) updateData.creationMode = updates.creationMode;
  if (updates.pdfUrl !== undefined) updateData.pdfUrl = updates.pdfUrl;
  if (updates.uploadFileType !== undefined) updateData.uploadFileType = updates.uploadFileType;
  if (updates.heroImage !== undefined) updateData.heroImage = updates.heroImage;

  await updateDoc(ref, updateData);
};

export const deleteArticle = async (articleId: string): Promise<void> => {
  const ref = doc(db, COLLECTION_NAME, articleId);
  await deleteDoc(ref);
};
