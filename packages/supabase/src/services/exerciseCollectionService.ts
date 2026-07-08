import { Platform } from 'react-native';
import { supabase } from '../config/supabase';
import { localDb } from '../sqliteDb';
import { queueOfflineOperation, subscribeToTable } from '../sqliteSync';

const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export interface CollectionExerciseItem {
  id: string;
  title: string;
  description?: string;
  notes?: any;
  media?: any[];
  beatsPerCycle?: string;
  beatsBreakdown?: string;
  autoGenerate?: boolean;
}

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
  exercises?: any[];
  patternType?: 'music' | 'percussion';
  creationMode?: 'different' | 'anchored';
  beatsPerCycle?: string;
  beatsBreakdown?: string;
  hasStroke?: boolean;
  patternInput?: string[];
  levels?: CollectionDifficultyLevel[];
  additionalNotes?: string;
  images?: Array<{ url: string; fileName: string; type?: string; title?: string; notes?: string }>;
  sortOrder?: number;
  category?: 'exercises' | 'laya' | 'tihai';
  editAccessStudentIds?: string[];
}

const mapCollection = (row: any): ExerciseCollectionData | null => {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    heroImage: row.hero_image,
    createdBy: row.created_by,
    exerciseCount: row.exercise_count,
    isSystemDefault: row.is_system_default,
    exercises: row.exercises || [],
    patternType: row.pattern_type,
    creationMode: row.creation_mode,
    beatsPerCycle: row.beats_per_cycle,
    beatsBreakdown: row.beats_breakdown,
    hasStroke: row.has_stroke,
    patternInput: row.pattern_input || [],
    levels: row.levels || [],
    additionalNotes: row.additional_notes,
    images: row.images || [],
    sortOrder: row.sort_order,
    category: row.category,
    editAccessStudentIds: row.edit_access_student_ids || [],
  };
};

export const createExerciseCollection = async (input: any): Promise<string> => {
  const collectionId = input.id || generateUUID();
  const dbData = {
    id: collectionId,
    title: input.title || input.collectionName || 'Untitled collection',
    description: input.description || input.additionalNotes || '',
    additional_notes: input.additionalNotes || '',
    pattern_type: input.patternType || null,
    creation_mode: input.creationMode || null,
    beats_per_cycle: input.beatsPerCycle || null,
    beats_breakdown: input.beatsBreakdown || null,
    has_stroke: input.hasStroke || false,
    pattern_input: input.patternInput || [],
    category: input.category || 'exercises',
    exercises: input.exercises || [],
    exercise_count: input.exercises?.length || 0,
    levels: input.levels || [],
    images: input.images || [],
    hero_image: input.heroImage || '',
    is_system_default: input.isSystemDefault || false,
    created_by: input.createdBy || null,
    edit_access_student_ids: input.editAccessStudentIds || [],
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('exercise_collections').insert(dbData);
    if (error) throw error;
  } else {
    await localDb.insert('exercise_collections', dbData);
    await queueOfflineOperation('exercise_collections', 'INSERT', collectionId, dbData);
  }
  return collectionId;
};

export const getAllExerciseCollections = async (userId?: string): Promise<ExerciseCollectionData[]> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('exercise_collections')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(mapCollection).filter(Boolean) as ExerciseCollectionData[];
  } else {
    const rows = await localDb.list('exercise_collections', undefined, [], 'sort_order ASC');
    return rows.map(mapCollection).filter(Boolean) as ExerciseCollectionData[];
  }
};

export const getInstructorExerciseCollections = async (instructorId: string): Promise<ExerciseCollectionData[]> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('exercise_collections')
      .select('*')
      .eq('created_by', instructorId)
      .order('sort_order', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(mapCollection).filter(Boolean) as ExerciseCollectionData[];
  } else {
    const rows = await localDb.list('exercise_collections', 'created_by = ?', [instructorId], 'sort_order ASC');
    return rows.map(mapCollection).filter(Boolean) as ExerciseCollectionData[];
  }
};

export const getExerciseCollection = async (collectionId: string): Promise<ExerciseCollectionData | null> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase.from('exercise_collections').select('*').eq('id', collectionId).single();
    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }
    return mapCollection(data);
  } else {
    const row = await localDb.get('exercise_collections', collectionId);
    return mapCollection(row);
  }
};

