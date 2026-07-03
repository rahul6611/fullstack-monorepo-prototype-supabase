import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  where,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../config/firebase';
import type { ExerciseData, ExerciseDifficultyLevels } from './exerciseService';

export interface CollectionDifficultyLevel {
  id: string;
  name: string;
  patternType: 'metronome' | 'tabla' | 'none';
  bpmVariants: string[];
  laya: string[];
  raag: string;
  practiceAmountType: 'time' | 'repetitions' | 'none';
  practiceAmountValue?: string | string[];
}

export interface ExerciseCollectionData {
  id: string;
  title: string;
  description?: string;
  heroImage?: string;
  createdBy?: string;
  exerciseCount?: number;
  isSystemDefault?: boolean;
  exercises?: CollectionExerciseItem[];
  patternType?: 'music' | 'percussion';
  creationMode?: 'different' | 'anchored';
  beatsPerCycle?: string;
  beatsBreakdown?: string;
  hasStroke?: boolean;
  patternInput?: string[];
  levels?: CollectionDifficultyLevel[];
  additionalNotes?: string;
  images?: Array<{ url: string; fileName: string; type?: string; title?: string; notes?: string }>;
  order?: number;
  category?: 'exercises' | 'laya' | 'tihai';
  editAccessStudentIds?: string[];
  updatedAt?: any;
  createdAt?: any;
}

export type CollectionExerciseItem = ExerciseData & {
  media?: any[];
};

export interface ExerciseCollectionExerciseRef {
  exerciseId: string;
  order: number;
}

export const createExerciseCollectionWithExercises = async (input: {
  title: string;
  description?: string;
  heroImage?: string;
  createdBy?: string;
  isSystemDefault?: boolean;
  exercises: Array<{
    title: string;
    description?: string;
    heroImage?: string;
    notationId?: string;
    difficultyLevels?: ExerciseDifficultyLevels;
  }>;
}): Promise<string> => {
  const collectionId = uuidv4();
  const collectionRef = doc(db, 'exerciseCollections', collectionId);

  const embeddedExercises: ExerciseData[] = input.exercises.map((ex, idx) => ({
    id: uuidv4(),
    title: ex.title,
    description: ex.description || '',
    heroImage: ex.heroImage || '',
    difficultyLevels: ex.difficultyLevels || {},
    ...(ex.notationId ? { notationId: ex.notationId } : {}),
    isRaag: false,
    ...(input.createdBy ? { createdBy: input.createdBy } : {}),
    ...(input.isSystemDefault !== undefined ? { isSystemDefault: input.isSystemDefault } : {}),
  }));

  const collectionData: ExerciseCollectionData = {
    id: collectionId,
    title: input.title,
    description: input.description || '',
    heroImage: input.heroImage || '',
    exerciseCount: embeddedExercises.length,
    exercises: embeddedExercises,
    ...(input.createdBy ? { createdBy: input.createdBy } : {}),
    ...(input.isSystemDefault !== undefined ? { isSystemDefault: input.isSystemDefault } : {}),
  };

  await setDoc(collectionRef, {
    ...collectionData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return collectionId;
};

export interface CreateExerciseCollectionInput {
  collectionName: string;
  patternType: 'music' | 'percussion';
  creationMode: 'different' | 'anchored';
  beatsPerCycle?: string;
  beatsBreakdown?: string;
  hasStroke?: boolean;
  patternInput?: string[];
  levels?: CollectionDifficultyLevel[];
  additionalNotes?: string;
  createdBy?: string;
  images?: Array<{ url: string; fileName: string }>;
  heroImage?: string;
  category?: 'exercises' | 'laya' | 'tihai';
}


export const createExerciseCollection = async (
  input: CreateExerciseCollectionInput,
): Promise<string> => {
  const collectionId = uuidv4();
  const collectionRef = doc(db, 'exerciseCollections', collectionId);

  const title = input.collectionName?.trim() || 'Untitled collection';
  const description = input.additionalNotes?.trim() || '';

  const collectionData: ExerciseCollectionData = {
    id: collectionId,
    title,
    description,
    additionalNotes: input.additionalNotes ?? '',
    exerciseCount: 0,
    exercises: [],
    patternType: input.patternType,
    creationMode: input.creationMode,
    beatsPerCycle: input.beatsPerCycle,
    beatsBreakdown: input.beatsBreakdown,
    hasStroke: input.hasStroke,
    patternInput: input.patternInput,
    levels: input.levels ?? [],
    images: input.images ?? [],
    heroImage: input.heroImage || '',
    category: input.category || 'exercises',
    ...(input.createdBy ? { createdBy: input.createdBy } : {}),
  };

  await setDoc(collectionRef, {
    ...collectionData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return collectionId;
};

export const getAllExerciseCollections = async (): Promise<ExerciseCollectionData[]> => {
  const collectionsRef = collection(db, 'exerciseCollections');
  const snapshot = await getDocs(collectionsRef);
  const collections = snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ExerciseCollectionData, 'id'>),
  }));

  return collections.sort((a, b) => {
    if (a.order !== undefined && b.order !== undefined) {
      return a.order - b.order;
    }
    if (a.order !== undefined) return -1;
    if (b.order !== undefined) return 1;
    return (a.title || '').localeCompare(b.title || '');
  });
};

