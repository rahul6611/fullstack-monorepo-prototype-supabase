export interface IndividualKhyalNotationExercise {
  title: string;
  description: string;
  difficultyLevels: {
    basic?: string[];
    intermediate?: string[];
    advanced?: string[];
  };
  notationId?: string;
  isRaag?: boolean;
}

export const individualKhyalNotationExercises: Record<string, IndividualKhyalNotationExercise> = {
  "uuid-101": {
    "title": "Long note S",
    "description": "text",
    "difficultyLevels": {
      "basic": ["3s", "6s", "10s"],
      "intermediate": ["15s", "20s"],
      "advanced": ["30s"]
    }
  },
  "uuid-102": {
    "title": "Long note S P",
    "description": "text",
    "difficultyLevels": {
      "basic": ["3s", "6s"]
    }
  },
  "uuid-103": {
    "title": "S R G",
    "description": "text",
    "difficultyLevels": {
      "basic": ["40bpm", "2x", "4x"]
    }
  },
  "uuid-104": {
    "title": "S R G M",
    "description": "text",
    "difficultyLevels": {
      "basic": ["40bpm", "2x", "4x"]
    }
  },
  "uuid-105": {
    "title": "S R G M P",
    "description": "text",
    "difficultyLevels": {
      "basic": ["40bpm", "2x", "4x"]
    }
  },
  "uuid-106": {
    "title": "S R G M P D N S",
    "description": "text",
    "difficultyLevels": {
      "basic": ["40bpm", "2x", "4x"]
    }
  },
  // "uuid-107": {
  //   "title": "Raag Yaman Aalap",
  //   "description": "Complete aalap notation for Raag Yaman with beat, lyric, swar, and tabla accompaniment. This exercise covers the fundamental phrases of Raag Yaman.",
  //   "difficultyLevels": {
  //     "basic": ["slow", "medium"],
  //     "intermediate": ["fast"],
  //     "advanced": ["very fast"]
  //   },
  //   "isRaag": true,
  //   "notationId": "notation-raag-yaman-001"
  // },
  // "uuid-108": {
  //   "title": "Raag Durga Gat",
  //   "description": "Complete Gat notation for Raag Durga with Sthayi, Manjha, Taan, Antara, and Jhala sections across 16 beats.",
  //   "difficultyLevels": {
  //     "basic": ["slow", "medium"],
  //     "intermediate": ["fast"],
  //     "advanced": ["very fast"]
  //   },
  //   "isRaag": true,
  //   "notationId": "notation-raag-durga-gat-001"
  // }
};

export interface KhyalNotationExerciseCollectionItem {
  individualExercisesArray: {
    source: string;
    collection: Record<string, string>; // exercise UUID
  };
  title: string;
  description: string;
  heroImage: string;
  createdByType: string;
  minimumExperience: string;
  order: number;
}

export interface KhyalNotationExerciseCollection {
  musicStyle: string;
  musicSubStyle: string;
  musicType: string;
  exerciseType: string;
  collection: Record<string, KhyalNotationExerciseCollectionItem>;
}

export const khyalNotationExerciseCollection: KhyalNotationExerciseCollection = {
  "musicStyle": "hindustani",
  "musicSubStyle": "vocal",
  "musicType": "khyal",
  "exerciseType": "notation",
  "collection": {
    "uuid-1": {
      "individualExercisesArray": {
        "source": "individualKhyalNotationExercises",
        "collection": {
          "1": "uuid-101",
          "2": "uuid-102"
        }
      },
      "title": "Long note S, S P",
      "description": "text",
      "heroImage": "https://images.pexels.com/photos/1763075/pexels-photo-1763075.jpeg?auto=compress&cs=tinysrgb&w=800",
      "createdByType": "system",
      "minimumExperience": "basic",
      "order": 1
    },
    "uuid-2": {
      "individualExercisesArray": {
        "source": "individualKhyalNotationExercises",
        "collection": {
          "1": "uuid-103",
          "2": "uuid-104",
          "3": "uuid-105",
          "4": "uuid-106"
        }
      },
      "title": "Long note S to S.",
      "description": "text",
      "heroImage": "https://images.pexels.com/photos/164821/pexels-photo-164821.jpeg?auto=compress&cs=tinysrgb&w=800",
      "createdByType": "system",
      "minimumExperience": "basic",
      "order": 2
    },
    // "uuid-3": {
    //   "individualExercisesArray": {
    //     "source": "individualKhyalNotationExercises",
    //     "collection": {
    //       "1": "uuid-107",
    //       "2": "uuid-108"
    //     }
    //   },
    //   "title": "Raag Exercises",
    //   "description": "Raag-based exercises with complete notation including aalap, vistar, and bandish patterns.",
    //   "heroImage": "https://images.pexels.com/photos/164743/pexels-photo-164743.jpeg?auto=compress&cs=tinysrgb&w=800",
    //   "createdByType": "system",
    //   "minimumExperience": "intermediate",
    //   "order": 3
    // },
    // "uuid-4": {
    //   "individualExercisesArray": {
    //     "source": "individualKhyalNotationExercises",
    //     "collection": {
    //       "1": "uuid-108"
    //     }
    //   },
    //   "title": "Raag Durga",
    //   "description": "Complete Gat notation for Raag Durga with all sections including Sthayi, Manjha, Taan, Antara, and Jhala.",
    //   "heroImage": "https://images.pexels.com/photos/164743/pexels-photo-164743.jpeg?auto=compress&cs=tinysrgb&w=800",
    //   "createdByType": "system",
    //   "minimumExperience": "intermediate",
    //   "order": 4
    // }
  }
};


export const getIndividualExercise = (uuid: string): IndividualKhyalNotationExercise | undefined => {
  return individualKhyalNotationExercises[uuid];
};

export const getCollectionExercises = (collectionId: string): Array<{ uuid: string; exercise: IndividualKhyalNotationExercise; order: number }> => {
  const collectionItem = khyalNotationExerciseCollection.collection[collectionId];
  if (!collectionItem) return [];

  const exercises: Array<{ uuid: string; exercise: IndividualKhyalNotationExercise; order: number }> = [];
  
  Object.entries(collectionItem.individualExercisesArray.collection).forEach(([order, uuid]) => {
    const exercise = getIndividualExercise(uuid);
    if (exercise) {
      exercises.push({
        uuid,
        exercise,
        order: parseInt(order, 10)
      });
    }
  });

  return exercises.sort((a, b) => a.order - b.order);
};


export const getExerciseDifficultyLevels = (uuid: string): string[] => {
  const exercise = getIndividualExercise(uuid);
  if (!exercise) return [];

  const levels: string[] = [];
  if (exercise.difficultyLevels.basic) levels.push('basic');
  if (exercise.difficultyLevels.intermediate) levels.push('intermediate');
  if (exercise.difficultyLevels.advanced) levels.push('advanced');
  
  return levels;
};


export const filterExercisesByDifficulty = (
  exercises: Array<{ uuid: string; exercise: IndividualKhyalNotationExercise; order: number }>,
  difficultyLevel: 'basic' | 'intermediate' | 'advanced' | 'all'
): Array<{ uuid: string; exercise: IndividualKhyalNotationExercise; order: number }> => {
  if (difficultyLevel === 'all') return exercises;

  return exercises.filter(({ exercise }) => {
    return exercise.difficultyLevels[difficultyLevel] && exercise.difficultyLevels[difficultyLevel]!.length > 0;
  });
};

