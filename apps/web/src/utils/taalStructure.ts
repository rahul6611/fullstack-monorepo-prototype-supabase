export interface TaalStructure {
  taali: number[];
  khaali: number[];
}

const TAAL_STRUCTURES: Record<string, TaalStructure> = {
  'ektaal': { taali: [1, 5, 9, 11], khaali: [3, 7] },
  'chautaal': { taali: [1, 5, 9, 11], khaali: [3, 7] },
  'teentaal': { taali: [1, 5, 13], khaali: [9] },
  'rupak': { taali: [4, 6], khaali: [1] },
  'jhaptal': { taali: [1, 3, 8], khaali: [6] },
  'dhamar': { taali: [1, 6, 11], khaali: [8] },
  'deepchandi': { taali: [1, 4, 11], khaali: [8] },
  'tilwada': { taali: [1, 5, 13], khaali: [9] },
  'kaharwa': { taali: [1], khaali: [5] },
  'dadra': { taali: [1], khaali: [4] },
  'matta taal': { taali: [1, 3, 7], khaali: [5] },
  'sultal': { taali: [1, 5, 7], khaali: [3, 9] },
  'shultal': { taali: [1, 5, 7], khaali: [3, 9] },
};

/**
 * Normalizes a taal name for lookup.
 * Example: "Ektal — 12 beats (2+2+2+2+2+2)" -> "ektaal"
 * Example: "Teentaal - 16 beats" -> "teentaal"
 */
const normalizeTaalName = (name: string): string => {
  if (!name) return '';
  let normalized = name.toLowerCase()
    .split(/[—\-\(]/)[0] // Take part before dash, em-dash, or parenthesis
    .replace(/\s/g, '') // Remove all whitespace
    .trim();
  
  // Handle common variants
  if (normalized === 'ektal') normalized = 'ektaal';
  if (normalized === 'chautal') normalized = 'chautaal';
  if (normalized === 'teental') normalized = 'teentaal';
  
  return normalized;
};

export const getTaalStructure = (taalName: string): TaalStructure | null => {
  const normalized = normalizeTaalName(taalName);
  return TAAL_STRUCTURES[normalized] || null;
};

export const getBeatMarker = (beat: number, taalName: string): 'X' | 'O' | null => {
  if (beat <= 0) return null;
  if (beat === 1) return 'X';
  const structure = getTaalStructure(taalName);
  if (!structure) return null;
  if (structure.taali.includes(beat)) return 'X';
  if (structure.khaali.includes(beat)) return 'O';
  return null;
};
