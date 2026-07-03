// Raag Pattern Practice (single-file module)
// - Raag config
// - Taal config
// - Internal swara<->number mapping
// - Pattern generator
// - Beat alignment + grid builder
// - Exercise pattern generator (for NewExerciseModal)

export type Swara = 'S' | 'R' | 'G' | 'M' | 'P' | 'D' | 'N' | "S'";

export interface RaagConfig {
  id: string;
  name: string;
  aroha: Swara[];
  avaroha: Swara[];
  /**
   * Allowed swars in ascending order (drives numeric degrees 1..N).
   * Example (Durga): S R M P D S'
   */
  allowedSwaras: Swara[];
  forbiddenSwaras: Swara[];
}

export type BeatsPerCycle = 4 | 6 | 8 | 16;
export type SubBeats = 1 | 2;
export type PatternType = 'single' | 'double' | 'mixed';
export type StepSize = 1 | 2;

export interface TaalOption {
  id: string;
  name: string;
  beatsPerCycle: BeatsPerCycle;
}

// ---------------------------
// Raags (config)
// ---------------------------

export const RAAGS: readonly RaagConfig[] = [
  {
    id: 'durga',
    name: 'Durga',
    aroha: ['S', 'R', 'M', 'P', 'D', "S'"],
    avaroha: ["S'", 'D', 'P', 'M', 'R', 'S'],
    allowedSwaras: ['S', 'R', 'M', 'P', 'D', "S'"],
    forbiddenSwaras: ['G', 'N'],
  },
  {
    id: 'bhupali',
    name: 'Bhupali',
    aroha: ['S', 'R', 'G', 'P', 'D', "S'"],
    avaroha: ["S'", 'D', 'P', 'G', 'R', 'S'],
    allowedSwaras: ['S', 'R', 'G', 'P', 'D', "S'"],
    forbiddenSwaras: ['M', 'N'],
  },
  {
    id: 'hamsadhwani',
    name: 'Hamsadhwani',
    aroha: ['S', 'R', 'G', 'P', 'N', "S'"],
    avaroha: ["S'", 'N', 'P', 'G', 'R', 'S'],
    allowedSwaras: ['S', 'R', 'G', 'P', 'N', "S'"],
    forbiddenSwaras: ['M', 'D'],
  },
  {
    id: 'bilawal',
    name: 'Bilawal',
    aroha: ['S', 'R', 'G', 'M', 'P', 'D', 'N', "S'"],
    avaroha: ["S'", 'N', 'D', 'P', 'M', 'G', 'R', 'S'],
    allowedSwaras: ['S', 'R', 'G', 'M', 'P', 'D', 'N', "S'"],
    forbiddenSwaras: [],
  },
] as const;

export const getRaagById = (raagId: string): RaagConfig => {
  const raag = RAAGS.find((r) => r.id === raagId);
  if (!raag) throw new Error(`Unknown raag id: ${raagId}`);
  return raag;
};

/** Standard swaras in ascending order */
export const STANDARD_SWARAS: readonly Swara[] = ['S', 'R', 'G', 'M', 'P', 'D', 'N', "S'"] as const;

/** Full-scale raag for dynamic pattern generation (first row = pattern shape, scale = all 8 swaras) */
const FULL_SCALE_DYNAMIC_RAAG: RaagConfig = {
  id: 'dynamic',
  name: '',
  allowedSwaras: [...STANDARD_SWARAS],
  forbiddenSwaras: [],
  aroha: [...STANDARD_SWARAS],
  avaroha: [...STANDARD_SWARAS].reverse(),
};

