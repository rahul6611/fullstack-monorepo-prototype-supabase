export interface IndividualExercise {
  individualExerciseId: string;
  individualExerciseLabel: string;
  autoGeneratePattern: boolean;
  patternBeatCycle: string;
  patternExamples: string[];
  defaultScale: string;
  raagData?: null | {
    name: string;
    tags: string[];
    description: string;
    info: {
      Arohana: string;
      Avarohana: string;
      Pakad: string;
      Vadi: string;
      Samavadi: string;
      Equivalent: string;
      Similar: string;
    };
    aalap: {
      Sthayi: string[];
      Antara: string[];
      Vikas: string[];
      Climax: string[];
      Nyas: string[];
    };
    uploads: { name: string; duration: string }[];
    bandish: {
      sections: {
        bol: string[];
        lyric: string[];
        notation: string[];
      }[];
    };
    vistaar: {
      sections: {
        bol: string[];
        lyric: string[];
        notation: string[];
      }[];
    };
  };
  songData?: null | {
    name: string;
    tags: string[];
    description: string;
    bandish: {
      sections: {
        bol: string[];
        lyric: string[];
        notation: string[];
      }[];
    };
  };
  articleData?: null | {
    title: string;
    bannerImage: string;
    bannerVideo: string | null;
    hasPlayButton: boolean;
    description: string;
    sections: {
      type: string;
      [key: string]: any;
    }[];
  };
}

