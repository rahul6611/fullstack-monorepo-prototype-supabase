import { Platform } from 'react-native';
import { supabase } from '../config/supabase';
import { localDb } from '../sqliteDb';
import { queueOfflineOperation, subscribeToTable } from '../sqliteSync';
import type { MusicItemType } from '../types/database';
import { parseSocialVideo } from '@music-app/utils';

const COL_TO_TYPE: Record<string, MusicItemType> = {
  raags: 'raag',
  songs: 'song',
  taals: 'taal',
  laya: 'laya',
  tihai: 'tihai',
  compositions: 'composition',
  westernItems: 'westernItem',
};

const toItemType = (collectionName: string): MusicItemType =>
  COL_TO_TYPE[collectionName] ?? ('raag' as MusicItemType);

export type RaagDetailTableRow = {
  feature: string;
  detail: string;
  notes: string;
};

export interface RaagUploadItem {
  id?: string;
  type: 'audio' | 'video' | 'image' | 'youtube' | 'pdf';
  url: string;
  title?: string;
  notes: string;
  youtubeId?: string;
  fileName?: string;
  uploadedBy?: string;
  uploadedByName?: string;
  fileSize?: number;
  uploadedAt?: any;
}

export interface RaagNotationEntry {
  id?: string;
  notationData: any;
  createdAt?: any;
}

export interface GatBandishEntry {
  id?: string;
  type: string;
  name: string;
  taal?: string;
  laya?: string;
  prasang?: string;
  audioUrl?: string;
  audioFileName?: string;
  createdAt?: any;
}

export type GatBandishMediaType = 'audio' | 'video' | 'youtube' | 'image' | 'pdf';

export interface GatBandishMediaItem {
  id?: string;
  type: GatBandishMediaType;
  url: string;
  youtubeId?: string;
  fileName?: string;
  title?: string;
  notes?: string;
  createdAt?: any;
  uploadedBy?: string;
  uploadedByName?: string;
  fileSize?: number;
  uploadedAt?: any;
}

export interface RaagData {
  id: string;
  name: string;
  description?: string;
  heroImage?: string;
  detailTable?: RaagDetailTableRow[];
  uploads?: RaagUploadItem[];
  notationEntries?: RaagNotationEntry[];
  gatBandishEntries?: GatBandishEntry[];
  musicSubStyleTypes?: string[];
  isSystemDefault?: boolean;
  createdBy?: string;
  sourceRaagId?: string;
  mainNotationId?: string;
}

export const DEFAULT_RAAG_DETAIL_TABLE: RaagDetailTableRow[] = [
  { feature: "Jati", detail: "", notes: "" },
  { feature: "Arohan / Avrohan", detail: "", notes: "" },
  { feature: "Pakad", detail: "", notes: "" },
  { feature: "Vadi / Samvadi", detail: "", notes: "" },
  { feature: "Nyas", detail: "", notes: "" },
  { feature: "Varjit", detail: "", notes: "" },
  { feature: "Saptak", detail: "", notes: "" },
  { feature: "Poorvang / Uttarang", detail: "", notes: "" },
  { feature: "Thaat", detail: "", notes: "" },
  { feature: "Bhav / Ras", detail: "", notes: "" },
  { feature: "Samay", detail: "", notes: "" },
  { feature: "Nearby Raag", detail: "", notes: "" },
  { feature: "Raagang / Chalan", detail: "", notes: "" },
  { feature: "Additional Notes", detail: "", notes: "" },
];

export const DEFAULT_SONG_DETAIL_TABLE: RaagDetailTableRow[] = [
  { feature: "Film Name", detail: "", notes: "" },
  { feature: "Composer", detail: "", notes: "" },
  { feature: "Singer", detail: "", notes: "" },
  { feature: "Year", detail: "", notes: "" },
  { feature: "Additional Notes", detail: "", notes: "" },
];