/** Dynamic pattern generation: first row defines pattern shape, scale is full S R G M P D N S' */
export const generatePatternsFromSwarDynamic = (
  swaras: string[],
  beatsPerCycle: number
): GeneratedPatterns => {
  if (!Number.isInteger(beatsPerCycle) || beatsPerCycle < 1) {
    throw new Error(`Beats per cycle must be a positive integer (1, 2, 3, 4, etc.). Got: ${beatsPerCycle}`);
  }
  const trimmed = swaras.filter(s => s && s.trim().length > 0).map(s => s.trim());
  if (trimmed.length < 2) {
    throw new Error('Please enter at least 2 swars.');
  }
  const validSet = new Set<string>(STANDARD_SWARAS as unknown as string[]);
  const normalized = trimmed.map(s => (s === "S'" || s === "S`" ? "S'" : s));
  const invalid = normalized.find(s => !validSet.has(s));
  if (invalid !== undefined) {
    throw new Error("Invalid swar in sequence. Use standard swaras: S R G M P D N S'");
  }
  const swaraArray = normalized as Swara[];
  return generatePatternsFromSwar(swaraArray, beatsPerCycle, FULL_SCALE_DYNAMIC_RAAG);
};

// ---------------------------
// Taals / beats (config)
// ---------------------------

export const TAAL_OPTIONS: readonly TaalOption[] = [
  { id: 'generic-4', name: '4 Beats', beatsPerCycle: 4 },
  { id: 'dadra', name: 'Dadra (6)', beatsPerCycle: 6 },
  { id: 'keherwa', name: 'Keherwa (8)', beatsPerCycle: 8 },
  { id: 'teentaal', name: 'Teentaal (16)', beatsPerCycle: 16 },
] as const;

// ---------------------------
// Mapping (internal)
// ---------------------------

export interface SwaraNumberMapping {
  swaraToNumber: ReadonlyMap<Swara, number>;
  numberToSwara: ReadonlyMap<number, Swara>;
  maxDegree: number;
}

