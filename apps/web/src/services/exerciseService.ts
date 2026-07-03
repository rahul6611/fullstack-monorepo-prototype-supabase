import { collection, doc, getDoc, getDocs, orderBy, query, setDoc } from 'firebase/firestore';
import { serverTimestamp } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../config/firebase';

export interface ExerciseDifficultyLevels {
  basic?: string[];
  intermediate?: string[];
  advanced?: string[];
}

export interface ExerciseData {
  id: string;
  title: string;
  description?: string;
  heroImage?: string;
  difficultyLevels: ExerciseDifficultyLevels;
  notationId?: string;
  isRaag?: boolean;
  createdBy?: string;
  isSystemDefault?: boolean;
  notes?: string[];
  bolNotes?: string[];
  pakhawajBolNotes?: string[];
  mridangamBolNotes?: string[];
  layakariNotes?: string[];
  strokeNotes?: string[];
  fingerNotes?: string[];
  mode?: 'different' | 'anchored';
  beatsPerCycle?: string;
  beatsBreakdown?: string;
  hasStroke?: boolean;
  hasBol?: boolean;
  hasPakhawajBol?: boolean;
  hasMridangamBol?: boolean;
  hasLayakari?: boolean;
  hasFinger?: boolean;
  generatedNotes?: string[];
  noteSections?: ('arohan' | 'avarohan')[];
  autoGenerate?: boolean;
}

export const createExercise = async (input: {
  title: string;
  description?: string;
  heroImage?: string;
  difficultyLevels?: ExerciseDifficultyLevels;
  notationId?: string;
  createdBy?: string;
  isSystemDefault?: boolean;
}): Promise<string> => {
  const exerciseId = uuidv4();
  const exerciseDocRef = doc(db, 'exercises', exerciseId);

  const data: ExerciseData = {
    id: exerciseId,
    title: input.title,
    description: input.description || '',
    heroImage: input.heroImage || '',
    difficultyLevels: input.difficultyLevels || {},
    isRaag: false,
    ...(input.createdBy ? { createdBy: input.createdBy } : {}),
    ...(input.isSystemDefault !== undefined ? { isSystemDefault: input.isSystemDefault } : {}),
    ...(input.notationId ? { notationId: input.notationId } : {}),
  };

  await setDoc(exerciseDocRef, {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return exerciseId;
};

export const getExerciseData = async (exerciseId: string): Promise<ExerciseData | null> => {
  const exerciseDocRef = doc(db, 'exercises', exerciseId);
  const snap = await getDoc(exerciseDocRef);
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<ExerciseData, 'id'>) };
};

export const getAllExercises = async (): Promise<ExerciseData[]> => {
  const exercisesCollectionRef = collection(db, 'exercises');
  const q = query(exercisesCollectionRef, orderBy('title', 'asc'));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ExerciseData, 'id'>),
  }));
};