export const DEFAULT_TAAL_DETAIL_TABLE: RaagDetailTableRow[] = [
  { feature: "Matra", detail: "", notes: "" },
  { feature: "Vibhag", detail: "", notes: "" },
  { feature: "Tali", detail: "", notes: "" },
  { feature: "Khali", detail: "", notes: "" },
  { feature: "Theka", detail: "", notes: "" },
  { feature: "Additional Notes", detail: "", notes: "" },
];

export const DEFAULT_COMPOSITION_DETAIL_TABLE: RaagDetailTableRow[] = [
  { feature: "Composer", detail: "", notes: "" },
  { feature: "Arranger", detail: "", notes: "" },
  { feature: "Key", detail: "", notes: "" },
  { feature: "Tempo", detail: "", notes: "" },
  { feature: "Time Signature", detail: "", notes: "" },
  { feature: "Additional Notes", detail: "", notes: "" },
];

const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const mapMusicItem = (row: any): RaagData | null => {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    heroImage: row.hero_image,
    detailTable: row.detail_table,
    isSystemDefault: row.is_system_default,
    createdBy: row.created_by,
    sourceRaagId: row.source_item_id,
    musicSubStyleTypes: row.music_sub_style_types || [],
    mainNotationId: row.main_notation_id,
  };
};

const mapUploadItem = (row: any): RaagUploadItem => {
  return {
    id: row.id,
    type: row.upload_type_enum,
    url: row.url,
    title: row.title,
    notes: row.notes,
    youtubeId: row.youtube_id,
    fileName: row.file_name,
    uploadedBy: row.uploaded_by,
    uploadedByName: row.uploaded_by_name,
    fileSize: row.file_size,
    uploadedAt: row.created_at,
  };
};

const mapGatBandishEntry = (row: any): GatBandishEntry => {
  return {
    id: row.id,
    type: row.type,
    name: row.name,
    taal: row.taal,
    laya: row.laya,
    prasang: row.prasang,
    audioUrl: row.audio_url,
    audioFileName: row.audio_file_name,
    createdAt: row.created_at,
  };
};

export const getRaagData = async (raagId: string, collectionName: string = 'raags'): Promise<RaagData | null> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase.from('music_items').select('*').eq('id', raagId).single();
    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }
    return mapMusicItem(data);
  } else {
    const row = await localDb.get('music_items', raagId);
    return mapMusicItem(row);
  }
};

export const saveRaagDetailTable = async (
  raagId: string,
  tableRows: RaagDetailTableRow[],
  collectionName: string = 'raags'
): Promise<void> => {
  const itemType = toItemType(collectionName);
  const dbUpdates = {
    id: raagId,
    detail_table: tableRows,
    item_type: itemType,
    updated_at: new Date().toISOString(),
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('music_items').upsert(dbUpdates);
    if (error) throw error;
  } else {
    await localDb.insert('music_items', dbUpdates);
    await queueOfflineOperation('music_items', 'UPDATE', raagId, dbUpdates);
  }
};

export const initializeRaagData = async (raagData: RaagData, collectionName: string = 'raags'): Promise<void> => {
  const itemType = toItemType(collectionName);
  const dbData = {
    id: raagData.id,
    name: raagData.name,
    description: raagData.description || '',
    hero_image: raagData.heroImage || '',
    detail_table: raagData.detailTable || [],
    item_type: itemType,
    is_system_default: raagData.isSystemDefault || false,
    created_by: raagData.createdBy || null,
    music_sub_style_types: raagData.musicSubStyleTypes || [],
    main_notation_id: raagData.mainNotationId || null,
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('music_items').upsert(dbData);
    if (error) throw error;
  } else {
    await localDb.insert('music_items', dbData);
    await queueOfflineOperation('music_items', 'INSERT', raagData.id, dbData);
  }
};

