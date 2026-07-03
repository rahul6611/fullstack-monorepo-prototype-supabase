import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
} from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../config/firebase';
import { addGatBandishEntry, DEFAULT_COMPOSITION_DETAIL_TABLE } from './raagService';

export interface WesternNotationFile {
  id: string;
  url: string;
  fileName: string;
  /** 'image' | 'pdf' */
  fileType: 'image' | 'pdf';
  order: number;
  uploadedAt?: any;
}

export interface WesternItem {
  id: string;
  name: string;
  description?: string;
  heroImage?: string;
  /** 'composition' | 'exercise' */
  itemType: 'composition' | 'exercise';
  instrument?: string;
  createdBy?: string;
  notationFiles: WesternNotationFile[];
  createdAt?: any;
  updatedAt?: any;
}

const COLLECTION_NAME = 'compositions';

/**
 * Create a new western composition or exercise
 */
export const createWesternItem = async (input: {
  name: string;
  description?: string;
  heroImage?: string;
  itemType: 'composition' | 'exercise';
  instrument?: string;
  createdBy?: string;
  notationFiles?: WesternNotationFile[];
}): Promise<string> => {
  const itemId = uuidv4();
  const itemRef = doc(db, COLLECTION_NAME, itemId);

  const itemData: WesternItem = {
    id: itemId,
    name: input.name.trim() || 'Untitled',
    description: input.description?.trim() || '',
    heroImage: input.heroImage || '',
    itemType: input.itemType,
    instrument: input.instrument || '',
    createdBy: input.createdBy || '',
    notationFiles: input.notationFiles || [],
  };

  await setDoc(itemRef, {
    ...itemData,
    detailTable: input.itemType === 'composition' ? DEFAULT_COMPOSITION_DETAIL_TABLE : [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (input.itemType === 'composition') {
    try {
      await addGatBandishEntry(itemId, {
        name: input.name.trim() || 'Composition',
        type: 'Composition',
      }, 'compositions');
    } catch (err) {
      console.error('Error creating default gat/bandish entry for composition:', err);
    }
  }

  return itemId;
};

/**
 * Get all western items of a specific type for a user
 */
export const getWesternItems = async (
  itemType: 'composition' | 'exercise',
  createdBy?: string,
): Promise<WesternItem[]> => {
  const colRef = collection(db, COLLECTION_NAME);
  const snapshot = await getDocs(colRef);
  const items = snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<WesternItem, 'id'>),
  })) as WesternItem[];

  return items
    .filter((it) => {
      const typeMatch = it.itemType === itemType;
      const userMatch = createdBy ? it.createdBy === createdBy : true;
      return typeMatch && userMatch;
    })
    .sort((a, b) => a.name.localeCompare(b.name));
};

/**
 * Get a single western item
 */
export const getWesternItem = async (itemId: string): Promise<WesternItem | null> => {
  const ref = doc(db, COLLECTION_NAME, itemId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<WesternItem, 'id'>) };
};

/**
 * Update a western item
 */
export const updateWesternItem = async (
  itemId: string,
  updates: Partial<Pick<WesternItem, 'name' | 'description' | 'heroImage' | 'instrument' | 'notationFiles'>>,
): Promise<void> => {
  const ref = doc(db, COLLECTION_NAME, itemId);
  const updateData: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.name !== undefined) updateData.name = updates.name;
  if (updates.description !== undefined) updateData.description = updates.description;
  if (updates.heroImage !== undefined) updateData.heroImage = updates.heroImage;
  if (updates.instrument !== undefined) updateData.instrument = updates.instrument;
  if (updates.notationFiles !== undefined) updateData.notationFiles = updates.notationFiles;

  await updateDoc(ref, updateData);
};

/**
 * Delete a western item
 */
export const deleteWesternItem = async (itemId: string): Promise<void> => {
  const ref = doc(db, COLLECTION_NAME, itemId);
  await deleteDoc(ref);
};

/**
 * Add a notation file to a western item
 */
export const addNotationFileToWesternItem = async (
  itemId: string,
  notationFile: Omit<WesternNotationFile, 'id' | 'order'>,
): Promise<void> => {
  const item = await getWesternItem(itemId);
  if (!item) throw new Error('Item not found');

  const newFile: WesternNotationFile = {
    ...notationFile,
    id: uuidv4(),
    order: item.notationFiles.length + 1,
  };

  const updatedFiles = [...item.notationFiles, newFile];
  await updateWesternItem(itemId, { notationFiles: updatedFiles });
};

/**
 * Remove a notation file from a western item
 */
export const removeNotationFileFromWesternItem = async (
  itemId: string,
  notationFileId: string,
): Promise<void> => {
  const item = await getWesternItem(itemId);
  if (!item) throw new Error('Item not found');

  const updatedFiles = item.notationFiles
    .filter((f) => f.id !== notationFileId)
    .map((f, idx) => ({ ...f, order: idx + 1 }));

  await updateWesternItem(itemId, { notationFiles: updatedFiles });
};
