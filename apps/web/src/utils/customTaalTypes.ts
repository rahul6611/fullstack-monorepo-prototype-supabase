const CUSTOM_TAAL_TYPES_KEY = 'customTaalTypes';

export interface CustomTaal {
  name: string;
  displayName: string;
  beats: number;
}

export function getCustomTaalTypes(): CustomTaal[] {
  try {
    const stored = localStorage.getItem(CUSTOM_TAAL_TYPES_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (error) {
    console.error('Error reading custom taal types:', error);
  }
  return [];
}

/**
 * Parse beats from a taal display name
 * Supports formats like:
 * - "CustomTaal — 12 beats"
 * - "CustomTaal - 12 beats (4+4+4)"
 * - "CustomTaal (12)"
 * - Just a number defaults to that many beats
 */
function parseBeatsFromName(name: string): number {
  // Try to match "X beats" pattern
  const beatsMatch = name.match(/(\d+)\s*beats?/i);
  if (beatsMatch) {
    return parseInt(beatsMatch[1], 10);
  }
  
  // Try to match number in parentheses at the end
  const parenMatch = name.match(/\((\d+)\)\s*$/);
  if (parenMatch) {
    return parseInt(parenMatch[1], 10);
  }
  
  // Default to 16 beats if no pattern found
  return 16;
}

/**
 * Save a custom taal type
 * @param taalInput - Can be just a name or a full display name with beats
 */
export function saveCustomTaalType(taalInput: string): CustomTaal | null {
  if (!taalInput || taalInput.trim() === '') return null;
  
  const trimmed = taalInput.trim();
  const customTaals = getCustomTaalTypes();
  
  // Check if already exists
  if (customTaals.some(t => t.displayName.toLowerCase() === trimmed.toLowerCase())) {
    return customTaals.find(t => t.displayName.toLowerCase() === trimmed.toLowerCase()) || null;
  }
  
  const beats = parseBeatsFromName(trimmed);
  
  // Create display name if not already in expected format
  let displayName = trimmed;
  if (!trimmed.includes('beats') && !trimmed.match(/\(\d+\)\s*$/)) {
    displayName = `${trimmed} — ${beats} beats`;
  }
  
  // Extract simple name (without beats info)
  const name = trimmed.replace(/\s*[—-]\s*\d+\s*beats?.*$/i, '').replace(/\s*\(\d+\)\s*$/, '').trim();
  
  const newTaal: CustomTaal = {
    name: name || trimmed,
    displayName,
    beats,
  };
  
  customTaals.push(newTaal);
  
  try {
    localStorage.setItem(CUSTOM_TAAL_TYPES_KEY, JSON.stringify(customTaals));
  } catch (error) {
    console.error('Error saving custom taal type:', error);
    return null;
  }
  
  return newTaal;
}

export function getCustomTaalDisplayNames(): string[] {
  return getCustomTaalTypes().map(t => t.displayName);
}