export const updateExerciseCollectionInfo = async (
  collectionId: string,
  updates: any
): Promise<void> => {
  const dbUpdates: any = { id: collectionId, updated_at: new Date().toISOString() };
  if (updates.title !== undefined) dbUpdates.title = updates.title;
  if (updates.heroImage !== undefined) dbUpdates.hero_image = updates.heroImage;
  if (updates.description !== undefined) dbUpdates.description = updates.description;
  if (updates.additionalNotes !== undefined) {
    dbUpdates.additional_notes = updates.additionalNotes;
    dbUpdates.description = updates.additionalNotes; // fallback
  }
  if (updates.patternType !== undefined) dbUpdates.pattern_type = updates.patternType;
  if (updates.creationMode !== undefined) dbUpdates.creation_mode = updates.creationMode;
  if (updates.beatsPerCycle !== undefined) dbUpdates.beats_per_cycle = updates.beatsPerCycle;
  if (updates.beatsBreakdown !== undefined) dbUpdates.beats_breakdown = updates.beatsBreakdown;
  if (updates.hasStroke !== undefined) dbUpdates.has_stroke = updates.hasStroke;
  if (updates.patternInput !== undefined) dbUpdates.pattern_input = updates.patternInput;
  if (updates.levels !== undefined) dbUpdates.levels = updates.levels;
  if (updates.images !== undefined) dbUpdates.images = updates.images;
  if (updates.category !== undefined) dbUpdates.category = updates.category;

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('exercise_collections').update(dbUpdates).eq('id', collectionId);
    if (error) throw error;
  } else {
    await localDb.update('exercise_collections', dbUpdates, collectionId);
    await queueOfflineOperation('exercise_collections', 'UPDATE', collectionId, dbUpdates);
  }
};

export const updateExerciseCollectionExercises = async (
  collectionId: string,
  exercises: any[]
): Promise<void> => {
  const dbUpdates = {
    id: collectionId,
    exercises,
    exercise_count: exercises.length,
    updated_at: new Date().toISOString(),
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('exercise_collections').update(dbUpdates).eq('id', collectionId);
    if (error) throw error;
  } else {
    await localDb.update('exercise_collections', dbUpdates, collectionId);
    await queueOfflineOperation('exercise_collections', 'UPDATE', collectionId, dbUpdates);
  }
};

export const duplicateExerciseCollection = async (
  sourceCollectionId: string,
  newOwnerUserId: string
): Promise<string> => {
  const source = await getExerciseCollection(sourceCollectionId);
  if (!source) throw new Error('Source exercise collection does not exist');

  const newCollectionId = generateUUID();
  const sourceExercises = Array.isArray(source.exercises) ? source.exercises : [];
  const duplicatedExercises = sourceExercises.map((ex) => ({
    ...ex,
    id: generateUUID(),
    createdBy: newOwnerUserId,
    isSystemDefault: false,
  }));

  const nextInput = {
    ...source,
    id: newCollectionId,
    title: source.title ? `${source.title} (Copy)` : 'Collection (Copy)',
    createdBy: newOwnerUserId,
    isSystemDefault: false,
    exercises: duplicatedExercises,
  };

  await createExerciseCollection(nextInput);
  return newCollectionId;
};

export const deleteExerciseCollection = async (collectionId: string): Promise<void> => {
  if (Platform.OS === 'web') {
    const { error } = await supabase.from('exercise_collections').delete().eq('id', collectionId);
    if (error) throw error;
  } else {
    await localDb.delete('exercise_collections', collectionId);
    await queueOfflineOperation('exercise_collections', 'DELETE', collectionId, null);
  }
};

export const getExercisesForCollection = async (
  collectionId: string
): Promise<Array<{ exercise: any; order: number }>> => {
  const col = await getExerciseCollection(collectionId);
  if (col?.exercises && Array.isArray(col.exercises)) {
    return col.exercises.map((exercise, idx) => ({ exercise, order: idx + 1 }));
  }
  return [];
};

export const subscribeToExerciseCollections = (callback: () => void): (() => void) => {
  if (Platform.OS === 'web') {
    const channel = supabase
      .channel('public:exercise_collections')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'exercise_collections' }, () => {
        callback();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  } else {
    return subscribeToTable('exercise_collections', callback);
  }
};
