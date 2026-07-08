import { supabase } from '../config/supabase';
import type {
  MusicItemRow,
  MusicItemUploadRow,
  MusicItemNotationRow,
  GatBandishEntryRow,
  GatBandishMediaRow,
  DetailTableRow,
  NotationData,
  MusicItemType,
} from '../types/database';

// ─── Collection name → item_type mapping ─────────────────────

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

// ─── Re-export types matching Firebase interface ──────────────

export type RaagDetailTableRow = DetailTableRow;
export type RaagNotationEntry = MusicItemNotationRow & { notationData: NotationData };
export type GatBandishMediaType = 'audio' | 'video' | 'youtube' | 'facebook' | 'instagram' | 'tiktok' | 'image' | 'pdf';

export interface GatBandishMediaItem {
  id?: string;
  gatBandishId?: string;
  uploadType?: string;
  url: string;
  youtubeId?: string;
  fileName?: string;
  title?: string;
  notes?: string;
  fileSize?: number;
  uploadedBy?: string;
  uploadedByName?: string;
  likes?: Record<string, boolean>;
  likesCount?: number;
  commentsCount?: number;
  createdAt?: string;
  type?: string;
  parentCategoryId?: string;
  uploadedAt?: any;
}

export const mapGatBandishMediaRow = (row: any): GatBandishMediaItem | null => {
  if (!row) return null;
  return {
    id: row.id,
    gatBandishId: row.gat_bandish_id,
    uploadType: row.upload_type || '',
    type: row.upload_type || 'media',
    url: row.url || '',
    youtubeId: row.youtube_id,
    fileName: row.file_name,
    title: row.title,
    notes: row.notes,
    fileSize: row.file_size,
    uploadedBy: row.uploaded_by,
    uploadedByName: row.uploaded_by_name,
    likes: typeof row.likes === 'string' ? JSON.parse(row.likes) : row.likes || {},
    likesCount: row.likes_count || 0,
    commentsCount: row.comments_count || 0,
    createdAt: row.created_at,
    parentCategoryId: row.parent_category_id || row.gat_bandish_id,
    uploadedAt: row.created_at,
  };
};

export interface RaagUploadItem {
  id?: string;
  type: string;
  url: string;
  title?: string;
  notes: string;
  youtubeId?: string;
  fileName?: string;
  uploadedBy?: string;
  uploadedByName?: string;
  fileSize?: number;
  uploadedAt?: any;
  parentCategoryId?: string;
  likes?: Record<string, boolean>;
  likesCount?: number;
  commentsCount?: number;
  uploadType?: string;
}

export const mapUploadRowToUploadItem = (row: any): RaagUploadItem | null => {
  if (!row) return null;
  return {
    id: row.id,
    type: row.upload_type_enum || '',
    uploadType: row.upload_type_enum || '',
    url: row.url || '',
    title: row.title,
    notes: row.notes || '',
    youtubeId: row.youtube_id,
    fileName: row.file_name,
    uploadedBy: row.uploaded_by,
    uploadedByName: row.uploaded_by_name,
    fileSize: row.file_size,
    uploadedAt: row.created_at,
    parentCategoryId: row.parent_category_id,
    likes: typeof row.likes === 'string' ? JSON.parse(row.likes) : row.likes || {},
    likesCount: row.likes_count || 0,
    commentsCount: row.comments_count || 0,
  };
};