const uniqueInOrder = <T,>(items: readonly T[]): T[] => {
  const seen = new Set<T>();
  const out: T[] = [];
  for (const item of items) {
    if (!seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
};

export const createSwaraNumberMapping = (raag: RaagConfig): SwaraNumberMapping => {
  const allowed = uniqueInOrder(raag.allowedSwaras);

  const forbidden = new Set(raag.forbiddenSwaras);
  for (const s of allowed) {
    if (forbidden.has(s)) {
      throw new Error(`Invalid raag config (${raag.name}): swar "${s}" is both allowed and forbidden.`);
    }
  }

  const swaraToNumber = new Map<Swara, number>();
  const numberToSwara = new Map<number, Swara>();
  allowed.forEach((swara, idx) => {
    const num = idx + 1;
    swaraToNumber.set(swara, num);
    numberToSwara.set(num, swara);
  });

  return { swaraToNumber, numberToSwara, maxDegree: allowed.length };
};

// ---------------------------
// Pattern generator (numeric-first)
// ---------------------------

const baseOffsetsByType: Record<PatternType, readonly (readonly number[])[]> = {
  single: [[0, 1, 2, 3]], // 1 2 3 4
  double: [[0, 0, 1, 1]], // 1 1 2 2
  mixed: [[0, 1, 1, 2]], // 1 2 2 3
} as const;

const withinRange = (value: number, min: number, max: number): boolean => value >= min && value <= max;

export const generateNumericPatternVariations = ({
  maxDegree,
  patternType,
  stepSize,
}: {
  maxDegree: number;
  patternType: PatternType;
  stepSize: StepSize;
}): number[][] => {
  if (maxDegree < 1) return [];

  const templates = baseOffsetsByType[patternType];
  const scaledTemplates = templates.map((tpl) => tpl.map((o) => o * stepSize));

  const rows: number[][] = [];
  for (let start = 1; start <= maxDegree; start++) {
    for (const offsets of scaledTemplates) {
      const pattern = offsets.map((o) => start + o);
      if (pattern.every((n) => withinRange(n, 1, maxDegree))) rows.push(pattern);
    }
  }
  return rows;
};

// ---------------------------
// Beat alignment + conversion
// ---------------------------

export const alignPatternToLength = (pattern: readonly number[], requiredLength: number): number[] => {
  if (requiredLength <= 0) return [];
  if (pattern.length === 0) return [];

  const out: number[] = [];
  while (out.length < requiredLength) {
    const remaining = requiredLength - out.length;
    if (pattern.length <= remaining) out.push(...pattern);
    else out.push(...pattern.slice(0, remaining));
  }
  return out;
};

export const numericToSwaras = (
  pattern: readonly number[],
  numberToSwara: ReadonlyMap<number, Swara>,
): Swara[] => {
  return pattern.map((n) => {
    const swar = numberToSwara.get(n);
    if (!swar) throw new Error(`No swar mapping for degree: ${n}`);
    return swar;
  });
};

export const chunkSwarasIntoBeats = (swaras: readonly Swara[], beatsPerCycle: number, subBeats: number): Swara[][] => {
  const out: Swara[][] = [];
  for (let beat = 0; beat < beatsPerCycle; beat++) {
    const start = beat * subBeats;
    out.push(swaras.slice(start, start + subBeats));
  }
  return out;
};

// ---------------------------
// Grid builder (composed)
// ---------------------------

export interface PracticeGridRow {
  id: string;
  numericBase: number[];
  numericAligned: number[];
  swarasAligned: Swara[];
  beats: Swara[][];
}

export const buildPracticeGrid = ({
  raag,
  beatsPerCycle,
  subBeats,
  patternType,
  stepSize,
  maxRows = 12,
}: {
  raag: RaagConfig;
  beatsPerCycle: number;
  subBeats: SubBeats;
  patternType: PatternType;
  stepSize: StepSize;
  maxRows?: number;
}): PracticeGridRow[] => {
  const { numberToSwara, maxDegree } = createSwaraNumberMapping(raag);
  const baseRows = generateNumericPatternVariations({ maxDegree, patternType, stepSize });

  const totalNotes = beatsPerCycle * subBeats;
  const rows: PracticeGridRow[] = [];

  for (let idx = 0; idx < baseRows.length; idx++) {
    const base = baseRows[idx];
    const aligned = alignPatternToLength(base, totalNotes);
    if (aligned.length !== totalNotes) continue;

    const swaras = numericToSwaras(aligned, numberToSwara);
    const beats = chunkSwarasIntoBeats(swaras, beatsPerCycle, subBeats);

    rows.push({
      id: `${raag.id}-${patternType}-${stepSize}-${idx}`,
      numericBase: base,
      numericAligned: aligned,
      swarasAligned: swaras,
      beats,
    });

    if (rows.length >= maxRows) break;
  }

  return rows;
};

// ---------------------------
// Exercise Pattern Generator (for NewExerciseModal)
// ---------------------------

export interface GeneratedPatternRow {
  id: string;
  numericBase: number[];
  numericAligned: number[];
  swarasAligned: Swara[];
  beats: Swara[][];
}

export interface GeneratedPatterns {
  arohan: GeneratedPatternRow[];
  avarohan: GeneratedPatternRow[];
}

// Map swar characters to numbers (legacy)
const SWAR_TO_NUMBER: Record<string, number> = {
  'S': 1,
  'R': 2,
  'G': 3,
  'M': 4,
  'P': 5,
  'D': 6,
  'N': 7,
  "S'": 8,
  "S`": 8, // Alternative notation
};

// Map numbers to swar (legacy)
const NUMBER_TO_SWAR: Record<number, Swara> = {
  1: 'S',
  2: 'R',
  3: 'G',
  4: 'M',
  5: 'P',
  6: 'D',
  7: 'N',
  8: "S'",
};

/**
 * Parse swar input string (e.g., "SRGMPDNS") into an array of numbers using Raag mapping
 */
export const parseSwarInputWithRaag = (swarInput: string, raag: RaagConfig): number[] => {
  if (!swarInput || swarInput.trim().length === 0) return [];
  
  const { swaraToNumber } = createSwaraNumberMapping(raag);
  const input = swarInput.trim();
  const numbers: number[] = [];
  
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    
    // Check for S' (higher octave S)
    if (char === 'S' && (input[i + 1] === "'" || input[i + 1] === '`')) {
      const num = swaraToNumber.get("S'" as Swara);
      if (num) numbers.push(num);
      i++; // Skip the next character
      continue;
    }
    
    // Map swar to number using raag mapping
    const swar = char as Swara;
    const num = swaraToNumber.get(swar);
    if (num !== undefined) {
      numbers.push(num);
    }
  }
  
  return numbers;
};

/**
 * Parse array of swaras into numbers using Raag mapping
 */
export const parseSwarasWithRaag = (swaras: Swara[], raag: RaagConfig): number[] => {
  const { swaraToNumber } = createSwaraNumberMapping(raag);
  return swaras
    .filter(swar => swar && swar.trim().length > 0)
    .map(swar => swaraToNumber.get(swar.trim() as Swara))
    .filter((num): num is number => num !== undefined);
};

/**
 * Parse swar input string (e.g., "SRGMPDNS") into an array of numbers (legacy function)
 */
export const parseSwarInput = (swarInput: string): number[] => {
  if (!swarInput || swarInput.trim().length === 0) return [];
  
  const input = swarInput.trim().toUpperCase();
  const numbers: number[] = [];
  
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    
    // Check for S' (higher octave S)
    if (char === 'S' && (input[i + 1] === "'" || input[i + 1] === '`')) {
      numbers.push(8);
      i++; // Skip the next character
      continue;
    }
    
    // Map single character swar to number
    if (SWAR_TO_NUMBER[char]) {
      numbers.push(SWAR_TO_NUMBER[char]);
    }
  }
  
  return numbers;
};