export const createRaag = async (
  name: string,
  description?: string,
  heroImage?: string,
  extra?: Partial<Pick<RaagData, 'musicSubStyleTypes' | 'isSystemDefault' | 'createdBy'>>,
  collectionName: string = 'raags'
): Promise<string> => {
  const raagId = generateUUID();
  const itemType = toItemType(collectionName);
  const detailTable =
    collectionName === 'songs'
      ? DEFAULT_SONG_DETAIL_TABLE
      : collectionName === 'taals'
      ? DEFAULT_TAAL_DETAIL_TABLE
      : collectionName === 'compositions'
      ? DEFAULT_COMPOSITION_DETAIL_TABLE
      : DEFAULT_RAAG_DETAIL_TABLE;

  const dbData = {
    id: raagId,
    name: name,
    description: description || '',
    hero_image: heroImage || '',
    detail_table: detailTable,
    item_type: itemType,
    is_system_default: extra?.isSystemDefault || false,
    created_by: extra?.createdBy || null,
    music_sub_style_types: extra?.musicSubStyleTypes || [],
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('music_items').insert(dbData);
    if (error) throw error;
  } else {
    await localDb.insert('music_items', dbData);
    await queueOfflineOperation('music_items', 'INSERT', raagId, dbData);
  }
  return raagId;
};

export const updateRaagInfo = async (
  raagId: string,
  name?: string,
  heroImage?: string,
  description?: string,
  collectionName: string = 'raags'
): Promise<void> => {
  const dbUpdates: any = { id: raagId, updated_at: new Date().toISOString() };
  if (name !== undefined) dbUpdates.name = name;
  if (heroImage !== undefined) dbUpdates.hero_image = heroImage;
  if (description !== undefined) dbUpdates.description = description;

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('music_items').update(dbUpdates).eq('id', raagId);
    if (error) throw error;
  } else {
    await localDb.update('music_items', dbUpdates, raagId);
    await queueOfflineOperation('music_items', 'UPDATE', raagId, dbUpdates);
  }
};

export const getAllRaags = async (collectionName: string = 'raags', userId?: string): Promise<RaagData[]> => {
  const type = toItemType(collectionName);
  if (Platform.OS === 'web') {
    let q = supabase.from('music_items').select('*').eq('item_type', type).order('name', { ascending: true });
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map(mapMusicItem).filter(Boolean) as RaagData[];
  } else {
    const rows = await localDb.list('music_items', 'item_type = ?', [type], 'name ASC');
    return rows.map(mapMusicItem).filter(Boolean) as RaagData[];
  }
};

export const duplicateRaag = async (
  sourceRaagId: string,
  newOwnerUserId: string,
  collectionName: string = 'raags'
): Promise<string> => {
  const source = await getRaagData(sourceRaagId, collectionName);
  if (!source) throw new Error(`Source ${collectionName.slice(0, -1)} does not exist`);

  const newRaagId = generateUUID();
  const newRaagData: RaagData = {
    ...source,
    id: newRaagId,
    name: source.name ? `${source.name} (Copy)` : 'Item (Copy)',
    isSystemDefault: false,
    createdBy: newOwnerUserId,
    sourceRaagId: sourceRaagId,
  };

  await initializeRaagData(newRaagData, collectionName);

  // Copy subcollections: uploads, notations, gatBandish
  if (Platform.OS === 'web') {
    // Copy uploads
    const { data: uploads } = await supabase.from('music_item_uploads').select('*').eq('music_item_id', sourceRaagId);
    if (uploads) {
      const newUploads = uploads.map((u) => {
        const { id: _, created_at: __, updated_at: ___, ...rest } = u;
        return { ...rest, id: generateUUID(), music_item_id: newRaagId };
      });
      if (newUploads.length) await supabase.from('music_item_uploads').insert(newUploads);
    }

    // Copy notations
    const { data: notations } = await supabase.from('music_item_notations').select('*').eq('music_item_id', sourceRaagId);
    if (notations) {
      const newNotations = notations.map((n) => {
        const { id: _, created_at: __, updated_at: ___, ...rest } = n;
        return { ...rest, id: generateUUID(), music_item_id: newRaagId };
      });
      if (newNotations.length) await supabase.from('music_item_notations').insert(newNotations);
    }

    // Copy gatBandish
    const { data: entries } = await supabase.from('gat_bandish_entries').select('*').eq('music_item_id', sourceRaagId);
    if (entries) {
      const newEntries = entries.map((e) => {
        const { id: _, created_at: __, updated_at: ___, ...rest } = e;
        return { ...rest, id: generateUUID(), music_item_id: newRaagId };
      });
      if (newEntries.length) await supabase.from('gat_bandish_entries').insert(newEntries);
    }
  } else {
    // On Mobile: SQLite
    const uploads = await localDb.list('music_item_uploads', 'music_item_id = ?', [sourceRaagId]);
    for (const u of uploads) {
      const newUploadId = generateUUID();
      const newU = { ...u, id: newUploadId, music_item_id: newRaagId };
      await localDb.insert('music_item_uploads', newU);
      await queueOfflineOperation('music_item_uploads', 'INSERT', newUploadId, newU);
    }

    const notations = await localDb.list('music_item_notations', 'music_item_id = ?', [sourceRaagId]);
    for (const n of notations) {
      const newNotationId = generateUUID();
      const newN = { ...n, id: newNotationId, music_item_id: newRaagId };
      await localDb.insert('music_item_notations', newN);
      await queueOfflineOperation('music_item_notations', 'INSERT', newNotationId, newN);
    }

    const entries = await localDb.list('gat_bandish_entries', 'music_item_id = ?', [sourceRaagId]);
    for (const e of entries) {
      const newEntryId = generateUUID();
      const newE = { ...e, id: newEntryId, music_item_id: newRaagId };
      await localDb.insert('gat_bandish_entries', newE);
      await queueOfflineOperation('gat_bandish_entries', 'INSERT', newEntryId, newE);
    }
  }

  return newRaagId;
};

