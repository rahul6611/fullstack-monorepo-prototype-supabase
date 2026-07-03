export interface ExerciseCollection {
  exerciseCollectionId: string;
  exerciseCollectionTypeOfMusicSubStyle: string[];
  exerciseCollectionLabel: string;
  exerciseCollectionImage: string;
  exerciseCollectionDescription: string;
  exerciseCollectionType: string;
  exerciseCollectionDefaultScale: string;
  exerciseIds: string[];
}

import { type IndividualExercise, individualExercises } from './individualExercises';

export type { IndividualExercise };

export interface LibraryData {
  libraryId: string;
  libraryType: string;
  subStyle: string;
  exerciseCollections: ExerciseCollection[];
  individualExercises: IndividualExercise[];
}

export const libraryData: LibraryData = {
  "libraryId": "lib_001",
  "libraryType": "Instructor",
  "subStyle": "Khyal",
  "exerciseCollections": [
    {
      "exerciseCollectionId": "coll_khyal_intro_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["Khyal"],
      "exerciseCollectionLabel": "Introductory Paltas",
      "exerciseCollectionImage": "https://images.pexels.com/photos/1763075/pexels-photo-1763075.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Basic ascending and descending paltas to build foundation in Khyal singing.",
      "exerciseCollectionType": "Notation_Pattern",
      "exerciseCollectionDefaultScale": "C",
      "exerciseIds": [
        "ex_khyal_001",
        "ex_khyal_002",
        "ex_khyal_003"
      ]
    },
    {
      "exerciseCollectionId": "coll_khyal_intermediate_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["Khyal"],
      "exerciseCollectionLabel": "Intermediate Paltas & Variations",
      "exerciseCollectionImage": "https://images.pexels.com/photos/164821/pexels-photo-164821.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Intermediate exercises with varied rhythms and tempos for Khyal singing.",
      "exerciseCollectionType": "Notation_Pattern",
      "exerciseCollectionDefaultScale": "D",
      "exerciseIds": [
        "ex_khyal_001",
        "ex_khyal_002",
        "ex_khyal_003"
      ]
    },
    {
      "exerciseCollectionId": "coll_breathing_intro_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["Khyal", "RabindraSangeet", "Thumri", "Dadra"],
      "exerciseCollectionLabel": "Breathing for Vocal Health",
      "exerciseCollectionImage": "https://images.pexels.com/photos/4056535/pexels-photo-4056535.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Exercises focused on breath control and lung capacity for singers.",
      "exerciseCollectionType": "Article",
      "exerciseCollectionDefaultScale": "None",
      "exerciseIds": [
        "coll_breathing_intro_01"
      ]
    },
    {
      "exerciseCollectionId": "coll_raag_basics_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["Khyal", "Thumri", "Raag"],
      "exerciseCollectionLabel": "Basic Raag Collection",
      "exerciseCollectionImage": "https://images.pexels.com/photos/164743/pexels-photo-164743.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Introduction to fundamental raags in Hindustani classical music.",
      "exerciseCollectionType": "Notation_Pattern",
      "exerciseCollectionDefaultScale": "C",
      "exerciseIds": [
        "raag_yaman_001",
        "raag_bhimpalasi_001",
        "raag_kafi_001",
        "raag_desh_001"
      ]
    },
    {
      "exerciseCollectionId": "coll_songs_classical_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["Khyal", "Songs"],
      "exerciseCollectionLabel": "Classical Songs",
      "exerciseCollectionImage": "https://images.pexels.com/photos/164744/pexels-photo-164744.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Collection of classical songs and bhajans.",
      "exerciseCollectionType": "Notation_Pattern",
      "exerciseCollectionDefaultScale": "C",
      "exerciseIds": [
        "song_001",
        "song_002"
      ]
    },
    {
      "exerciseCollectionId": "coll_rabindra_exercises_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["RabindraSangeet"],
      "exerciseCollectionLabel": "RabindraSangeet Basic Exercises",
      "exerciseCollectionImage": "https://images.pexels.com/photos/164745/pexels-photo-164745.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Fundamental exercises for RabindraSangeet including alap and melodic phrases.",
      "exerciseCollectionType": "Notation_Pattern",
      "exerciseCollectionDefaultScale": "C",
      "exerciseIds": [
        "ex_rabindra_001",
        "ex_rabindra_002"
      ]
    },
    {
      "exerciseCollectionId": "coll_rabindra_songs_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["RabindraSangeet", "Songs"],
      "exerciseCollectionLabel": "RabindraSangeet Popular Songs",
      "exerciseCollectionImage": "https://images.pexels.com/photos/164746/pexels-photo-164746.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Collection of popular RabindraSangeet songs by Tagore.",
      "exerciseCollectionType": "Notation_Pattern",
      "exerciseCollectionDefaultScale": "C",
      "exerciseIds": [
        "song_rabindra_001",
        "song_rabindra_002"
      ]
    },
    {
      "exerciseCollectionId": "coll_rabindra_knowledge_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["RabindraSangeet"],
      "exerciseCollectionLabel": "RabindraSangeet Theory & History",
      "exerciseCollectionImage": "https://images.pexels.com/photos/159711/books-bookstore-book-reading-159711.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Knowledge base articles about RabindraSangeet, its history, and Tagore's contributions.",
      "exerciseCollectionType": "Article",
      "exerciseCollectionDefaultScale": "None",
      "exerciseIds": []
    },
    {
      "exerciseCollectionId": "coll_thumri_exercises_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["Thumri"],
      "exerciseCollectionLabel": "Thumri Basic Taans & Ornamentation",
      "exerciseCollectionImage": "https://images.pexels.com/photos/164747/pexels-photo-164747.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Basic taans and ornamentation patterns essential for Thumri singing.",
      "exerciseCollectionType": "Notation_Pattern",
      "exerciseCollectionDefaultScale": "C",
      "exerciseIds": [
        "ex_thumri_001",
        "ex_thumri_002"
      ]
    },
    {
      "exerciseCollectionId": "coll_thumri_songs_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["Thumri", "Songs"],
      "exerciseCollectionLabel": "Thumri Traditional Compositions",
      "exerciseCollectionImage": "https://images.pexels.com/photos/164748/pexels-photo-164748.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Classic Thumri compositions including Babul Mora and Lagi Lagana.",
      "exerciseCollectionType": "Notation_Pattern",
      "exerciseCollectionDefaultScale": "C",
      "exerciseIds": [
        "song_thumri_001",
        "song_thumri_002"
      ]
    },
    {
      "exerciseCollectionId": "coll_thumri_raag_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["Thumri", "Raag"],
      "exerciseCollectionLabel": "Thumri Raag Kafi & Desh",
      "exerciseCollectionImage": "https://images.pexels.com/photos/164749/pexels-photo-164749.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Raag exercises commonly used in Thumri style.",
      "exerciseCollectionType": "Notation_Pattern",
      "exerciseCollectionDefaultScale": "C",
      "exerciseIds": [
        "raag_kafi_001",
        "raag_desh_001"
      ]
    },
    {
      "exerciseCollectionId": "coll_thumri_knowledge_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["Thumri"],
      "exerciseCollectionLabel": "Thumri Style & Technique Guide",
      "exerciseCollectionImage": "https://images.pexels.com/photos/159711/books-bookstore-book-reading-159711.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Comprehensive guide to Thumri style, its characteristics, and performance techniques.",
      "exerciseCollectionType": "Article",
      "exerciseCollectionDefaultScale": "None",
      "exerciseIds": []
    },
    {
      "exerciseCollectionId": "coll_dadra_exercises_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["Dadra"],
      "exerciseCollectionLabel": "Dadra Basic Patterns & Rhythms",
      "exerciseCollectionImage": "https://images.pexels.com/photos/164750/pexels-photo-164750.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Fundamental patterns and rhythmic variations for Dadra style.",
      "exerciseCollectionType": "Notation_Pattern",
      "exerciseCollectionDefaultScale": "C",
      "exerciseIds": [
        "ex_dadra_001",
        "ex_dadra_002"
      ]
    },
    {
      "exerciseCollectionId": "coll_dadra_songs_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["Dadra", "Songs"],
      "exerciseCollectionLabel": "Dadra Traditional Compositions",
      "exerciseCollectionImage": "https://images.pexels.com/photos/164751/pexels-photo-164751.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Classic Dadra compositions including Batiyaan and Hori.",
      "exerciseCollectionType": "Notation_Pattern",
      "exerciseCollectionDefaultScale": "C",
      "exerciseIds": [
        "song_dadra_001",
        "song_dadra_002"
      ]
    },
    {
      "exerciseCollectionId": "coll_dadra_knowledge_01",
      "exerciseCollectionTypeOfMusicSubStyle": ["Dadra"],
      "exerciseCollectionLabel": "Dadra Understanding the Style",
      "exerciseCollectionImage": "https://images.pexels.com/photos/159711/books-bookstore-book-reading-159711.jpeg?auto=compress&cs=tinysrgb&w=800",
      "exerciseCollectionDescription": "Learn about Dadra style, its origins, and distinctive features.",
      "exerciseCollectionType": "Article",
      "exerciseCollectionDefaultScale": "None",
      "exerciseIds": []
    },
  ],
  "individualExercises": individualExercises
};

