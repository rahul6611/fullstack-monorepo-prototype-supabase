import { supabase } from '../config/supabase';
import { addGatBandishEntry, DEFAULT_COMPOSITION_DETAIL_TABLE } from './raagService';

const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export interface WesternNotationFile {
  id: string;
  url: string;
  fileName: string;
  fileType: 'image' | 'pdf';
  order: number;
  uploadedAt?: any;
}

export interface WesternItem {
  id: string;
  name: string;
  description?: string;
  heroImage?: string;
  itemType: 'composition' | 'exercise';
  instrument?: string;
  createdBy?: string;
  notationFiles: WesternNotationFile[];
  createdAt?: any;
  updatedAt?: any;
}

const mapWesternItem = (row: any): WesternItem | null => {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    heroImage: row.hero_image,
    itemType: row.item_type_desc === 'exercise' ? 'exercise' : 'composition',
    instrument: row.instrument,
    createdBy: row.created_by,
    notationFiles: row.notation_files || [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const createWesternItem = async (input: {
  name: string;
  description?: string;
  heroImage?: string;
  itemType: 'composition' | 'exercise';
  instrument?: string;
  createdBy?: string;
  notationFiles?: WesternNotationFile[];
}): Promise<string> => {
  const itemId = generateUUID();
  const dbData = {
    id: itemId,
    name: input.name.trim() || 'Untitled',
    description: input.description?.trim() || '',
    hero_image: input.heroImage || '',
    item_type: 'westernItem',
    item_type_desc: input.itemType, // Use custom column to distinguish exercise vs composition
    instrument: input.instrument || '',
    created_by: input.createdBy || '',
    notation_files: input.notationFiles || [],
    detail_table: input.itemType === 'composition' ? DEFAULT_COMPOSITION_DETAIL_TABLE : [],
  };

  const { error } = await (supabase as any).from('music_items').insert(dbData);
  if (error) throw error;

  if (input.itemType === 'composition') {
    try {
      await addGatBandishEntry(itemId, {
        name: input.name.trim() || 'Composition',
        type: 'Composition',
      } as any, 'compositions');
    } catch (err) {
      console.error('Error creating default gat/bandish entry for composition:', err);
    }
  }

  return itemId;
};

export const getWesternItems = async (
  itemType: 'composition' | 'exercise',
  createdBy?: string
): Promise<WesternItem[]> => {
  let query = (supabase as any).from('music_items').select('*').eq('item_type', 'westernItem').eq('item_type_desc', itemType);
  if (createdBy) {
    query = query.eq('created_by', createdBy);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? [])
    .map(mapWesternItem)
    .filter(Boolean)
    .sort((a: any, b: any) => a.name.localeCompare(b.name)) as WesternItem[];
};

export const getWesternItem = async (itemId: string): Promise<WesternItem | null> => {
  const { data, error } = await (supabase as any).from('music_items').select('*').eq('id', itemId).single();
  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }
  return mapWesternItem(data);
};

export const updateWesternItem = async (
  itemId: string,
  updates: Partial<Pick<WesternItem, 'name' | 'description' | 'heroImage' | 'instrument' | 'notationFiles'>>
): Promise<void> => {
  const dbUpdates: any = { id: itemId, updated_at: new Date().toISOString() };
  if (updates.name !== undefined) dbUpdates.name = updates.name;
  if (updates.description !== undefined) dbUpdates.description = updates.description;
  if (updates.heroImage !== undefined) dbUpdates.hero_image = updates.heroImage;
  if (updates.instrument !== undefined) dbUpdates.instrument = updates.instrument;
  if (updates.notationFiles !== undefined) dbUpdates.notation_files = updates.notationFiles;

  const { error } = await (supabase as any).from('music_items').update(dbUpdates).eq('id', itemId);
  if (error) throw error;
};

export const deleteWesternItem = async (itemId: string): Promise<void> => {
  const { error } = await (supabase as any).from('music_items').delete().eq('id', itemId);
  if (error) throw error;
};

export const addNotationFileToWesternItem = async (
  itemId: string,
  notationFile: Omit<WesternNotationFile, 'id' | 'order'>
): Promise<void> => {
  const item = await getWesternItem(itemId);
  if (!item) throw new Error('Item not found');

  const newFile: WesternNotationFile = {
    ...notationFile,
    id: generateUUID(),
    order: item.notationFiles.length + 1,
  };

  const updatedFiles = [...item.notationFiles, newFile];
  await updateWesternItem(itemId, { notationFiles: updatedFiles });
};

export const removeNotationFileFromWesternItem = async (
  itemId: string,
  notationFileId: string
): Promise<void> => {
  const item = await getWesternItem(itemId);
  if (!item) throw new Error('Item not found');

  const updatedFiles = item.notationFiles
    .filter((f) => f.id !== notationFileId)
    .map((f, idx) => ({ ...f, order: idx + 1 }));

  await updateWesternItem(itemId, { notationFiles: updatedFiles });
};