export const getInstructorExerciseCollections = async (instructorId: string): Promise<ExerciseCollectionData[]> => {
  const collectionsRef = collection(db, 'exerciseCollections');
  const q = query(collectionsRef, where('createdBy', '==', instructorId));
  const snapshot = await getDocs(q);
  const collections = snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ExerciseCollectionData, 'id'>)
  }));

  return collections.sort((a, b) => {
    if (a.order !== undefined && b.order !== undefined) return a.order - b.order;
    return (a.title || '').localeCompare(b.title || '');
  });
};

export const getExerciseCollection = async (collectionId: string): Promise<ExerciseCollectionData | null> => {
  const ref = doc(db, 'exerciseCollections', collectionId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<ExerciseCollectionData, 'id'>) };
};

export const getExercisesForCollection = async (
  collectionId: string,
): Promise<Array<{ exercise: ExerciseData; order: number }>> => {
  const col = await getExerciseCollection(collectionId);
  if (col?.exercises && Array.isArray(col.exercises) && col.exercises.length) {
    return col.exercises.map((exercise, idx) => ({ exercise, order: idx + 1 }));
  }

  const refsCol = collection(db, 'exerciseCollections', collectionId, 'exercises');
  const q = query(refsCol, orderBy('order', 'asc'));
  const refsSnap = await getDocs(q);

  const refs: ExerciseCollectionExerciseRef[] = refsSnap.docs.map((d) => d.data() as ExerciseCollectionExerciseRef);


  if (!refs.length) return [];

  return refs.map((r) => ({
    exercise: {
      id: r.exerciseId,
      title: r.exerciseId,
      description: '',
      heroImage: '',
      difficultyLevels: {},
      isRaag: false,
    },
    order: r.order,
  }));
};

export interface UpdateExerciseCollectionInput {
  title?: string;
  heroImage?: string;
  description?: string;
  additionalNotes?: string;
  patternType?: 'music' | 'percussion';
  creationMode?: 'different' | 'anchored';
  beatsPerCycle?: string;
  beatsBreakdown?: string;
  hasStroke?: boolean;
  patternInput?: string[];
  levels?: CollectionDifficultyLevel[];
  images?: Array<{ url: string; fileName: string }>;
  category?: 'exercises' | 'laya' | 'tihai';
}

export const updateExerciseCollectionInfo = async (
  collectionId: string,
  updates: UpdateExerciseCollectionInput,
): Promise<void> => {
  const ref = doc(db, 'exerciseCollections', collectionId);

  const updateData: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.title !== undefined) updateData.title = updates.title;
  if (updates.heroImage !== undefined) updateData.heroImage = updates.heroImage;
  if (updates.description !== undefined) updateData.description = updates.description;
  if (updates.additionalNotes !== undefined) updateData.additionalNotes = updates.additionalNotes;
  if (updates.patternType !== undefined) updateData.patternType = updates.patternType;
  if (updates.creationMode !== undefined) updateData.creationMode = updates.creationMode;
  if (updates.beatsPerCycle !== undefined) updateData.beatsPerCycle = updates.beatsPerCycle;
  if (updates.beatsBreakdown !== undefined) updateData.beatsBreakdown = updates.beatsBreakdown;
  if (updates.hasStroke !== undefined) updateData.hasStroke = updates.hasStroke;
  if (updates.patternInput !== undefined) updateData.patternInput = updates.patternInput;
  if (updates.levels !== undefined) updateData.levels = updates.levels;
  if (updates.images !== undefined) updateData.images = updates.images;
  if (updates.category !== undefined) updateData.category = updates.category;


  await updateDoc(ref, updateData);
};

export const updateExerciseCollectionExercises = async (
  collectionId: string,
  exercises: CollectionExerciseItem[],
): Promise<void> => {
  const ref = doc(db, 'exerciseCollections', collectionId);
  await updateDoc(ref, {
    exercises,
    exerciseCount: exercises.length,
    updatedAt: serverTimestamp(),
  });
};

export const duplicateExerciseCollection = async (
  sourceCollectionId: string,
  newOwnerUserId: string,
): Promise<string> => {
  const source = await getExerciseCollection(sourceCollectionId);
  if (!source) {
    throw new Error('Source exercise collection does not exist');
  }

  const newCollectionId = uuidv4();
  const ref = doc(db, 'exerciseCollections', newCollectionId);

  const sourceExercises = Array.isArray(source.exercises) ? source.exercises : [];
  const duplicatedExercises: CollectionExerciseItem[] = sourceExercises.map((ex) => ({
    ...ex,
    id: uuidv4(),
    createdBy: newOwnerUserId,
    isSystemDefault: false,
  }));

  const {
    id: _id,
    createdBy: _createdBy,
    isSystemDefault: _isSystemDefault,
    ...rest
  } = source;

  const next: ExerciseCollectionData = {
    ...rest,
    id: newCollectionId,
    title: source.title ? `${source.title} (Copy)` : 'Collection (Copy)',
    createdBy: newOwnerUserId,
    isSystemDefault: false,
    exerciseCount: duplicatedExercises.length,
    exercises: duplicatedExercises,
  };

  await setDoc(ref, {
    ...next,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return newCollectionId;
};

export const deleteExerciseCollection = async (collectionId: string): Promise<void> => {
  const ref = doc(db, 'exerciseCollections', collectionId);
  await deleteDoc(ref);
};

