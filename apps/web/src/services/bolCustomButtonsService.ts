import { supabase } from '../config/supabase';

export type BolInstrument = 'tabla' | 'pakhawaj' | 'mridangam';

export interface BolEntry {
  en: string;
  hi: string;
}

export interface CustomBolButton {
  id: string;
  section: 'left' | 'right' | 'both' | 'phrases';
  mainBol: BolEntry;
  additionalBols: BolEntry[];
  description: string;
  isDefaultHidden?: boolean;
  label?: string;
  hand?: 'left' | 'right' | 'both' | 'phrases';
  options?: string[];
}

export async function getCustomBolButtons(
  userId: string,
  instrument: BolInstrument
): Promise<CustomBolButton[]> {
  try {
    const { data, error } = await supabase.from('users').select('preferences').eq('id', userId).single();
    if (error) throw error;
    const customBol = data?.preferences?.customBolButtons;
    const list = customBol?.[instrument];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    console.error('Failed to get custom bol buttons:', e);
    return [];
  }
}

export async function setCustomBolButtons(
  userId: string,
  instrument: BolInstrument,
  buttons: CustomBolButton[]
): Promise<void> {
  try {
    const { data, error } = await supabase.from('users').select('preferences').eq('id', userId).single();
    if (error && error.code !== 'PGRST116') throw error;
    
    const preferences = data?.preferences || {};
    const existing = preferences.customBolButtons || {};
    
    const updatedPrefs = {
      ...preferences,
      customBolButtons: {
        ...existing,
        [instrument]: buttons,
      },
    };

    const { error: updateErr } = await supabase
      .from('users')
      .update({ preferences: updatedPrefs })
      .eq('id', userId);
    if (updateErr) throw updateErr;
  } catch (e) {
    console.error('Failed to save custom bol buttons:', e);
    throw e;
  }
}
