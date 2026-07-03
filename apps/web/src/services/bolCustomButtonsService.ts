import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';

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

const FIELD = 'customBolButtons';

export async function getCustomBolButtons(
  userId: string,
  instrument: BolInstrument
): Promise<CustomBolButton[]> {
  try {
    const userDoc = await getDoc(doc(db, 'users', userId));
    const data = userDoc.data();
    const byInstrument = data?.[FIELD] as Record<BolInstrument, CustomBolButton[]> | undefined;
    const list = byInstrument?.[instrument];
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
    const ref = doc(db, 'users', userId);
    const userDoc = await getDoc(ref);
    const data = userDoc.data() || {};
    const existing = (data[FIELD] as Record<BolInstrument, CustomBolButton[]>) || {};
    await updateDoc(ref, {
      [FIELD]: { ...existing, [instrument]: buttons },
    });
  } catch (e) {
    console.error('Failed to save custom bol buttons:', e);
    throw e;
  }
}
