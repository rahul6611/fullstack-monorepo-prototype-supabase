/**
 * User preferences for which bol/taal buttons are visible in percussion notation UIs.
 * Stored in localStorage per instrument.
 */

const STORAGE_PREFIX = 'bolVisibility_';

export type BolInstrument = 'tabla' | 'pakhawaj' | 'mridangam';

export function getBolVisibility(instrument: BolInstrument): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + instrument);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function setBolVisibility(instrument: BolInstrument, prefs: Record<string, boolean>): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + instrument, JSON.stringify(prefs));
  } catch (e) {
    console.error('Failed to save bol visibility:', e);
  }
}

export function isBolVisible(instrument: BolInstrument, groupId: string, defaultVisible = true): boolean {
  const prefs = getBolVisibility(instrument);
  if (groupId in prefs) return !!prefs[groupId];
  return defaultVisible;
}

export function setBolVisible(instrument: BolInstrument, groupId: string, visible: boolean): void {
  const prefs = getBolVisibility(instrument);
  prefs[groupId] = visible;
  setBolVisibility(instrument, prefs);
}