export const updateDetailTableCell = async (
  raagId: string,
  rowIndex: number,
  field: 'detail' | 'notes',
  value: string,
  collectionName: string = 'raags'
): Promise<void> => {
  const raag = await getRaagData(raagId, collectionName);
  if (!raag) throw new Error('Raag document does not exist');

  const detailTable = [...(raag.detailTable || [])];
  if (rowIndex >= 0 && rowIndex < detailTable.length) {
    detailTable[rowIndex][field] = value;
    await saveRaagDetailTable(raagId, detailTable, collectionName);
  }
};

export const addRaagUpload = async (
  raagId: string,
  upload: RaagUploadItem,
  collectionName: string = 'raags'
): Promise<string> => {
  const uploadId = upload.id || generateUUID();
  const dbData = {
    id: uploadId,
    music_item_id: raagId,
    upload_type_enum: upload.type,
    url: upload.url,
    title: upload.title || '',
    notes: upload.notes || '',
    youtube_id: upload.youtubeId || null,
    file_name: upload.fileName || null,
    file_size: upload.fileSize || null,
    uploaded_by: upload.uploadedBy || null,
    uploaded_by_name: upload.uploadedByName || null,
    upload_type: 'Practice',
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('music_item_uploads').insert(dbData);
    if (error) throw error;
  } else {
    await localDb.insert('music_item_uploads', dbData);
    await queueOfflineOperation('music_item_uploads', 'INSERT', uploadId, dbData);
  }
  return uploadId;
};

export const getRaagUploads = async (raagId: string, collectionName: string = 'raags'): Promise<RaagUploadItem[]> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('music_item_uploads')
      .select('*')
      .eq('music_item_id', raagId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapUploadItem);
  } else {
    const rows = await localDb.list('music_item_uploads', 'music_item_id = ?', [raagId], 'created_at DESC');
    return rows.map(mapUploadItem);
  }
};

export const getOrCreateNotationDocId = async (
  raagId: string,
  collectionName: string = 'raags'
): Promise<string> => {
  const raag = await getRaagData(raagId, collectionName);
  if (raag?.mainNotationId) {
    return raag.mainNotationId;
  }

  const notationId = generateUUID();
  const dbUpdates = { id: raagId, main_notation_id: notationId };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('music_items').update(dbUpdates).eq('id', raagId);
    if (error) throw error;
  } else {
    await localDb.update('music_items', dbUpdates, raagId);
    await queueOfflineOperation('music_items', 'UPDATE', raagId, dbUpdates);
  }
  return notationId;
};