/**
 * Check if a number is within valid range
 */
const within = (n: number, min: number, max: number): boolean => {
  return n >= min && n <= max;
};

/**
 * Build arohan and avarohan rows from a seed pattern
 */
const buildRowsFromSeed = (
  seed: readonly number[],
  maxDegree: number
): { arohan: number[][]; avarohan: number[][] } => {
  if (seed.length === 0) {
    return { arohan: [], avarohan: [] };
  }

  const offsets = seed.map((n) => n - seed[0]);

  // Generate arohan (ascending) patterns
  const arohan: number[][] = [];
  for (let start = seed[0]; start <= maxDegree; start++) {
    const row = offsets.map((o) => start + o);
    if (row.every((n) => within(n, 1, maxDegree))) {
      arohan.push(row);
    }
  }

  // Generate avarohan (descending) patterns
  const startAvarohan = maxDegree - (seed[0] - 1);
  const avarohan: number[][] = [];
  for (let start = startAvarohan; start >= 1; start--) {
    const row = offsets.map((o) => start - o);
    if (row.every((n) => within(n, 1, maxDegree))) {
      avarohan.push(row);
    }
  }

  return { arohan, avarohan };
};

/**
 * Convert numeric rows to practice grid rows with swaras using Raag mapping
 */
const makePracticeGridRowsWithRaag = (
  sectionId: 'arohan' | 'avarohan',
  baseRows: readonly number[][],
  beatsPerCycle: number,
  maxDegree: number,
  numberToSwara: ReadonlyMap<number, Swara>,
  raagId: string
): GeneratedPatternRow[] => {
  const out: GeneratedPatternRow[] = [];

  for (let idx = 0; idx < baseRows.length; idx++) {
    const base = baseRows[idx];
    const aligned = alignPatternToLength(base, beatsPerCycle);
    
    if (aligned.length !== beatsPerCycle) continue;
    if (!aligned.every((n) => within(n, 1, maxDegree))) continue;

    const swaras = numericToSwaras(aligned, numberToSwara);
    const beats = chunkSwarasIntoBeats(swaras, beatsPerCycle, 1);

    out.push({
      id: `${raagId}-${sectionId}-${idx}`,
      numericBase: base,
      numericAligned: aligned,
      swarasAligned: swaras,
      beats,
    });
  }
  
  return out;
};

