import type { Module } from '../types/module';

export const modulesData: Record<string, Module[]> = {
  'BC8pVM1nheXHHOhmSxkf8Nk919r2': [
    {
      moduleId: 'mod_breathing_rabindra_thumri_001',
      moduleLabel: 'Breathing, RabindraSangeet & Thumri Fundamentals',
      moduleDifficultyLevel: 'basic',
      moduleImage: 'https://images.pexels.com/photos/1763075/pexels-photo-1763075.jpeg?auto=compress&cs=tinysrgb&w=800',
      moduleDescription: 'Comprehensive module covering breathing techniques, RabindraSangeet exercises, and Thumri basics.',
      moduleContent: {
        individualExerciseIds: ['coll_rabindra_exercises_01'],
        raagIds: [],
        songIds: ['coll_thumri_songs_01'],
        knowledgeBaseIds: ['coll_breathing_intro_01']
      }
    }
  ],
  'SVe9SSgD87R9GqsxlwIl0Jc7HJ63': [
    {
      moduleId: 'mod_thumri_raag_001',
      moduleLabel: 'Thumri & Raag Mastery',
      moduleDifficultyLevel: 'intermediate',
      moduleImage: 'https://images.pexels.com/photos/1763075/pexels-photo-1763075.jpeg?auto=compress&cs=tinysrgb&w=800',
      moduleDescription: 'Advanced Thumri techniques combined with fundamental raag knowledge for comprehensive classical training.',
      moduleContent: {
        individualExerciseIds: ['coll_thumri_exercises_01'],
        raagIds: ['coll_thumri_raag_01', 'coll_raag_basics_01'],
        songIds: [],
        knowledgeBaseIds: []
      }
    }
  ],
  'Vl6p5Nz1f5auQoOIEOeotQsJPEh2': [
    {
      moduleId: 'mod_dadra_complete_001',
      moduleLabel: 'Dadra Complete Training',
      moduleDifficultyLevel: 'basic',
      moduleImage: 'https://images.pexels.com/photos/1763075/pexels-photo-1763075.jpeg?auto=compress&cs=tinysrgb&w=800',
      moduleDescription: 'Complete Dadra style training including exercises, songs, and breathing techniques for vocal health.',
      moduleContent: {
        individualExerciseIds: ['coll_dadra_exercises_01'],
        raagIds: [],
        songIds: ['coll_dadra_songs_01'],
        knowledgeBaseIds: []
      }
    }
  ]
};


export const getAllModules = (): Module[] => {
  return Object.values(modulesData).flat();
};

export const getModulesForUser = (userId: string): Module[] => {
  return modulesData[userId] || [];
};
