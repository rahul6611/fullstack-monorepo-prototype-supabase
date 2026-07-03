// Indian Classical Notation Structure

export interface NotationEntry {
  beat?: number; 
  absoluteBeat?: number; 
  lyric?: string;
  swar?: string;
  tabla?: string;
  sitar_stroke?: string;
  sarod_stroke?: string;
  santoor_stroke?: string;
  stroke?: string; // Generic stroke pattern (e.g., "D", "R", "L", "R" for different instruments) - for single note
  strokes?: string[]; // Array of strokes for multiple notes in a cell (e.g., ["D", "R"] for "S S")
  phraseId?: string;
  octave?: 'higher' | 'lower'; // Optional octave indicator
  lowerOctaveChars?: string[];
  higherOctaveChars?: string[];
  lowerOctavePositions?: number[];
  higherOctavePositions?: number[];
  meendStyle?: boolean; // Optional meend style indicator for top border
  murkiStyle?: boolean; // Murki: display as ( notes )
  chandoTaalStyle?: boolean; // Optional chando taal style indicator for border
  underscore?: boolean; // Optional underscore indicator for bottom underline (legacy - applies to all)
  underscorePositions?: number[]; // Positions of swars that need underscore (komal swars)
  groupBreakPositions?: number[]; // For chhand: indices after which a phrase break occurs (controls separators)
  colspan?: number; // Optional colspan for spanning multiple beats
  infoIcon?: string; // Optional info text to show in popup
  chikari?: boolean; // Optional indicator that hyphen (-) represents Chikari (not empty cell)
  bold?: boolean; // Optional indicator for bold swar
  boldPositions?: number[]; // Optional list of indices that should be bold in a multi-note cell
}

export interface NotationRow {
  index: number;
  phraseId: string;
  sectionLabel: string;
  entries: NotationEntry[];
}

export interface IndianClassicalNotation {
  notationId: string;
  notation: Record<string, NotationEntry>;
  sectionLabels?: Record<string, string>; // Maps phraseId to section label (e.g., "Sthayi", "Manjha")
  notationRows?: NotationRow[];
}

// Raag Attributes
export type JatiType = 
  | "audav-audav" 
  | "sampoorna-audav" 
  | "audav-sampoorna" 
  | "sampoorna-sampoorna"
  | "shadav-audav"
  | "audav-shadav"
  | "shadav-shadav"
  | "shadav-sampoorna"
  | "sampoorna-shadav";

export interface RaagAttributes {
  raagAttributesId: string;
  primary_music_style: "hindustani" | "carnatic";
  corresponding_raag_in_other_style?: string; 
  jati?: JatiType; 
  // other attributes similar to https://en.wikipedia.org/wiki/Durga_(raga)
}

// Raag Vistar Example
export interface RaagVistarExample {
  audio_url?: string;
  video_url?: string;
  image_url?: string;
  notes?: string; // rich text
}

// Raag Vistar
export interface RaagVistar {
  notationId: string;
  vistarOrder: number;
  notes?: string; // rich text
  typicalDuration?: string; // no of mins
  examples?: Record<string, RaagVistarExample>; // starting with "1" as key
}

// Raag Content
export interface RaagContent {
  raagId: string;
  raagName: string;
  raagAttributesId: string;
  raagVistarId?: Record<string, RaagVistar>; // starting with "1" as key
  raagJor?: string; // uuid
  raagJhala?: string; // uuid
  raagBandish?: string; // uuid
  raagTaan?: string; // uuid
  heroImage?: string; // url
  description?: string; // rich text
}

// Example data structures
export const exampleNotation: IndianClassicalNotation = {
  notationId: "uuid-notation-001",
  notation: {
    "1": {
      beat: 4, // starting from beat 4
      lyric: "text", // if notation is for text based composition
      swar: "(SRg)", // complex musical expressions
      tabla: "dha", // enum options of dha, dhin, na, ta, etc
      sitar_stroke: "da", // if its not for vocal but for sitar
      sarod_stroke: "ra", // similarly if its for sarod
      santoor_stroke: "L" // and for santoor
    },
    "2": {
      beat: 5,
      lyric: "text",
      swar: "m",
      tabla: "dhin",
      sitar_stroke: "da",
      sarod_stroke: "ra",
      santoor_stroke: "R"
    }
  }
};

export const exampleRaagAttributes: RaagAttributes = {
  raagAttributesId: "uuid-raag-attr-001",
  primary_music_style: "hindustani",
  corresponding_raag_in_other_style: "Durga",
  jati: "audav-audav"
};

export const exampleRaagContent: RaagContent = {
  raagId: "uuid-raag-001",
  raagName: "Raag Yaman",
  raagAttributesId: "uuid-raag-attr-001",
  raagVistarId: {
    "1": {
      notationId: "uuid-notation-001",
      vistarOrder: 1,
      notes: "Rich text notes about the vistar",
      typicalDuration: "5 mins",
      examples: {
        "1": {
          audio_url: "https://example.com/audio1.mp3",
          video_url: "https://example.com/video1.mp4",
          image_url: "https://example.com/image1.jpg",
          notes: "Example 1 notes"
        },
        "2": {
          audio_url: "https://example.com/audio2.mp3",
          video_url: "https://example.com/video2.mp4",
          image_url: "https://example.com/image2.jpg",
          notes: "Example 2 notes"
        }
      }
    },
    "2": {
      notationId: "uuid-notation-002",
      vistarOrder: 2,
      notes: "Rich text notes about the second vistar",
      typicalDuration: "3 mins",
      examples: {
        "1": {
          audio_url: "https://example.com/audio3.mp3",
          video_url: "https://example.com/video3.mp4",
          image_url: "https://example.com/image3.jpg",
          notes: "Example notes"
        }
      }
    }
  },
  heroImage: "https://example.com/raag-hero.jpg",
  description: "Rich text description of the raag"
};