export const individualExercises: IndividualExercise[] = [
  {
    individualExerciseId: "ex_khyal_001",
    individualExerciseLabel: "Ascending 3-Note Palta",
    autoGeneratePattern: true,
    patternBeatCycle: "1-2-3",
    patternExamples: ["Sa Re Ga", "Re Ga Ma", "Ga Ma Pa", "Ma Pa Dha"],
    defaultScale: "C",
    raagData: null,
  },
  {
    individualExerciseId: "ex_khyal_002",
    individualExerciseLabel: "Descending 5-Note Palta",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4-5",
    patternExamples: ["Sa Ni Dha Pa Ma", "Ni Dha Pa Ma Ga", "Dha Pa Ma Ga Re"],
    defaultScale: "C",
    raagData: null,
  },
  {
    individualExerciseId: "ex_khyal_003",
    individualExerciseLabel: "Variation Cycle",
    autoGeneratePattern: true,
    patternBeatCycle: "1-2-4-3",
    patternExamples: ["Sa Re Ma Ga", "Re Ga Ma Pa", "Ga Ma Pa Dha"],
    defaultScale: "C",
    raagData: null,
  },
  {
    individualExerciseId: "raag_yaman_001",
    individualExerciseLabel: "Yaman Raag Introduction",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4",
    patternExamples: ["N R G M D N S", "S N D P M G R S"],
    defaultScale: "C",
    raagData: {
      name: "Yaman ID",
      tags: ["Night", "Advanced"],
      description:
        "Yaman emerged from the parent musical scale of Kalyan. Considered to be one of the most fundamental and basic ragas in Hindustani tradition.",
      info: {
        Arohana: "Ni R Ga Ma Dha Ni Sa'",
        Avarohana: "Sa' Ni Dha Pa Ma Ga Re Sa",
        Pakad: "ni-Re-Ga-/Re-Ga/ni-Re-Sa/Pa-Ma-Ga-Re/ni-Re-Sa'",
        Vadi: "Ga",
        Samavadi: "Ni",
        Equivalent: "Kalyani, Lydian mode",
        Similar: "Yaman Kalyan, Kalyani",
      },
      aalap: {
        Sthayi: ["Ni Re Ga Ma* Ga Re Sa – Re Ga Re", "Re Ga Ma* Ga – Ni Re Sa"],
        Antara: ["Re Ga Ma* Ga – Ni Re Sa", "Ga Ma* Dha Ni – Sa' Re' Sa'"],
        Vikas: ["Sa Re Ma* Dha Pa Ma* Ga Re Sa"],
        Climax: ["Re Ga Ma* Dha – Ni Sa' – Ni Dha Pa"],
        Nyas: ["... Ga — Ga"],
      },
      uploads: [{ name: "my_recording.mp3", duration: "2:41" }],
      bandish: {
        sections: [
          {
            bol: [
              "dha",
              "dhin",
              "dhin",
              "dha",
              "dha",
              "dhin",
              "dhin",
              "dha",
              "dha",
            ],
            lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
            notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"],
          },
          {
            bol: ["", "", "", "", "", "", "", "", ""],
            lyric: ["re", "~", "su", "mi", "ra", "na", "vaa", "~|", ""],
            notation: ["m", "~", "D", "P", "m", "R", "S", "~|", ""],
          },
          {
            bol: ["", "", "", "", "", "", "", "", ""],
            lyric: ["", "", "", "", "", "", "", "", ""],
            notation: ["", "", "", "", "", "", "", "", ""],
          },
          {
            bol: ["", "", "", "", "", "", "", "", ""],
            lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
            notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"],
          },
          {
            bol: ["", "", "", "", "", "", "", "", ""],
            lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
            notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"],
          },
          {
            bol: ["", "", "", "", "", "", "", "", ""],
            lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", ""],
            notation: ["D", "n", "D", "P", "M", "P", "m", "~|", ""],
          },
        ],
      },
      vistaar: {
        sections: [
          {
            bol: [
              "dha",
              "dhin",
              "dhin",
              "dha",
              "dha",
              "dhin",
              "dhin",
              "dha",
              "dha",
            ],
            lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
            notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"],
          },
        ],
      },
    },
  },
  {
    individualExerciseId: "raag_bhimpalasi_001",
    individualExerciseLabel: "Bhimpalasi Raag Basics",
    autoGeneratePattern: true,
    patternBeatCycle: "1-2-3",
    patternExamples: ["S G M D N S", "S N D M G R S"],
    defaultScale: "D",
    raagData: {
      name: "Raag Bhimpalasi ID",
      tags: ["Advanced"],
      description:
        "Yaman emerged from the parent musical scale of Kalyan. Considered to be one of the most fundamental and basic ragas in Hindustani tradition.",
      info: {
        Arohana: "Ni R Ga Ma Dha Ni Sa'",
        Avarohana: "Sa' Ni Dha Pa Ma Ga Re Sa",
        Pakad: "ni-Re-Ga-/Re-Ga/ni-Re-Sa/Pa-Ma-Ga-Re/ni-Re-Sa'",
        Vadi: "Ga",
        Samavadi: "Ni",
        Equivalent: "Kalyani, Lydian mode",
        Similar: "Yaman Kalyan, Kalyani",
      },
      aalap: {
        Sthayi: ["Ni Re Ga Ma* Ga Re Sa – Re Ga Re", "Re Ga Ma* Ga – Ni Re Sa"],
        Antara: ["Re Ga Ma* Ga – Ni Re Sa", "Ga Ma* Dha Ni – Sa' Re' Sa'"],
        Vikas: ["Sa Re Ma* Dha Pa Ma* Ga Re Sa"],
        Climax: ["Re Ga Ma* Dha – Ni Sa' – Ni Dha Pa"],
        Nyas: ["... Ga — Ga"],
      },
      uploads: [{ name: "my_recording.mp3", duration: "2:41" }],
      bandish: {
        sections: [
          {
            bol: [
              "dha",
              "dhin",
              "dhin",
              "dha",
              "dha",
              "dhin",
              "dhin",
              "dha",
              "dha",
            ],
            lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
            notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"],
          },
          {
            bol: ["", "", "", "", "", "", "", "", ""],
            lyric: ["re", "~", "su", "mi", "ra", "na", "vaa", "~|", ""],
            notation: ["m", "~", "D", "P", "m", "R", "S", "~|", ""],
          },
          {
            bol: ["", "", "", "", "", "", "", "", ""],
            lyric: ["", "", "", "", "", "", "", "", ""],
            notation: ["", "", "", "", "", "", "", "", ""],
          },
          {
            bol: ["", "", "", "", "", "", "", "", ""],
            lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
            notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"],
          },
          {
            bol: ["", "", "", "", "", "", "", "", ""],
            lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
            notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"],
          },
          {
            bol: ["", "", "", "", "", "", "", "", ""],
            lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", ""],
            notation: ["D", "n", "D", "P", "M", "P", "m", "~|", ""],
          },
        ],
      },
      vistaar: {
        sections: [
          {
            bol: [
              "dha",
              "dhin",
              "dhin",
              "dha",
              "dha",
              "dhin",
              "dhin",
              "dha",
              "dha",
            ],
            lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
            notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"],
          },
        ],
      },
    },
  },
  {
    individualExerciseId: "song_001",
    individualExerciseLabel: "Classical Song - Raag Yaman",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4-5-6-7-8",
    patternExamples: ["S R G M P D N S", "S N D P M G R S"],
    defaultScale: "C",
    raagData: null,
  },
  {
    individualExerciseId: "song_002",
    individualExerciseLabel: "Bhajan - Traditional",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4",
    patternExamples: ["S G M P D S", "S D P M G S"],
    defaultScale: "C",
    raagData: null,
  },
  {
    individualExerciseId: "ex_rabindra_001",
    individualExerciseLabel: "RabindraSangeet Basic Alap",
    autoGeneratePattern: true,
    patternBeatCycle: "1-2-3-4",
    patternExamples: ["S R G M P", "M G R S N"],
    defaultScale: "C",
    raagData: null,
  },
  {
    individualExerciseId: "ex_rabindra_002",
    individualExerciseLabel: "RabindraSangeet Melodic Phrases",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4-5-6",
    patternExamples: ["S R G M P D N", "N D P M G R S"],
    defaultScale: "D",
    raagData: null,
  },
  {
    individualExerciseId: "song_rabindra_001",
    individualExerciseLabel: "RabindraSangeet Song - Amar Shonar Bangla",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4-5-6-7-8",
    patternExamples: ["S R G M P D N S", "S N D P M G R S"],
    defaultScale: "C",
    raagData: null,
  },
  {
    individualExerciseId: "song_rabindra_002",
    individualExerciseLabel: "RabindraSangeet Song - Ekla Chalo Re",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4",
    patternExamples: ["S G M P D S", "S D P M G S"],
    defaultScale: "C",
    raagData: null,
  },
  {
    individualExerciseId: "ex_thumri_001",
    individualExerciseLabel: "Thumri Basic Taans",
    autoGeneratePattern: true,
    patternBeatCycle: "1-2-3",
    patternExamples: ["Sa Re Ga Ma", "Ma Ga Re Sa"],
    defaultScale: "C",
    raagData: null,
  },
  {
    individualExerciseId: "ex_thumri_002",
    individualExerciseLabel: "Thumri Ornamentation Patterns",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4",
    patternExamples: ["S R G M P D", "D P M G R S"],
    defaultScale: "D",
    raagData: null,
  },
  {
    individualExerciseId: "song_thumri_001",
    individualExerciseLabel: "Thumri - Babul Mora",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4-5-6",
    patternExamples: ["S R G M P D N", "N D P M G R S"],
    defaultScale: "C",
    raagData: null,
    songData: {
      name: "Thumri - Babul Mora Naihar Chhooto Jaye Detailed Notation",  
      tags: ["Advanced", "6 min."],
      description:
        "Yaman emerged from the parent musical scale of Kalyan. Considered to be one of the most fundamental and basic ragas in Hindustani tradition, it is thus often one of the first ragas taught to students.",
      bandish: {
        sections: [
          {
            bol: [
              "dha",
              "dhin",
              "dhin",
              "dha",
              "dha",
              "dhin",
              "dhin",
              "dha",
              "dha",
            ],
            lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
            notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"],
          },
          {
            bol: ["", "", "", "", "", "", "", "", ""],
            lyric: ["re", "~", "su", "mi", "ra", "na", "vaa", "~|", ""],
            notation: ["m", "~", "D", "P", "m", "R", "S", "~|", ""],
          },
          {
            bol: ["", "", "", "", "", "", "", "", ""],
            lyric: ["", "", "", "", "", "", "", "", ""],
            notation: ["", "", "", "", "", "", "", "", ""],
          },
          {
            bol: ["", "", "", "", "", "", "", "", ""],
            lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
            notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"],
          },
          {
            bol: ["", "", "", "", "", "", "", "", ""],
            lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
            notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"],
          },
        ],
      },
    },
  },
  {
    individualExerciseId: "song_thumri_002",
    individualExerciseLabel: "Thumri - Lagi Lagana",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4",
    patternExamples: ["S G M P D S", "S D P M G S"],
    defaultScale: "D",
    raagData: null,
    songData: null
  },
  {
    individualExerciseId: "ex_dadra_001",
    individualExerciseLabel: "Dadra Basic Patterns",
    autoGeneratePattern: true,
    patternBeatCycle: "1-2-3",
    patternExamples: ["Sa Re Ga", "Ga Re Sa"],
    defaultScale: "C",
    raagData: null,
  },
  {
    individualExerciseId: "ex_dadra_002",
    individualExerciseLabel: "Dadra Rhythmic Variations",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4",
    patternExamples: ["S R G M P", "P M G R S"],
    defaultScale: "C",
    raagData: null,
  },
  {
    individualExerciseId: "song_dadra_001",
    individualExerciseLabel: "Dadra - Batiyaan",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4-5-6",
    patternExamples: ["S R G M P D N", "N D P M G R S"],
    defaultScale: "C",
    raagData: null,
  },
  {
    individualExerciseId: "song_dadra_002",
    individualExerciseLabel: "Dadra - Hori",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4",
    patternExamples: ["S G M P D S", "S D P M G S"],
    defaultScale: "D",
    raagData: null,
  },
  {
    individualExerciseId: "raag_kafi_001",
    individualExerciseLabel: "Kafi Raag Introduction",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4",
    patternExamples: ["S R g M P D n S", "S n D P M g R S"],
    defaultScale: "C",
    raagData: null,
  },
  {
    individualExerciseId: "raag_desh_001",
    individualExerciseLabel: "Desh Raag Basics",
    autoGeneratePattern: true,
    patternBeatCycle: "1-2-3",
    patternExamples: ["S R M P N S", "S N D P M R S"],
    defaultScale: "D",
    raagData: null,
  },
  {
    individualExerciseId: "coll_breathing_intro_01",
    individualExerciseLabel: "Fusion Composition - Raag Yaman",
    autoGeneratePattern: false,
    patternBeatCycle: "1-2-3-4-5-6-7-8",
    patternExamples: ["S R G M P D N S", "S N D P M G R S"],
    defaultScale: "C",
    raagData: null,
    songData: null,
    articleData: {
      title: "First notes - title example",
      bannerImage: "https://images.unsplash.com/photo-1510915361894-db8b60106cb1?w=800",
      bannerVideo: null,
      hasPlayButton: true,
      description:
        "Yaman emerged from the parent musical scale of Kalyan. Considered to be one of the most fundamental and basic ragas in Hindustani tradition, it is thus often one of the first ragas taught to students.",
      sections: [
        {
          type: "image",
          src: "https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=800",
          alt: "Single featured image"
        },
        {
          type: "subtitle",
          text: "Subtitle example"
        },
        {
          type: "paragraph",
          text: "Yaman emerged from the parent musical scale of Kalyan. Considered to be one of the most fundamental and basic ragas in Hindustani tradition, it is thus often one of the first ragas taught to students."
        },
        {
          type: "paragraph",
          text: "Yaman emerged from the parent musical scale of Kalyan. Considered to be one of the most fundamental and basic ragas in Hindustani tradition, it is thus often one of the first ragas taught to students."
        },
        {
          type: "image-grid",
          images: [
            {
              src: "https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=400",
              caption: "Text example"
            },
            {
              src: "https://images.unsplash.com/photo-1525201548942-d8732f6617a0?w=400",
              caption: "Text example"
            }
          ]
        },
        {
          type: "paragraph",
          text: "Yaman emerged from the parent musical scale of Kalyan. Considered to be one of the most fundamental and basic ragas in Hindustani tradition, it is thus often one of the first ragas taught to students."
        },
        {
          type: "paragraph",
          text: "Yaman emerged from the parent musical scale of Kalyan. Considered to be one of the most fundamental and basic ragas in Hindustani tradition, it is thus often one of the first ragas taught to students."
        },
        {
          type: "notation-table",
          data: {
            sections: [
              {
                bol: ["dha", "dhin", "dhin", "dha", "dha", "dhin", "dhin", "dha", "dha"],
                lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
                notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"]
              },
              {
                bol: ["", "", "", "", "", "", "", "", ""],
                lyric: ["re", "~", "su", "mi", "ra", "na", "vaa", "~|", ""],
                notation: ["m", "~", "D", "P", "m", "R", "S", "~|", ""]
              },
              {
                bol: ["", "", "", "", "", "", "", "", ""],
                lyric: ["", "", "", "", "", "", "", "", ""],
                notation: ["", "", "", "", "", "", "", "", ""]
              },
              {
                bol: ["", "", "", "", "", "", "", "", ""],
                lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
                notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"]
              },
              {
                bol: ["", "", "", "", "", "", "", "", ""],
                lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
                notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"]
              },
              {
                bol: ["", "", "", "", "", "", "", "", ""],
                lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", ""],
                notation: ["D", "n", "D", "P", "M", "P", "m", "~|", ""]
              }
            ]
          }
        },
        {
          type: "audio",
          src: "audio_url.mp3",
          duration: "2:41"
        }
      ]
    }
  }
];
