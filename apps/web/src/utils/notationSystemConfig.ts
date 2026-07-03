/**
 * Notation System Configuration
 * 
 * This file contains the configuration for different Indian classical music notation systems.
 * Each system has its own Line types (sections) and Taal options.
 */

export type NotationSystem = 'hindustani_bhatkhande' | 'carnatic' | 'paluskar';

export interface NotationSystemConfig {
  id: NotationSystem;
  name: string;
  displayName: string;
  lineTypes: string[];
  lineTypeToPhraseId: Record<string, string>;
  taalOptions: Array<{
    name: string;
    beats: number;
    displayName: string;
  }>;
}

// Hindustani (Bhatkhande) notation system
export const HINDUSTANI_BHATKHANDE_CONFIG: NotationSystemConfig = {
  id: 'hindustani_bhatkhande',
  name: 'Hindustani: Bhatkhande',
  displayName: 'Hindustani (Bhatkhande)',
  lineTypes: [
    'Aalap',
    'Antara',
    'Jhala',
    'Jor',
    'Manjha',
    'Mukhda',
    'Sthayi',
    'Taan',
    'Tyahi',
  ],
  lineTypeToPhraseId: {
    'Mukhda': 'mukhda1',
    'Antara': 'antara1',
    'Sthayi': 'sthayi1',
    'Manjha': 'manjha',
    'Taan': 'taan1',
    'Tyahi': 'tyahi1',
    'Jor': 'jor1',
    'Jhala': 'jhala1',
    'Aalap': 'aalap1',
  },
  taalOptions: [
    { name: 'Dadra', beats: 6, displayName: 'Dadra — 6 beats (3+3)' },
    { name: 'Rupak', beats: 7, displayName: 'Rupak — 7 beats (3+2+2)' },
    { name: 'Keherwa', beats: 8, displayName: 'Keherwa — 8 beats (4+4)' },
    { name: 'Jhaptaal', beats: 10, displayName: 'Jhaptaal — 10 beats (2+3+2+3)' },
    { name: 'Ektal', beats: 12, displayName: 'Ektal — 12 beats (2+2+2+2+2+2)' },
    { name: 'Jhoomra', beats: 14, displayName: 'Jhoomra — 14 beats (3+4+3+4)' },
    { name: 'Dhamar', beats: 14, displayName: 'Dhamar — 14 beats (5+2+3+4)' },
    { name: 'Teentaal', beats: 16, displayName: 'Teentaal — 16 beats (4+4+4+4)' },
    { name: 'Tilwada', beats: 16, displayName: 'Tilwada — 16 beats (4+4+4+4)' },
  ],
};

// Carnatic notation system
export const CARNATIC_CONFIG: NotationSystemConfig = {
  id: 'carnatic',
  name: 'Carnatic',
  displayName: 'Carnatic',
  lineTypes: [
    'Pallavi',
    'Anupallavi',
    'Charanam',
    'Tillana',
  ],
  lineTypeToPhraseId: {
    'Pallavi': 'pallavi1',
    'Anupallavi': 'anupallavi1',
    'Charanam': 'charanam1',
    'Tillana': 'tillana1',
  },
  taalOptions: [
    { name: 'Adi Taal', beats: 8, displayName: 'Adi Taal — 8 beats (4+2+2)' },
    { name: 'Dhruva', beats: 14, displayName: 'Dhruva — 14 beats (4+2+4+4)' },
    { name: 'Eka Taal', beats: 4, displayName: 'Eka Taal — 4 beats' },
    { name: 'Rupaka', beats: 6, displayName: 'Rupaka — 6 beats (2+4)' },
  ],
};

// Paluskar notation system (same options as Hindustani Bhatkhande)
export const PALUSKAR_CONFIG: NotationSystemConfig = {
  id: 'paluskar',
  name: 'Paluskar',
  displayName: 'Paluskar',
  lineTypes: [
    'Aalap',
    'Antara',
    'Jhala',
    'Jor',
    'Manjha',
    'Mukhda',
    'Sthayi',
    'Taan',
    'Tyahi',
  ],
  lineTypeToPhraseId: {
    'Mukhda': 'mukhda1',
    'Antara': 'antara1',
    'Sthayi': 'sthayi1',
    'Manjha': 'manjha',
    'Taan': 'taan1',
    'Tyahi': 'tyahi1',
    'Jor': 'jor1',
    'Jhala': 'jhala1',
    'Aalap': 'aalap1',
  },
  taalOptions: [
    { name: 'Dadra', beats: 6, displayName: 'Dadra — 6 beats (3+3)' },
    { name: 'Rupak', beats: 7, displayName: 'Rupak — 7 beats (3+2+2)' },
    { name: 'Keherwa', beats: 8, displayName: 'Keherwa — 8 beats (4+4)' },
    { name: 'Jhaptaal', beats: 10, displayName: 'Jhaptaal — 10 beats (2+3+2+3)' },
    { name: 'Ektal', beats: 12, displayName: 'Ektal — 12 beats (2+2+2+2+2+2)' },
    { name: 'Jhoomra', beats: 14, displayName: 'Jhoomra — 14 beats (3+4+3+4)' },
    { name: 'Dhamar', beats: 14, displayName: 'Dhamar — 14 beats (5+2+3+4)' },
    { name: 'Teentaal', beats: 16, displayName: 'Teentaal — 16 beats (4+4+4+4)' },
    { name: 'Tilwada', beats: 16, displayName: 'Tilwada — 16 beats (4+4+4+4)' },
  ],
};

// All notation systems
export const NOTATION_SYSTEMS: Record<NotationSystem, NotationSystemConfig> = {
  hindustani_bhatkhande: HINDUSTANI_BHATKHANDE_CONFIG,
  carnatic: CARNATIC_CONFIG,
  paluskar: PALUSKAR_CONFIG,
};

// Default notation system
export const DEFAULT_NOTATION_SYSTEM: NotationSystem = 'hindustani_bhatkhande';

// Helper functions
export function getNotationSystemConfig(system: NotationSystem): NotationSystemConfig {
  return NOTATION_SYSTEMS[system] || NOTATION_SYSTEMS[DEFAULT_NOTATION_SYSTEM];
}

export function getLineTypesForSystem(system: NotationSystem): string[] {
  const config = getNotationSystemConfig(system);
  return config.lineTypes;
}

export function getTaalOptionsForSystem(system: NotationSystem): NotationSystemConfig['taalOptions'] {
  const config = getNotationSystemConfig(system);
  return config.taalOptions;
}

export function getLineTypeToPhraseIdForSystem(system: NotationSystem): Record<string, string> {
  const config = getNotationSystemConfig(system);
  return config.lineTypeToPhraseId;
}

export function getPhraseIdForLineType(system: NotationSystem, lineType: string): string {
  const config = getNotationSystemConfig(system);
  return config.lineTypeToPhraseId[lineType] || lineType.toLowerCase().replace(/\s+/g, '');
}

// Get all notation system options for dropdown/radio selection
export function getNotationSystemOptions(): Array<{ value: NotationSystem; label: string }> {
  return [
    { value: 'hindustani_bhatkhande', label: 'Hindustani: Bhatkhande' },
    { value: 'carnatic', label: 'Carnatic' },
    { value: 'paluskar', label: 'Paluskar' },
  ];
}