export interface GatBandishEntry {
  id: string;
  musicItemId: string;
  type: string;
  name: string;
  taal?: string;
  laya?: string;
  prasang?: string;
  audioUrl?: string;
  audioFileName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export const mapGatBandishEntryRow = (row: any): GatBandishEntry | null => {
  if (!row) return null;
  return {
    id: row.id,
    musicItemId: row.music_item_id,
    type: row.type || '',
    name: row.name || '',
    taal: row.taal || '',
    laya: row.laya || '',
    prasang: row.prasang || '',
    audioUrl: row.audio_url || '',
    audioFileName: row.audio_file_name || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export interface RaagData {
  id: string;
  name: string;
  description?: string;
  heroImage?: string;
  detailTable?: DetailTableRow[];
  isSystemDefault?: boolean;
  createdBy?: string;
  sourceRaagId?: string;
  musicSubStyleTypes?: string[];
  mainNotationId?: string;
  uploads?: RaagUploadItem[];
  notationEntries?: RaagNotationEntry[];
}

// Default detail tables
export const DEFAULT_RAAG_DETAIL_TABLE: DetailTableRow[] = [
  { feature: 'Jati', detail: '', notes: '' },
  { feature: 'Arohan / Avrohan', detail: '', notes: '' },
  { feature: 'Pakad', detail: '', notes: '' },
  { feature: 'Vadi / Samvadi', detail: '', notes: '' },
  { feature: 'Nyas', detail: '', notes: '' },
  { feature: 'Varjit', detail: '', notes: '' },
  { feature: 'Saptak', detail: '', notes: '' },
  { feature: 'Poorvang / Uttarang', detail: '', notes: '' },
  { feature: 'Thaat', detail: '', notes: '' },
  { feature: 'Bhav / Ras', detail: '', notes: '' },
  { feature: 'Samay', detail: '', notes: '' },
  { feature: 'Nearby Raag', detail: '', notes: '' },
  { feature: 'Raagang / Chalan', detail: '', notes: '' },
  { feature: 'Additional Notes', detail: '', notes: '' },
];

export const DEFAULT_SONG_DETAIL_TABLE: DetailTableRow[] = [
  { feature: 'Film Name', detail: '', notes: '' },
  { feature: 'Composer', detail: '', notes: '' },
  { feature: 'Singer', detail: '', notes: '' },
  { feature: 'Year', detail: '', notes: '' },
  { feature: 'Additional Notes', detail: '', notes: '' },
];

export const DEFAULT_TAAL_DETAIL_TABLE: DetailTableRow[] = [
  { feature: 'Matra', detail: '', notes: '' },
  { feature: 'Vibhag', detail: '', notes: '' },
  { feature: 'Tali', detail: '', notes: '' },
  { feature: 'Khali', detail: '', notes: '' },
  { feature: 'Theka', detail: '', notes: '' },
  { feature: 'Additional Notes', detail: '', notes: '' },
];

export const DEFAULT_COMPOSITION_DETAIL_TABLE: DetailTableRow[] = [
  { feature: 'Composer', detail: '', notes: '' },
  { feature: 'Arranger', detail: '', notes: '' },
  { feature: 'Key', detail: '', notes: '' },
  { feature: 'Tempo', detail: '', notes: '' },
  { feature: 'Time Signature', detail: '', notes: '' },
  { feature: 'Additional Notes', detail: '', notes: '' },
];

const getDefaultDetailTable = (collectionName: string): DetailTableRow[] => {
  if (collectionName === 'songs') return DEFAULT_SONG_DETAIL_TABLE;
  if (collectionName === 'taals') return DEFAULT_TAAL_DETAIL_TABLE;
  if (collectionName === 'compositions') return DEFAULT_COMPOSITION_DETAIL_TABLE;
  return DEFAULT_RAAG_DETAIL_TABLE;
};

// ─── CRUD: Music Items ────────────────────────────────────────


export const mapMusicItemRowToRaagData = (row: any): RaagData | null => {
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
    musicSubStyleTypes: row.music_sub_style_types,
    mainNotationId: row.main_notation_id,
  };
};


export const getRaagData = async (
  raagId: string,
  collectionName: string = 'raags',
): Promise<RaagData | null> => {
  const { data, error } = await supabase
    .from('music_items')
    .select('*')
    .eq('id', raagId)
    .eq('item_type', toItemType(collectionName))
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    console.error(`Error getting data from ${collectionName}:`, error);
    throw error;
  }

  return mapMusicItemRowToRaagData(data);
};


export const getAllRaags = async (collectionName: string = 'raags'): Promise<RaagData[]> => {
  const { data, error } = await supabase
    .from('music_items')
    .select('*')
    .eq('item_type', toItemType(collectionName))
    .order('name', { ascending: true });

  if (error) {
    console.error(`Error getting items from ${collectionName}:`, error);
    throw error;
  }

  return (data ?? []).map(mapMusicItemRowToRaagData).filter(Boolean) as RaagData[];
};


export const createRaag = async (
  name: string,
  description?: string,
  heroImage?: string,
  extra?: { musicSubStyleTypes?: string[]; isSystemDefault?: boolean; createdBy?: string },
  collectionName: string = 'raags',
): Promise<string> => {
  const itemType = toItemType(collectionName);

  const { data, error } = await supabase
    .from('music_items')
    .insert({
      item_type: itemType,
      name,
      description: description ?? '',
      hero_image: heroImage ?? '',
      detail_table: getDefaultDetailTable(collectionName),
      is_system_default: extra?.isSystemDefault ?? false,
      created_by: extra?.createdBy ?? null,
      music_sub_style_types: extra?.musicSubStyleTypes ?? [],
    })
    .select('id')
    .single();

  if (error) {
    console.error(`Error creating item in ${collectionName}:`, error);
    throw error;
  }
  return data.id;
};

export const updateRaagInfo = async (
  raagId: string,
  name?: string,
  heroImage?: string,
  description?: string,
  _collectionName: string = 'raags',
): Promise<void> => {
  const updateData: Partial<MusicItemRow> = {};
  if (name !== undefined) updateData.name = name;
  if (heroImage !== undefined) updateData.hero_image = heroImage;
  if (description !== undefined) updateData.description = description;

  const { error } = await supabase
    .from('music_items')
    .update(updateData)
    .eq('id', raagId);

  if (error) {
    console.error('Error updating raag info:', error);
    throw error;
  }
};


export const saveRaagDetailTable = async (
  raagId: string,
  tableRows: DetailTableRow[],
  _collectionName: string = 'raags',
): Promise<void> => {
  const { error } = await supabase
    .from('music_items')
    .update({ detail_table: tableRows })
    .eq('id', raagId);

  if (error) {
    console.error('Error saving detail table:', error);
    throw error;
  }
};


export const updateDetailTableCell = async (
  raagId: string,
  rowIndex: number,
  field: 'detail' | 'notes',
  value: string,
  _collectionName: string = 'raags',
): Promise<void> => {
  const { data: item, error: fetchError } = await supabase
    .from('music_items')
    .select('detail_table')
    .eq('id', raagId)
    .single();

  if (fetchError) throw fetchError;

  const table = [...((item?.detail_table as DetailTableRow[]) ?? [])];
  if (rowIndex >= 0 && rowIndex < table.length) {
    table[rowIndex] = { ...table[rowIndex], [field]: value };
  }

  const { error } = await supabase
    .from('music_items')
    .update({ detail_table: table })
    .eq('id', raagId);

  if (error) throw error;
};


export const addDetailTableRow = async (
  raagId: string,
  newRow: DetailTableRow,
  _collectionName: string = 'raags',
): Promise<void> => {
  const { data: item, error: fetchError } = await supabase
    .from('music_items')
    .select('detail_table')
    .eq('id', raagId)
    .single();

  if (fetchError) throw fetchError;

  const table = [...((item?.detail_table as DetailTableRow[]) ?? []), newRow];

  const { error } = await supabase
    .from('music_items')
    .update({ detail_table: table })
    .eq('id', raagId);

  if (error) throw error;
};

export const deleteDetailTableRow = async (
  raagId: string,
  rowIndex: number,
  _collectionName: string = 'raags',
): Promise<void> => {
  const { data: item, error: fetchError } = await supabase
    .from('music_items')
    .select('detail_table')
    .eq('id', raagId)
    .single();

  if (fetchError) throw fetchError;

  const table = ((item?.detail_table as DetailTableRow[]) ?? []).filter(
    (_, i) => i !== rowIndex,
  );

  const { error } = await supabase
    .from('music_items')
    .update({ detail_table: table })
    .eq('id', raagId);

  if (error) throw error;
};

export const duplicateRaag = async (
  sourceRaagId: string,
  newOwnerUserId: string,
  collectionName: string = 'raags',
): Promise<string> => {
  const { data: source, error: srcErr } = await supabase
    .from('music_items')
    .select('*')
    .eq('id', sourceRaagId)
    .single();

  if (srcErr || !source) throw new Error('Source item not found');

  const { id: _id, created_at, updated_at, is_system_default, created_by, source_item_id, ...rest } = source;
  const { data: newItem, error: insertErr } = await supabase
    .from('music_items')
    .insert({
      ...rest,
      name: source.name ? `${source.name} (Copy)` : 'Item (Copy)',
      is_system_default: false,
      created_by: newOwnerUserId,
      source_item_id: sourceRaagId,
    })
    .select('id')
    .single();

  if (insertErr || !newItem) throw insertErr;
  const newId = newItem.id;

  const { data: uploads } = await supabase
    .from('music_item_uploads')
    .select('*')
    .eq('music_item_id', sourceRaagId);

  if (uploads?.length) {
    await supabase.from('music_item_uploads').insert(
      uploads.map(({ id, created_at, updated_at, ...u }) => ({
        ...u,
        music_item_id: newId,
      })),
    );
  }

  const { data: notations } = await supabase
    .from('music_item_notations')
    .select('*')
    .eq('music_item_id', sourceRaagId);

  if (notations?.length) {
    await supabase.from('music_item_notations').insert(
      notations.map(({ id, created_at, updated_at, ...n }) => ({
        ...n,
        music_item_id: newId,
      })),
    );
  }

  return newId;
};


export const deleteRaag = async (
  raagId: string,
  _collectionName: string = 'raags',
): Promise<void> => {
  const { error } = await supabase
    .from('music_items')
    .delete()
    .eq('id', raagId);

  if (error) {
    console.error('Error deleting raag:', error);
    throw error;
  }
};

// ─── Uploads ─────────────────────────────────────────────────

export const addRaagUpload = async (
  raagId: string,
  upload: Omit<RaagUploadItem, 'id'>,
  _collectionName: string = 'raags',
): Promise<string> => {
  const dbData = {
    music_item_id: raagId,
    upload_type_enum: upload.type || upload.uploadType || '',
    url: upload.url,
    title: upload.title || '',
    notes: upload.notes || '',
    youtube_id: upload.youtubeId || null,
    file_name: upload.fileName || null,
    file_size: upload.fileSize || null,
    uploaded_by: upload.uploadedBy || null,
    uploaded_by_name: upload.uploadedByName || null,
    parent_category_id: upload.parentCategoryId || null,
    likes: upload.likes || {},
    likes_count: upload.likesCount || 0,
    comments_count: upload.commentsCount || 0,
  };

  const { data, error } = await supabase
    .from('music_item_uploads')
    .insert(dbData)
    .select('id')
    .single();

  if (error) {
    console.error('Error adding raag upload:', error);
    throw error;
  }

  return data.id;
};


export const getRaagUploads = async (
  raagId: string,
  _collectionName: string = 'raags',
): Promise<RaagUploadItem[]> => {
  const { data, error } = await supabase
    .from('music_item_uploads')
    .select('*')
    .eq('music_item_id', raagId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error getting raag uploads:', error);
    throw error;
  }

  return (data ?? []).map(mapUploadRowToUploadItem).filter(Boolean) as RaagUploadItem[];
};

export const subscribeToRaagUploads = (
  raagId: string,
  onUpdate: (items: RaagUploadItem[]) => void,
  _collectionName: string = 'raags',
): (() => void) => {
  const channel = supabase
    .channel(`music_item_uploads:${raagId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'music_item_uploads',
        filter: `music_item_id=eq.${raagId}`,
      },
      async () => {
        const items = await getRaagUploads(raagId);
        onUpdate(items);
      },
    )
    .subscribe();

  getRaagUploads(raagId).then(onUpdate);

  return () => {
    supabase.removeChannel(channel);
  };
};


export const updateRaagUpload = async (
  _raagId: string,
  uploadId: string,
  updates: Partial<RaagUploadItem>,
  _collectionName: string = 'raags',
): Promise<void> => {
  const dbUpdates: any = {};
  if (updates.type !== undefined) dbUpdates.upload_type_enum = updates.type;
  if (updates.uploadType !== undefined) dbUpdates.upload_type_enum = updates.uploadType;
  if (updates.url !== undefined) dbUpdates.url = updates.url;
  if (updates.title !== undefined) dbUpdates.title = updates.title;
  if (updates.notes !== undefined) dbUpdates.notes = updates.notes;
  if (updates.youtubeId !== undefined) dbUpdates.youtube_id = updates.youtubeId;
  if (updates.fileName !== undefined) dbUpdates.file_name = updates.fileName;
  if (updates.fileSize !== undefined) dbUpdates.file_size = updates.fileSize;
  if (updates.uploadedBy !== undefined) dbUpdates.uploaded_by = updates.uploadedBy;
  if (updates.uploadedByName !== undefined) dbUpdates.uploaded_by_name = updates.uploadedByName;
  if (updates.parentCategoryId !== undefined) dbUpdates.parent_category_id = updates.parentCategoryId;
  if (updates.likes !== undefined) dbUpdates.likes = updates.likes;
  if (updates.likesCount !== undefined) dbUpdates.likes_count = updates.likesCount;
  if (updates.commentsCount !== undefined) dbUpdates.comments_count = updates.commentsCount;

  const { error } = await supabase
    .from('music_item_uploads')
    .update(dbUpdates)
    .eq('id', uploadId);

  if (error) {
    console.error('Error updating raag upload:', error);
    throw error;
  }
};


export const deleteRaagUpload = async (
  _raagId: string,
  uploadId: string,
  _collectionName: string = 'raags',
): Promise<void> => {
  const { error } = await supabase
    .from('music_item_uploads')
    .delete()
    .eq('id', uploadId);

  if (error) {
    console.error('Error deleting raag upload:', error);
    throw error;
  }
};

// ─── Notations ────────────────────────────────────────────────


export const getOrCreateNotationDocId = async (
  raagId: string,
  _collectionName: string = 'raags',
): Promise<string> => {
  const { data: item } = await supabase
    .from('music_items')
    .select('main_notation_id')
    .eq('id', raagId)
    .single();

  if (item?.main_notation_id) return item.main_notation_id;

  const { data: existing } = await supabase
    .from('music_item_notations')
    .select('id')
    .eq('music_item_id', raagId)
    .limit(1)
    .single();

  if (existing?.id) {
    await supabase
      .from('music_items')
      .update({ main_notation_id: existing.id })
      .eq('id', raagId);
    return existing.id;
  }

  const { data: newNotation, error } = await supabase
    .from('music_item_notations')
    .insert({ music_item_id: raagId, notation_data: {} })
    .select('id')
    .single();

  if (error) throw error;

  await supabase
    .from('music_items')
    .update({ main_notation_id: newNotation.id })
    .eq('id', raagId);

  return newNotation.id;
};


export const addRaagNotation = async (
  raagId: string,
  notationData: NotationData,
  options?: { notationDocId?: string; collectionName?: string },
): Promise<string> => {
  const notationDocId =
    options?.notationDocId ??
    (await getOrCreateNotationDocId(raagId, options?.collectionName ?? 'raags'));

  const { data: existing } = await supabase
    .from('music_item_notations')
    .select('id, notation_data')
    .eq('id', notationDocId)
    .single();

  const { notation: _n, ...dataWithoutNotation } = notationData as any;

  if (existing) {
    const existingData = (existing.notation_data as NotationData) ?? {};
    const existingRows = existingData.notationRows ?? [];
    const newRows = dataWithoutNotation.notationRows ?? [];
    const mergedRows = [...existingRows, ...newRows].map((row: any, idx: number) => ({
      ...row,
      index: idx,
    }));

    const merged: NotationData = {
      ...existingData,
      ...dataWithoutNotation,
      sectionLabels: {
        ...(existingData.sectionLabels ?? {}),
        ...(dataWithoutNotation.sectionLabels ?? {}),
      },
      notationRows: mergedRows,
    };

    await supabase
      .from('music_item_notations')
      .update({ notation_data: merged })
      .eq('id', notationDocId);
  } else {
    await supabase.from('music_item_notations').insert({
      id: notationDocId,
      music_item_id: raagId,
      notation_data: dataWithoutNotation,
    });
  }

  return notationDocId;
};

export const mapNotationRowToNotationEntry = (row: any): RaagNotationEntry | null => {
  if (!row) return null;
  return {
    id: row.id,
    music_item_id: row.music_item_id,
    notation_data: row.notation_data,
    created_at: row.created_at,
    updated_at: row.updated_at,
    notationData: row.notation_data as NotationData,
  } as RaagNotationEntry;
};


export const getRaagNotations = async (
  raagId: string,
  _collectionName: string = 'raags',
): Promise<RaagNotationEntry[]> => {
  const { data, error } = await supabase
    .from('music_item_notations')
    .select('*')
    .eq('music_item_id', raagId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error getting raag notations:', error);
    throw error;
  }

  return (data ?? []).map(mapNotationRowToNotationEntry).filter(Boolean) as RaagNotationEntry[];
};


export const getRaagNotationById = async (
  _raagId: string,
  notationId: string,
  _collectionName: string = 'raags',
): Promise<RaagNotationEntry | null> => {
  const { data, error } = await supabase
    .from('music_item_notations')
    .select('*')
    .eq('id', notationId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }

  return mapNotationRowToNotationEntry(data);
};


export const updateRaagNotation = async (
  _raagId: string,
  notationId: string,
  notationData: NotationData,
  _collectionName: string = 'raags',
): Promise<void> => {
  const { notation: _n, ...dataWithoutNotation } = notationData as any;

  const { error } = await supabase
    .from('music_item_notations')
    .update({ notation_data: dataWithoutNotation })
    .eq('id', notationId);

  if (error) throw error;
};


export const deleteRaagNotation = async (
  _raagId: string,
  notationId: string,
  rowIndex?: number,
  _collectionName: string = 'raags',
): Promise<void> => {
  if (rowIndex !== undefined && rowIndex !== null) {
    const { data: existing } = await supabase
      .from('music_item_notations')
      .select('notation_data')
      .eq('id', notationId)
      .single();

    const notData = (existing?.notation_data as NotationData) ?? {};
    const rows = notData.notationRows ?? [];
    const updated = rows
      .filter((_, i) => i !== rowIndex)
      .map((row, i) => ({ ...row, index: i }));

    await supabase
      .from('music_item_notations')
      .update({ notation_data: { ...notData, notationRows: updated } })
      .eq('id', notationId);
    return;
  }

  await supabase.from('music_item_notations').delete().eq('id', notationId);
};

// ─── Gat / Bandish Entries ────────────────────────────────────

export const addGatBandishEntry = async (
  raagId: string,
  entry: Omit<GatBandishEntry, 'id' | 'musicItemId'>,
  _collectionName: string = 'raags',
): Promise<string> => {
  const dbData = {
    music_item_id: raagId,
    type: entry.type || '',
    name: entry.name || '',
    taal: entry.taal || null,
    laya: entry.laya || null,
    prasang: entry.prasang || null,
    audio_url: entry.audioUrl || null,
    audio_file_name: entry.audioFileName || null,
  };

  const { data, error } = await supabase
    .from('gat_bandish_entries')
    .insert(dbData)
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
};

export const getGatBandishEntries = async (
  raagId: string,
  _collectionName: string = 'raags',
): Promise<GatBandishEntry[]> => {
  const { data, error } = await supabase
    .from('gat_bandish_entries')
    .select('*')
    .eq('music_item_id', raagId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map(mapGatBandishEntryRow).filter(Boolean) as GatBandishEntry[];
};

export const updateGatBandishEntry = async (
  _raagId: string,
  entryId: string,
  updates: Partial<GatBandishEntry>,
  _collectionName: string = 'raags',
): Promise<void> => {
  const dbUpdates: any = {};
  if (updates.type !== undefined) dbUpdates.type = updates.type;
  if (updates.name !== undefined) dbUpdates.name = updates.name;
  if (updates.taal !== undefined) dbUpdates.taal = updates.taal;
  if (updates.laya !== undefined) dbUpdates.laya = updates.laya;
  if (updates.prasang !== undefined) dbUpdates.prasang = updates.prasang;
  if (updates.audioUrl !== undefined) dbUpdates.audio_url = updates.audioUrl;
  if (updates.audioFileName !== undefined) dbUpdates.audio_file_name = updates.audioFileName;

  const { error } = await supabase
    .from('gat_bandish_entries')
    .update(dbUpdates)
    .eq('id', entryId);

  if (error) throw error;
};

export const deleteGatBandishEntry = async (
  _raagId: string,
  entryId: string,
  _collectionName: string = 'raags',
): Promise<void> => {
  const { error } = await supabase
    .from('gat_bandish_entries')
    .delete()
    .eq('id', entryId);

  if (error) throw error;
};

// ─── Gat / Bandish Media ──────────────────────────────────────

export const addGatBandishMedia = async (
  _raagId: string,
  gatBandishEntryId: string,
  media: Omit<GatBandishMediaItem, 'id' | 'gatBandishId'>,
  _collectionName: string = 'raags',
): Promise<string> => {
  const dbData = {
    gat_bandish_id: gatBandishEntryId,
    upload_type: media.uploadType || media.type || '',
    url: media.url,
    youtube_id: media.youtubeId || null,
    file_name: media.fileName || null,
    title: media.title || '',
    notes: media.notes || '',
    file_size: media.fileSize || null,
    uploaded_by: media.uploadedBy || null,
    uploaded_by_name: media.uploadedByName || null,
    likes: media.likes || {},
    likes_count: media.likesCount || 0,
    comments_count: media.commentsCount || 0,
  };

  const { data, error } = await supabase
    .from('gat_bandish_media')
    .insert(dbData)
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
};

export const getGatBandishMedia = async (
  _raagId: string,
  gatBandishEntryId: string,
  _collectionName: string = 'raags',
): Promise<GatBandishMediaItem[]> => {
  const { data, error } = await supabase
    .from('gat_bandish_media')
    .select('*')
    .eq('gat_bandish_id', gatBandishEntryId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map(mapGatBandishMediaRow).filter(Boolean) as GatBandishMediaItem[];
};


export const subscribeToGatBandishMedia = (
  _raagId: string,
  gatBandishEntryId: string,
  onUpdate: (items: GatBandishMediaItem[]) => void,
  _collectionName: string = 'raags',
): (() => void) => {
  const channel = supabase
    .channel(`gat_bandish_media:${gatBandishEntryId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'gat_bandish_media',
        filter: `gat_bandish_id=eq.${gatBandishEntryId}`,
      },
      async () => {
        const items = await getGatBandishMedia('', gatBandishEntryId);
        onUpdate(items);
      },
    )
    .subscribe();

  getGatBandishMedia('', gatBandishEntryId).then(onUpdate);

  return () => {
    supabase.removeChannel(channel);
  };
};

export const updateGatBandishMedia = async (
  _raagId: string,
  _gatBandishEntryId: string,
  mediaId: string,
  updates: Partial<GatBandishMediaItem>,
  _collectionName: string = 'raags',
): Promise<void> => {
  const dbUpdates: any = {};
  if (updates.uploadType !== undefined) dbUpdates.upload_type = updates.uploadType;
  if (updates.url !== undefined) dbUpdates.url = updates.url;
  if (updates.youtubeId !== undefined) dbUpdates.youtube_id = updates.youtubeId;
  if (updates.fileName !== undefined) dbUpdates.file_name = updates.fileName;
  if (updates.title !== undefined) dbUpdates.title = updates.title;
  if (updates.notes !== undefined) dbUpdates.notes = updates.notes;
  if (updates.fileSize !== undefined) dbUpdates.file_size = updates.fileSize;
  if (updates.uploadedBy !== undefined) dbUpdates.uploaded_by = updates.uploadedBy;
  if (updates.uploadedByName !== undefined) dbUpdates.uploaded_by_name = updates.uploadedByName;
  if (updates.likes !== undefined) dbUpdates.likes = updates.likes;
  if (updates.likesCount !== undefined) dbUpdates.likes_count = updates.likesCount;
  if (updates.commentsCount !== undefined) dbUpdates.comments_count = updates.commentsCount;

  const { error } = await supabase
    .from('gat_bandish_media')
    .update(dbUpdates)
    .eq('id', mediaId);

  if (error) throw error;
};

export const deleteGatBandishMedia = async (
  _raagId: string,
  _gatBandishEntryId: string,
  mediaId: string,
  _collectionName: string = 'raags',
): Promise<void> => {
  const { error } = await supabase
    .from('gat_bandish_media')
    .delete()
    .eq('id', mediaId);

  if (error) throw error;
};

// ─── Utility: YouTube ID extraction (pure, no Firebase) ───────

export const extractYouTubeId = (url: string): string | null => {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
    /youtube\.com\/watch\?.*v=([^&\n?#]+)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
};

// ─── Missing Supabase Notation & Raag Operations ────────────────

const generateUUID = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'id_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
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
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from('music_items').upsert(dbData);
  if (error) throw error;
};

export const getNotationByCompositionEntryId = async (
  compositionEntryId: string,
): Promise<{
  notationEntry: RaagNotationEntry;
  musicItemId: string;
  musicCollection: 'raags' | 'songs';
} | null> => {
  if (!compositionEntryId?.trim()) return null;
  const notationDocId = `gatBandish_${compositionEntryId}`;
  
  const { data: notation, error } = await supabase
    .from('music_item_notations')
    .select('*, music_items(id, item_type)')
    .eq('id', notationDocId)
    .single();

  if (error || !notation) return null;

  const musicItem = notation.music_items as any;
  const col = musicItem?.item_type === 'song' ? 'songs' : 'raags';

  return {
    notationEntry: mapNotationRowToNotationEntry(notation) as RaagNotationEntry,
    musicItemId: notation.music_item_id,
    musicCollection: col as 'raags' | 'songs',
  };
};

export const duplicateRaagNotation = async (
  raagId: string,
  notationId: string,
  _collectionName: string = 'raags'
): Promise<string> => {
  const { data: source, error: fetchError } = await supabase
    .from('music_item_notations')
    .select('notation_data')
    .eq('id', notationId)
    .single();

  if (fetchError || !source) throw new Error('Source notation not found');

  const newId = `notation_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const { error: insertError } = await supabase
    .from('music_item_notations')
    .insert({
      id: newId,
      music_item_id: raagId,
      notation_data: source.notation_data,
    });

  if (insertError) throw insertError;
  return newId;
};

export const duplicateRaagNotationSection = async (
  _raagId: string,
  notationId: string,
  sectionLabel: string,
  _collectionName: string = 'raags'
): Promise<string> => {
  const { data: existing, error: fetchError } = await supabase
    .from('music_item_notations')
    .select('notation_data')
    .eq('id', notationId)
    .single();

  if (fetchError || !existing) throw new Error('Notation entry does not exist');

  const existingNotationData = (existing.notation_data as NotationData) || {};
  const existingRows = existingNotationData.notationRows || [];

  const newSectionLabel = `${sectionLabel} (Copy)`;

  const rowsToDuplicate = existingRows
    .filter((row: any) => row.sectionLabel === sectionLabel)
    .map((row: any) => ({
      ...row,
      sectionLabel: newSectionLabel,
      entries: row.entries ? row.entries.map((entry: any) => ({ ...entry })) : []
    }));

  const lastRowIndex = existingRows.map((r: any) => r.sectionLabel).lastIndexOf(sectionLabel);

  let newRows = [...existingRows];
  if (lastRowIndex !== -1) {
    newRows.splice(lastRowIndex + 1, 0, ...rowsToDuplicate);
  } else {
    newRows.push(...rowsToDuplicate);
  }

  newRows = newRows.map((row: any, idx: number) => ({
    ...row,
    index: idx
  }));

  const { error: updateError } = await supabase
    .from('music_item_notations')
    .update({
      notation_data: {
        ...existingNotationData,
        notationRows: newRows
      }
    })
    .eq('id', notationId);

  if (updateError) throw updateError;
  return notationId;
};

export const deleteRaagNotationSection = async (
  _raagId: string,
  notationId: string,
  sectionLabel: string,
  _collectionName: string = 'raags'
): Promise<void> => {
  const { data: existing, error: fetchError } = await supabase
    .from('music_item_notations')
    .select('notation_data')
    .eq('id', notationId)
    .single();

  if (fetchError || !existing) throw new Error('Notation entry does not exist');

  const existingNotationData = (existing.notation_data as NotationData) || {};
  const existingRows = existingNotationData.notationRows || [];

  const updatedRows = existingRows
    .filter((row: any) => row.sectionLabel !== sectionLabel)
    .map((row: any, idx: number) => ({
      ...row,
      index: idx
    }));

  const { error: updateError } = await supabase
    .from('music_item_notations')
    .update({
      notation_data: {
        ...existingNotationData,
        notationRows: updatedRows
      }
    })
    .eq('id', notationId);

  if (updateError) throw updateError;
};

export const duplicateRaagNotationPhrase = async (
  _raagId: string,
  notationId: string,
  phraseId: string,
  _collectionName: string = 'raags'
): Promise<string> => {
  const { data: existing, error: fetchError } = await supabase
    .from('music_item_notations')
    .select('notation_data')
    .eq('id', notationId)
    .single();

  if (fetchError || !existing) throw new Error('Notation entry does not exist');

  const existingNotationData = (existing.notation_data as NotationData) || {};
  const existingRows = existingNotationData.notationRows || [];

  const rowsToDuplicate = existingRows.filter((row: any) => (row.phraseId || 'default') === phraseId);

  if (rowsToDuplicate.length === 0) {
    console.warn(`No rows found for phraseId: ${phraseId}`);
    return notationId;
  }

  const newPhraseId = generateUUID();

  const duplicatedRows = rowsToDuplicate.map((row: any) => ({
    ...row,
    phraseId: newPhraseId,
    entries: row.entries ? row.entries.map((entry: any) => ({ ...entry, phraseId: newPhraseId })) : []
  }));

  const mergedRows = [...existingRows, ...duplicatedRows]
    .map((row: any, idx: number) => ({
      ...row,
      index: idx
    }));

  const originalLabel = rowsToDuplicate[0].sectionLabel;
  const newSectionLabels = {
    ...existingNotationData.sectionLabels,
    [newPhraseId]: originalLabel
  };

  const { error: updateError } = await supabase
    .from('music_item_notations')
    .update({
      notation_data: {
        ...existingNotationData,
        sectionLabels: newSectionLabels,
        notationRows: mergedRows
      }
    })
    .eq('id', notationId);

  if (updateError) throw updateError;
  return newPhraseId;
};

export const deleteRaagNotationPhrase = async (
  _raagId: string,
  notationId: string,
  phraseId: string,
  _collectionName: string = 'raags'
): Promise<void> => {
  const { data: existing, error: fetchError } = await supabase
    .from('music_item_notations')
    .select('notation_data')
    .eq('id', notationId)
    .single();

  if (fetchError || !existing) throw new Error('Notation entry does not exist');

  const existingNotationData = (existing.notation_data as NotationData) || {};
  const existingRows = existingNotationData.notationRows || [];

  const updatedRows = existingRows
    .filter((row: any) => (row.phraseId || 'default') !== phraseId)
    .map((row: any, idx: number) => ({
      ...row,
      index: idx
    }));

  const { error: updateError } = await supabase
    .from('music_item_notations')
    .update({
      notation_data: {
        ...existingNotationData,
        notationRows: updatedRows
      }
    })
    .eq('id', notationId);

  if (updateError) throw updateError;
};

export const reorderRaagNotationRows = async (
  _raagId: string,
  notationId: string,
  newOrder: number[],
  _collectionName: string = 'raags'
): Promise<void> => {
  const { data: existing, error: fetchError } = await supabase
    .from('music_item_notations')
    .select('notation_data')
    .eq('id', notationId)
    .single();

  if (fetchError || !existing) throw new Error('Notation entry does not exist');

  const existingNotationData = (existing.notation_data as NotationData) || {};
  const existingRows = existingNotationData.notationRows || [];

  if (newOrder.length !== existingRows.length) {
    throw new Error('New order array length does not match existing rows');
  }

  const reorderedRows = newOrder.map((originalIndex, newIndex) => ({
    ...existingRows[originalIndex],
    index: newIndex
  }));

  const { error: updateError } = await supabase
    .from('music_item_notations')
    .update({
      notation_data: {
        ...existingNotationData,
        notationRows: reorderedRows
      }
    })
    .eq('id', notationId);

  if (updateError) throw updateError;
};

export const updateRaagNotationRow = async (
  _raagId: string,
  notationId: string,
  rowIndex: number,
  notationData: any,
  _collectionName: string = 'raags'
): Promise<void> => {
  const { data: existing, error: fetchError } = await supabase
    .from('music_item_notations')
    .select('notation_data')
    .eq('id', notationId)
    .single();

  if (fetchError || !existing) throw new Error('Notation entry does not exist');

  const existingNotationData = (existing.notation_data as NotationData) || {};
  const existingRows = existingNotationData.notationRows || [];

  if (rowIndex < 0 || rowIndex >= existingRows.length) {
    throw new Error('Row index out of bounds');
  }

  let processedNotationData = { ...notationData };
  if (processedNotationData.notationRows && Array.isArray(processedNotationData.notationRows) && processedNotationData.notationRows.length > 0) {
    const updatedRow = processedNotationData.notationRows[0];

    const updatedRows = [...existingRows];
    updatedRows[rowIndex] = {
      ...updatedRow,
      index: rowIndex
    };

    const reIndexedRows = updatedRows.map((row: any, idx: number) => ({
      ...row,
      index: idx
    }));

    const { notation: _n, ...dataWithoutNotation } = processedNotationData;

    const mergedSectionLabels = {
      ...(existingNotationData.sectionLabels || {}),
      ...(processedNotationData.sectionLabels || {})
    };

    const { error: updateError } = await supabase
      .from('music_item_notations')
      .update({
        notation_data: {
          ...existingNotationData,
          ...dataWithoutNotation,
          sectionLabels: mergedSectionLabels,
          notationRows: reIndexedRows
        }
      })
      .eq('id', notationId);

    if (updateError) throw updateError;
  } else {
    throw new Error('No notation rows to update');
  }
};

export const subscribeToMusicItems = (callback: () => void): (() => void) => {
  const channel = supabase
    .channel('public:music_items')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'music_items' }, () => {
      callback();
    })
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
};

export const subscribeToMusicItemUploads = (callback: () => void): (() => void) => {
  const channel = supabase
    .channel('public:music_item_uploads')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'music_item_uploads' }, () => {
      callback();
    })
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
};
