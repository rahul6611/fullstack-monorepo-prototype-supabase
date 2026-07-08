import { getAllExerciseCollections } from './exerciseCollectionService';

export interface ExerciseData {
  id: string;
  title: string;
  description?: string;
  type?: string;
  [key: string]: any;
}

export const getAllExercises = async (userId?: string): Promise<ExerciseData[]> => {
  try {
    const collections = await getAllExerciseCollections(userId);
    const allExercises: ExerciseData[] = [];
    const seenIds = new Set<string>();

    for (const col of collections) {
      if (col.exercises && Array.isArray(col.exercises)) {
        for (const ex of col.exercises) {
          if (!seenIds.has(ex.id)) {
            seenIds.add(ex.id);
            allExercises.push({
              ...ex,
              title: ex.title || ex.name || 'Untitled Exercise',
            });
          }
        }
      }
    }

    return allExercises.sort((a, b) => a.title.localeCompare(b.title));
  } catch (error) {
    console.error('Error fetching exercises:', error);
    return [];
  }
};

export const getExerciseData = async (exerciseId: string): Promise<ExerciseData | null> => {
  try {
    const all = await getAllExercises();
    return all.find(ex => ex.id === exerciseId) || null;
  } catch (error) {
    console.error('Error getting exercise data:', error);
    return null;
  }
};