/**
 * Generate arohan and avarohan patterns from swar input using Raag-based mapping
 * @param swarInput - Input string like "SRGMPDNS" or array of swaras from first row
 * @param beatsPerCycle - Number of beats per cycle (determines columns)
 * @param raag - Raag configuration to use for swara-to-number mapping
 * @returns Generated patterns with arohan and avarohan rows
 */
export const generatePatternsFromSwar = (
  swarInput: string | Swara[],
  beatsPerCycle: number,
  raag: RaagConfig
): GeneratedPatterns => {
  // Validate beatsPerCycle
  if (!Number.isInteger(beatsPerCycle) || beatsPerCycle < 1) {
    throw new Error(`Beats per cycle must be a positive integer (1, 2, 3, 4, etc.). Got: ${beatsPerCycle}`);
  }

  // Parse swar input to numbers using raag mapping
  const seed = typeof swarInput === 'string' 
    ? parseSwarInputWithRaag(swarInput, raag)
    : parseSwarasWithRaag(swarInput, raag);
  
  if (seed.length < 2) {
    throw new Error(`Please enter at least 2 swars from ${raag.name}. Allowed swars: ${raag.allowedSwaras.join(' ')}`);
  }

  // Get raag-based mapping
  const { numberToSwara, maxDegree } = createSwaraNumberMapping(raag);

  // Check if all seed numbers are valid for this raag
  const bad = seed.find((n) => !within(n, 1, maxDegree));
  if (bad !== undefined) {
    throw new Error(`Invalid swar in sequence for ${raag.name}. Allowed range is 1 to ${maxDegree}.`);
  }

  // Build rows from seed
  const { arohan, avarohan } = buildRowsFromSeed(seed, maxDegree);
  
  // Convert to practice grid rows using raag mapping
  const arohanRows = makePracticeGridRowsWithRaag('arohan', arohan, beatsPerCycle, maxDegree, numberToSwara, raag.id);
  const avarohanRows = makePracticeGridRowsWithRaag('avarohan', avarohan, beatsPerCycle, maxDegree, numberToSwara, raag.id);

  return {
    arohan: arohanRows,
    avarohan: avarohanRows,
  };
};

export interface PatternRowWithSection {
  row: string[];
  section: 'arohan' | 'avarohan';
}

/**
 * Convert generated patterns to note rows format for the modal with section metadata
 * Flattens the beats into a single array of swaras and includes section info
 */
export const patternsToNoteRowsWithSections = (
  patterns: GeneratedPatterns,
  beatsPerCycle: number
): PatternRowWithSection[] => {
  const allRows: PatternRowWithSection[] = [];
  
  // Add arohan rows
  patterns.arohan.forEach((row) => {
    const flatRow: string[] = [];
    row.beats.forEach((beat) => {
      beat.forEach((swar) => {
        flatRow.push(swar);
      });
    });
    if (flatRow.length > 0) {
      allRows.push({ row: flatRow, section: 'arohan' });
    }
  });
  
  // Add avarohan rows
  patterns.avarohan.forEach((row) => {
    const flatRow: string[] = [];
    row.beats.forEach((beat) => {
      beat.forEach((swar) => {
        flatRow.push(swar);
      });
    });
    if (flatRow.length > 0) {
      allRows.push({ row: flatRow, section: 'avarohan' });
    }
  });
  
  return allRows;
};

/**
 * Convert generated patterns to note rows format for the modal
 * Flattens the beats into a single array of swaras (legacy function)
 */
export const patternsToNoteRows = (
  patterns: GeneratedPatterns,
  beatsPerCycle: number
): string[][] => {
  const rowsWithSections = patternsToNoteRowsWithSections(patterns, beatsPerCycle);
  return rowsWithSections.map(item => item.row);
};