export const addRaagNotation = async (
  raagId: string,
  notationData: any,
  options?: { notationDocId?: string; collectionName?: string }
): Promise<string> => {
  const collectionName = options?.collectionName || 'raags';
  const notationDocId = options?.notationDocId || (await getOrCreateNotationDocId(raagId, collectionName));

  let processedNotationData = { ...notationData };
  if (processedNotationData.notationRows && Array.isArray(processedNotationData.notationRows)) {
    processedNotationData.notationRows = [...processedNotationData.notationRows]
      .sort((a: any, b: any) => (a.index || 0) - (b.index || 0))
      .map((row: any, idx: number) => ({
        ...row,
        index: idx,
      }));
  }

  const dbData = {
    id: notationDocId,
    music_item_id: raagId,
    notation_data: processedNotationData,
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('music_item_notations').upsert(dbData);
    if (error) throw error;
  } else {
    await localDb.insert('music_item_notations', dbData);
    await queueOfflineOperation('music_item_notations', 'INSERT', notationDocId, dbData);
  }
  return notationDocId;
};

export const getRaagNotations = async (
  raagId: string,
  collectionName: string = 'raags'
): Promise<RaagNotationEntry[]> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('music_item_notations')
      .select('*')
      .eq('music_item_id', raagId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: row.id,
      notationData: row.notation_data,
      createdAt: row.created_at,
    }));
  } else {
    const rows = await localDb.list('music_item_notations', 'music_item_id = ?', [raagId], 'created_at DESC');
    return rows.map((row) => ({
      id: row.id,
      notationData: row.notation_data,
      createdAt: row.created_at,
    }));
  }
};

export const getGatBandishEntries = async (
  raagId: string,
  collectionName: string = 'raags'
): Promise<GatBandishEntry[]> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('gat_bandish_entries')
      .select('*')
      .eq('music_item_id', raagId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapGatBandishEntry);
  } else {
    const rows = await localDb.list('gat_bandish_entries', 'music_item_id = ?', [raagId], 'created_at DESC');
    return rows.map(mapGatBandishEntry);
  }
};

export const addGatBandishEntry = async (
  raagId: string,
  entry: GatBandishEntry,
  collectionName: string = 'raags'
): Promise<string> => {
  const entryId = entry.id || generateUUID();
  const dbData = {
    id: entryId,
    music_item_id: raagId,
    type: entry.type,
    name: entry.name,
    taal: entry.taal || null,
    laya: entry.laya || null,
    prasang: entry.prasang || null,
    audio_url: entry.audioUrl || null,
    audio_file_name: entry.audioFileName || null,
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('gat_bandish_entries').insert(dbData);
    if (error) throw error;
  } else {
    await localDb.insert('gat_bandish_entries', dbData);
    await queueOfflineOperation('gat_bandish_entries', 'INSERT', entryId, dbData);
  }
  return entryId;
};

export const updateGatBandishEntry = async (
  raagId: string,
  entryId: string,
  entry: Partial<GatBandishEntry>,
  collectionName: string = 'raags'
): Promise<void> => {
  const dbUpdates: any = { id: entryId };
  if (entry.type !== undefined) dbUpdates.type = entry.type;
  if (entry.name !== undefined) dbUpdates.name = entry.name;
  if (entry.taal !== undefined) dbUpdates.taal = entry.taal;
  if (entry.laya !== undefined) dbUpdates.laya = entry.laya;
  if (entry.prasang !== undefined) dbUpdates.prasang = entry.prasang;
  if (entry.audioUrl !== undefined) dbUpdates.audio_url = entry.audioUrl;
  if (entry.audioFileName !== undefined) dbUpdates.audio_file_name = entry.audioFileName;

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('gat_bandish_entries').update(dbUpdates).eq('id', entryId);
    if (error) throw error;
  } else {
    await localDb.update('gat_bandish_entries', dbUpdates, entryId);
    await queueOfflineOperation('gat_bandish_entries', 'UPDATE', entryId, dbUpdates);
  }
};

export const deleteGatBandishEntry = async (
  raagId: string,
  entryId: string,
  collectionName: string = 'raags'
): Promise<void> => {
  if (Platform.OS === 'web') {
    const { error } = await supabase.from('gat_bandish_entries').delete().eq('id', entryId);
    if (error) throw error;
  } else {
    await localDb.delete('gat_bandish_entries', entryId);
    await queueOfflineOperation('gat_bandish_entries', 'DELETE', entryId, null);
  }
};

export const getRaagNotationById = async (
  raagId: string,
  notationId: string,
  collectionName: string = 'raags'
): Promise<RaagNotationEntry | null> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase.from('music_item_notations').select('*').eq('id', notationId).single();
    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }
    return {
      id: data.id,
      notationData: data.notation_data,
      createdAt: data.created_at,
    };
  } else {
    const row = await localDb.get('music_item_notations', notationId);
    if (!row) return null;
    return {
      id: row.id,
      notationData: row.notation_data,
      createdAt: row.created_at,
    };
  }
};

export const getNotationByCompositionEntryId = async (
  compositionId: string,
  raagId?: string,
  collectionName: string = 'raags'
): Promise<any | null> => {
  if (Platform.OS === 'web') {
    // 1. Query by raagId if provided
    if (raagId) {
      const { data } = await supabase
        .from('music_item_notations')
        .select('*')
        .eq('music_item_id', raagId)
        .eq('notation_data->>compositionId', compositionId)
        .limit(1);
      if (data && data.length > 0) {
        return {
          id: data[0].id,
          notationEntry: {
            id: data[0].id,
            notationData: data[0].notation_data,
            createdAt: data[0].created_at,
          },
        };
      }
    }
    // 2. Global query fallback
    const { data, error } = await supabase
      .from('music_item_notations')
      .select('*')
      .eq('notation_data->>compositionId', compositionId)
      .limit(1);
    if (error) throw error;
    if (data && data.length > 0) {
      return {
        id: data[0].id,
        notationEntry: {
          id: data[0].id,
          notationData: data[0].notation_data,
          createdAt: data[0].created_at,
        },
      };
    }
    return null;
  } else {
    // SQLite query
    let rows: any[] = [];
    if (raagId) {
      rows = await localDb.list('music_item_notations', 'music_item_id = ?', [raagId]);
    } else {
      rows = await localDb.list('music_item_notations');
    }
    const match = rows.find((r) => r.notation_data?.compositionId === compositionId);
    if (match) {
      return {
        id: match.id,
        notationEntry: {
          id: match.id,
          notationData: match.notation_data,
          createdAt: match.created_at,
        },
      };
    }
    return null;
  }
};

export const deleteRaag = async (raagId: string, collectionName: string = 'raags'): Promise<void> => {
  if (Platform.OS === 'web') {
    const { error } = await supabase.from('music_items').delete().eq('id', raagId);
    if (error) throw error;
  } else {
    await localDb.delete('music_items', raagId);
    await queueOfflineOperation('music_items', 'DELETE', raagId, null);
  }
};

export const extractYouTubeId = (url: string): string | undefined => {
  const parsed = parseSocialVideo(url);
  return parsed && parsed.type === 'youtube' ? parsed.id : undefined;
};

export const getSocialMediaInfo = (url: string) => {
  return parseSocialVideo(url);
};

export const subscribeToMusicItems = (callback: () => void): (() => void) => {
  if (Platform.OS === 'web') {
    const channel = supabase
      .channel('public:music_items')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'music_items' }, () => {
        callback();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  } else {
    return subscribeToTable('music_items', callback);
  }
};

export const subscribeToMusicItemUploads = (callback: () => void): (() => void) => {
  if (Platform.OS === 'web') {
    const channel = supabase
      .channel('public:music_item_uploads')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'music_item_uploads' }, () => {
        callback();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  } else {
    return subscribeToTable('music_item_uploads', callback);
  }
};
