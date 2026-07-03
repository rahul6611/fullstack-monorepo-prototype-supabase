import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  addDoc,
  query,
  getDocs,
  orderBy,
  deleteDoc,
  collectionGroup,
  where,
  documentId,
  onSnapshot,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { serverTimestamp } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
console.log('raagService.ts loaded - v2 with fix');

export interface RaagDetailTableRow {
  feature: string;
  detail: string;
  notes: string;
}

// Default detail table structure for new raags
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

// Default detail table structure for new songs
export const DEFAULT_SONG_DETAIL_TABLE: RaagDetailTableRow[] = [
  { feature: "Film Name", detail: "", notes: "" },
  { feature: "Composer", detail: "", notes: "" },
  { feature: "Singer", detail: "", notes: "" },
  { feature: "Year", detail: "", notes: "" },
  { feature: "Additional Notes", detail: "", notes: "" },
];

// Default detail table structure for new taals
export const DEFAULT_TAAL_DETAIL_TABLE: RaagDetailTableRow[] = [
  { feature: "Matra", detail: "", notes: "" },
  { feature: "Vibhag", detail: "", notes: "" },
  { feature: "Tali", detail: "", notes: "" },
  { feature: "Khali", detail: "", notes: "" },
  { feature: "Theka", detail: "", notes: "" },
  { feature: "Additional Notes", detail: "", notes: "" },
];

// Default detail table structure for new compositions
export const DEFAULT_COMPOSITION_DETAIL_TABLE: RaagDetailTableRow[] = [
  { feature: "Composer", detail: "", notes: "" },
  { feature: "Arranger", detail: "", notes: "" },
  { feature: "Key", detail: "", notes: "" },
  { feature: "Tempo", detail: "", notes: "" },
  { feature: "Time Signature", detail: "", notes: "" },
  { feature: "Additional Notes", detail: "", notes: "" },
];

export interface RaagUploadItem {
  id?: string;
  type: 'audio' | 'video' | 'image' | 'youtube' | 'facebook' | 'instagram' | 'tiktok' | 'pdf';
  url: string;
  title?: string;
  notes: string;
  youtubeId?: string;
  fileName?: string;
  uploadedBy?: string;
  uploadedByName?: string;
  fileSize?: number;
  uploadedAt?: any;
  uploadType?: string;
  likes?: Record<string, boolean>;
  likesCount?: number;
  commentsCount?: number;
  parentCategoryId?: string;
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

export type GatBandishMediaType = 'audio' | 'video' | 'youtube' | 'facebook' | 'instagram' | 'tiktok' | 'image' | 'pdf';

export interface GatBandishMediaItem {
  id?: string;
  mediaType?: 'audio' | 'video'; // legacy support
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
  likes?: Record<string, boolean>;
  likesCount?: number;
  commentsCount?: number;
  uploadType?: string;
  parentCategoryId?: string; // Link back to the entrance in the composition list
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
}

// Get music item data from Firebase (raags or songs)
export const getRaagData = async (raagId: string, collectionName: string = 'raags'): Promise<RaagData | null> => {
  try {
    const raagDocRef = doc(db, collectionName, raagId);
    const raagDoc = await getDoc(raagDocRef);

    if (!raagDoc.exists()) {
      return null;
    }

    return {
      id: raagDoc.id,
      ...raagDoc.data()
    } as RaagData;
  } catch (error) {
    console.error(`Error getting data from ${collectionName}:`, error);
    throw error;
  }
};

// Save or update music item detail table
export const saveRaagDetailTable = async (raagId: string, tableRows: RaagDetailTableRow[], collectionName: string = 'raags'): Promise<void> => {
  try {
    const raagDocRef = doc(db, collectionName, raagId);
    const raagDoc = await getDoc(raagDocRef);

    if (raagDoc.exists()) {
      await updateDoc(raagDocRef, {
        detailTable: tableRows,
        updatedAt: serverTimestamp()
      });
    } else {
      await setDoc(raagDocRef, {
        id: raagId,
        detailTable: tableRows,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
  } catch (error) {
    console.error(`Error saving detail table in ${collectionName}:`, error);
    throw error;
  }
};

// Initialize music item data
export const initializeRaagData = async (raagData: RaagData, collectionName: string = 'raags'): Promise<void> => {
  try {
    const raagDocRef = doc(db, collectionName, raagData.id);
    const raagDoc = await getDoc(raagDocRef);

    if (!raagDoc.exists()) {
      await setDoc(raagDocRef, {
        ...raagData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
  } catch (error) {
    console.error(`Error initializing data in ${collectionName}:`, error);
    throw error;
  }
};

export const createRaag = async (
  name: string,
  description?: string,
  heroImage?: string,
  extra?: Partial<Pick<RaagData, 'musicSubStyleTypes' | 'isSystemDefault' | 'createdBy'>>,
  collectionName: string = 'raags'
): Promise<string> => {
  try {
    const raagId = uuidv4();
    const raagDocRef = doc(db, collectionName, raagId);

    const raagData: RaagData = {
      id: raagId,
      name: name,
      description: description || '',
      heroImage: heroImage || '',
      detailTable: collectionName === 'songs'
        ? DEFAULT_SONG_DETAIL_TABLE
        : collectionName === 'taals'
          ? DEFAULT_TAAL_DETAIL_TABLE
          : collectionName === 'compositions'
            ? DEFAULT_COMPOSITION_DETAIL_TABLE
            : DEFAULT_RAAG_DETAIL_TABLE,
      uploads: [],
      notationEntries: [],
      ...(extra?.musicSubStyleTypes ? { musicSubStyleTypes: extra.musicSubStyleTypes } : {}),
      ...(extra?.isSystemDefault !== undefined ? { isSystemDefault: extra.isSystemDefault } : {}),
      ...(extra?.createdBy ? { createdBy: extra.createdBy } : {}),
    };

    await setDoc(raagDocRef, {
      ...raagData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    return raagId;
  } catch (error) {
    console.error(`Error creating item in ${collectionName}:`, error);
    throw error;
  }
};


// Update music item info
export const updateRaagInfo = async (
  raagId: string,
  name?: string,
  heroImage?: string,
  description?: string,
  collectionName: string = 'raags'
): Promise<void> => {
  try {
    const raagDocRef = doc(db, collectionName, raagId);
    const updateData: any = {
      updatedAt: serverTimestamp()
    };

    if (name !== undefined) {
      updateData.name = name;
    }

    if (heroImage !== undefined) {
      updateData.heroImage = heroImage;
    }

    if (description !== undefined) {
      updateData.description = description;
    }

    await updateDoc(raagDocRef, updateData);
  } catch (error) {
    console.error(`Error updating info in ${collectionName}:`, error);
    throw error;
  }
};

export const getAllRaags = async (collectionName: string = 'raags'): Promise<RaagData[]> => {
  try {
    const collectionRef = collection(db, collectionName);
    const q = query(collectionRef, orderBy('name', 'asc'));
    const snapshot = await getDocs(q);

    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as RaagData[];
  } catch (error) {
    console.error(`Error getting items from ${collectionName}:`, error);
    throw error;
  }
};

export const duplicateRaag = async (sourceRaagId: string, newOwnerUserId: string, collectionName: string = 'raags'): Promise<string> => {
  const sourceRef = doc(db, collectionName, sourceRaagId);
  const sourceSnap = await getDoc(sourceRef);
  if (!sourceSnap.exists()) {
    throw new Error(`Source ${collectionName.slice(0, -1)} does not exist`);
  }

  const source = { id: sourceSnap.id, ...(sourceSnap.data() as any) } as RaagData & Record<string, any>;
  const newRaagId = uuidv4();
  const targetRef = doc(db, collectionName, newRaagId);

  const {
    createdAt: _createdAt,
    updatedAt: _updatedAt,
    isSystemDefault: _isSystemDefault,
    createdBy: _createdBy,
    id: _id,
    ...rest
  } = source;

  await setDoc(targetRef, {
    ...rest,
    id: newRaagId,
    name: source.name ? `${source.name} (Copy)` : 'Item (Copy)',
    isSystemDefault: false,
    createdBy: newOwnerUserId,
    sourceRaagId: sourceRaagId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });


  const copySubcollection = async (sub: 'uploads' | 'notations' | 'gatBandish') => {
    const fromColRef = collection(db, collectionName, sourceRaagId, sub);
    const toColRef = collection(db, collectionName, newRaagId, sub);
    const snap = await getDocs(fromColRef);
    await Promise.all(
      snap.docs.map(async (d) => {
        const data = d.data();
        await setDoc(doc(toColRef, d.id), {
          ...data,
          updatedAt: serverTimestamp(),
          ...(data.createdAt ? {} : { createdAt: serverTimestamp() }),
        });
      }),
    );
  };

  await copySubcollection('uploads');
  await copySubcollection('notations');
  await copySubcollection('gatBandish');

  return newRaagId;
};

// Update a single cell in detail table
export const updateDetailTableCell = async (
  raagId: string,
  rowIndex: number,
  field: 'detail' | 'notes',
  value: string,
  collectionName: string = 'raags'
): Promise<void> => {
  try {
    const raagDocRef = doc(db, collectionName, raagId);
    const raagDoc = await getDoc(raagDocRef);

    if (!raagDoc.exists()) {
      throw new Error('Raag document does not exist');
    }

    const data = raagDoc.data();
    const detailTable = data.detailTable || [];

    if (rowIndex >= 0 && rowIndex < detailTable.length) {
      detailTable[rowIndex][field] = value;

      await updateDoc(raagDocRef, {
        detailTable: detailTable,
        updatedAt: serverTimestamp()
      });
    }
  } catch (error) {
    console.error('Error updating detail table cell:', error);
    throw error;
  }
};

// Add a new row to the detail table
export const addDetailTableRow = async (
  raagId: string,
  newRow: RaagDetailTableRow,
  collectionName: string = 'raags'
): Promise<void> => {
  try {
    const raagDocRef = doc(db, collectionName, raagId);
    const raagDoc = await getDoc(raagDocRef);

    if (!raagDoc.exists()) {
      throw new Error('Raag document does not exist');
    }

    const data = raagDoc.data();
    const detailTable = data.detailTable || [];

    await updateDoc(raagDocRef, {
      detailTable: [...detailTable, newRow],
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error adding detail table row:', error);
    throw error;
  }
};

// Delete a row from the detail table
export const deleteDetailTableRow = async (
  raagId: string,
  rowIndex: number,
  collectionName: string = 'raags'
): Promise<void> => {
  try {
    const raagDocRef = doc(db, collectionName, raagId);
    const raagDoc = await getDoc(raagDocRef);

    if (!raagDoc.exists()) {
      throw new Error('Raag document does not exist');
    }

    const data = raagDoc.data();
    const detailTable = data.detailTable || [];

    if (rowIndex >= 0 && rowIndex < detailTable.length) {
      const updatedTable = detailTable.filter((_: RaagDetailTableRow, index: number): boolean => index !== rowIndex);

      await updateDoc(raagDocRef, {
        detailTable: updatedTable,
        updatedAt: serverTimestamp()
      });
    }
  } catch (error) {
    console.error('Error deleting detail table row:', error);
    throw error;
  }
};

// Add upload item
export const addRaagUpload = async (raagId: string, upload: RaagUploadItem, collectionName: string = 'raags'): Promise<string> => {
  try {
    const uploadsCollectionRef = collection(db, collectionName, raagId, 'uploads');
    // Remove undefined fields before saving
    const cleanedUpload = removeUndefinedFields(upload);
    const docRef = await addDoc(uploadsCollectionRef, {
      ...cleanedUpload,
      createdAt: serverTimestamp()
    });
    return docRef.id;
  } catch (error) {
    console.error('Error adding raag upload:', error);
    throw error;
  }
};

// Get uploads for a raag
export const getRaagUploads = async (raagId: string, collectionName: string = 'raags'): Promise<RaagUploadItem[]> => {
  try {
    const uploadsCollectionRef = collection(db, collectionName, raagId, 'uploads');
    const q = query(uploadsCollectionRef, orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);

    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as RaagUploadItem[];
  } catch (error) {
    console.error('Error getting raag uploads:', error);
    throw error;
  }
};

export const subscribeToRaagUploads = (
  raagId: string,
  onUpdate: (items: RaagUploadItem[]) => void,
  collectionName: string = 'raags'
) => {
  const uploadsCollectionRef = collection(db, collectionName, raagId, 'uploads');
  const q = query(uploadsCollectionRef, orderBy('createdAt', 'desc'));

  return onSnapshot(q, (snapshot) => {
    const items = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as RaagUploadItem[];
    onUpdate(items);
  });
};

// Helper function to remove undefined fields
const removeUndefinedFields = (obj: any): any => {
  const cleaned: any = {};
  for (const key in obj) {
    if (obj[key] !== undefined) {
      cleaned[key] = obj[key];
    }
  }
  return cleaned;
};

// Update upload item
export const updateRaagUpload = async (
  raagId: string,
  uploadId: string,
  updates: Partial<RaagUploadItem>,
  collectionName: string = 'raags'
): Promise<void> => {
  try {
    const uploadDocRef = doc(db, collectionName, raagId, 'uploads', uploadId);
    // Remove undefined fields before saving
    const cleanedUpdates = removeUndefinedFields(updates);
    await updateDoc(uploadDocRef, {
      ...cleanedUpdates,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error updating raag upload:', error);
    throw error;
  }
};

// Delete upload item
export const deleteRaagUpload = async (raagId: string, uploadId: string, collectionName: string = 'raags'): Promise<void> => {
  try {
    const uploadDocRef = doc(db, collectionName, raagId, 'uploads', uploadId);
    await deleteDoc(uploadDocRef);
  } catch (error) {
    console.error('Error deleting raag upload:', error);
    throw error;
  }
};

// Get or create notation document UUID for a raag
export const getOrCreateNotationDocId = async (raagId: string, collectionName: string = 'raags'): Promise<string> => {
  try {
    const raagDocRef = doc(db, collectionName, raagId);
    const raagDoc = await getDoc(raagDocRef);

    if (raagDoc.exists()) {
      const raagData = raagDoc.data();
      // Check if mainNotationId already exists
      if (raagData.mainNotationId) {
        return raagData.mainNotationId;
      }

      // Migration: Check if old "main" document exists and migrate it
      const oldMainDocRef = doc(db, collectionName, raagId, 'notations', 'main');
      const oldMainDoc = await getDoc(oldMainDocRef);

      if (oldMainDoc.exists()) {
        // Generate new UUID for migration
        const newNotationId = uuidv4();
        const newNotationDocRef = doc(db, collectionName, raagId, 'notations', newNotationId);

        // Copy data from old "main" document to new UUID document
        const oldData = oldMainDoc.data();
        await setDoc(newNotationDocRef, {
          ...oldData,
          updatedAt: serverTimestamp()
        });

        // Delete old "main" document
        await deleteDoc(oldMainDocRef);

        // Store the new UUID in raag document
        await updateDoc(raagDocRef, {
          mainNotationId: newNotationId,
          updatedAt: serverTimestamp()
        });

        return newNotationId;
      }
    }

    // Generate new UUID
    const newNotationId = uuidv4();

    // Store it in the raag document
    if (raagDoc.exists()) {
      await updateDoc(raagDocRef, {
        mainNotationId: newNotationId,
        updatedAt: serverTimestamp()
      });
    } else {
      await setDoc(raagDocRef, {
        id: raagId,
        mainNotationId: newNotationId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    return newNotationId;
  } catch (error) {
    console.error('Error getting or creating notation doc ID:', error);
    // Fallback to generating a new UUID if there's an error
    return uuidv4();
  }
};

// Add notation entry.
// By default it uses a single UUID document ID (mainNotationId) for all rows.
// Optionally, callers can target a specific notation document id (e.g. per Gat/Bandish).
export const addRaagNotation = async (
  raagId: string,
  notationData: any,
  options?: { notationDocId?: string; collectionName?: string }
): Promise<string> => {
  try {
    const collectionName = options?.collectionName || 'raags';
    // Get or create the notation document UUID (or use a provided target doc id)
    const notationDocId = options?.notationDocId || (await getOrCreateNotationDocId(raagId, collectionName));
    const notationDocRef = doc(db, collectionName, raagId, 'notations', notationDocId);
    const notationDoc = await getDoc(notationDocRef);

    // Ensure notationRows array is properly formatted and sorted by index
    let processedNotationData = { ...notationData };
    if (processedNotationData.notationRows && Array.isArray(processedNotationData.notationRows)) {
      // Sort notationRows by index to ensure proper order
      processedNotationData.notationRows = [...processedNotationData.notationRows]
        .sort((a: any, b: any) => (a.index || 0) - (b.index || 0))
        .map((row: any, idx: number) => ({
          ...row,
          index: idx // Ensure sequential indexing starting from 0
        }));
    }

    if (notationDoc.exists()) {
      const existingData = notationDoc.data().notationData;
      const newRows = processedNotationData.notationRows || [];
      const existingRows = existingData?.notationRows || [];

      // Always merge existing rows with new rows
      const mergedRows = [...existingRows, ...newRows].map((row: any, idx: number) => ({
        ...row,
        index: idx
      }));

      const mergedSectionLabels = {
        ...existingData.sectionLabels,
        ...processedNotationData.sectionLabels
      };

      const { notation, ...dataWithoutNotation } = processedNotationData;

      await updateDoc(notationDocRef, {
        id: notationDocId,
        notationData: {
          ...existingData,
          ...dataWithoutNotation,
          sectionLabels: mergedSectionLabels,
          notationRows: mergedRows
        },
        updatedAt: serverTimestamp()
      });

      return notationDocId;
    } else {
      // Create new document with UUID
      // Remove notation key from processedNotationData if it exists
      const { notation, ...dataWithoutNotation } = processedNotationData;

      await setDoc(notationDocRef, {
        id: notationDocId,
        notationData: dataWithoutNotation,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      return notationDocId;
    }
  } catch (error) {
    console.error('Error adding raag notation:', error);
    throw error;
  }
};

// Helper function to reconstruct notation from notationRows array
const reconstructNotationFromRows = (notationData: any): any => {
  if (!notationData) return notationData;

  // If notationRows exists and is a valid array, reconstruct the notation object
  if (notationData.notationRows && Array.isArray(notationData.notationRows) && notationData.notationRows.length > 0) {
    const notationRows = notationData.notationRows;

    // Sort rows by index to ensure proper order
    const sortedRows = [...notationRows].sort((a: any, b: any) => (a.index || 0) - (b.index || 0));

    // Reconstruct notation object from rows
    const reconstructedNotation: Record<string, any> = {};
    const reconstructedSectionLabels: Record<string, string> = {};

    sortedRows.forEach((row: any) => {
      if (row.entries && Array.isArray(row.entries) && row.entries.length > 0) {
        row.entries.forEach((entry: any) => {
          const phraseId = entry.phraseId || row.phraseId || 'default';
          const beat = entry.absoluteBeat !== undefined ? entry.absoluteBeat : (entry.beat || 0);
          // Use the same key format as in AddNotation: phraseId-beat
          const key = `${phraseId}-${beat}`;
          reconstructedNotation[key] = {
            ...entry,
            phraseId: entry.phraseId || phraseId // Ensure phraseId is set
          };

          // Preserve section labels
          if (row.sectionLabel && row.phraseId) {
            reconstructedSectionLabels[row.phraseId] = row.sectionLabel;
          }
        });
      }
    });

    // Only update if we successfully reconstructed notation
    if (Object.keys(reconstructedNotation).length > 0) {
      // Remove notation key from notationData if it exists
      const { notation, ...dataWithoutNotation } = notationData;

      return {
        ...dataWithoutNotation,
        sectionLabels: {
          ...notationData.sectionLabels, // Preserve existing labels
          ...reconstructedSectionLabels  // Override with reconstructed labels
        }
      };
    }
  }

  // If notationRows doesn't exist or is invalid, return original data
  return notationData;
};

/**
 * Practice assignments that pick a specific composition store the gat/bandish *entry* id in itemId,
 * not the raag/song document id. Notation is at {raags|songs}/{musicId}/notations/gatBandish_{entryId}.
 */
export const getNotationByCompositionEntryId = async (
  compositionEntryId: string,
): Promise<{
  notationEntry: RaagNotationEntry;
  musicItemId: string;
  musicCollection: 'raags' | 'songs';
} | null> => {
  if (!compositionEntryId?.trim()) return null;
  const notationDocId = `gatBandish_${compositionEntryId}`;
  console.log('Searching for notation document:', notationDocId);
  try {
    // 1. Try querying by the 'id' field (for new/updated data)
    let docSnap = null;
    try {
      const q = query(collectionGroup(db, 'notations'), where('id', '==', notationDocId));
      const snap = await getDocs(q);
      docSnap = snap.empty ? null : snap.docs[0];
    } catch (e) {
      console.warn('getNotationByCompositionEntryId: Indexed query failed, using fallback:', e);
    }

    // 2. Fallback: If not found by field or query failed, it might be old data or index missing. 
    // Fetch all notations and filter by document ID (expensive but necessary for legacy support)
    if (!docSnap) {
      const allNotationsQuery = query(collectionGroup(db, 'notations'));
      const allSnap = await getDocs(allNotationsQuery);
      docSnap = allSnap.docs.find(d => d.id === notationDocId) || null;
    }

    if (!docSnap) return null;
    
    const parentRef = docSnap.ref.parent?.parent;
    if (!parentRef) return null;
    const pathParts = parentRef.path.split('/');
    const col = pathParts[0];
    if (col !== 'raags' && col !== 'songs') return null;
    const data = docSnap.data() as Record<string, unknown>;
    const reconstructedData = reconstructNotationFromRows(data.notationData as any);
    return {
      notationEntry: {
        id: docSnap.id,
        ...data,
        notationData: reconstructedData,
      } as RaagNotationEntry,
      musicItemId: pathParts[1],
      musicCollection: col as 'raags' | 'songs',
    };
  } catch (e) {
    console.error('getNotationByCompositionEntryId:', e);
    return null;
  }
};

// Get notation entries for a raag
export const getRaagNotations = async (raagId: string, collectionName: string = 'raags'): Promise<RaagNotationEntry[]> => {
  try {
    const notationCollectionRef = collection(db, collectionName, raagId, 'notations');
    const q = query(notationCollectionRef, orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);

    return snapshot.docs.map(doc => {
      const data = doc.data();
      // Reconstruct notation from notationRows if it exists
      const reconstructedData = reconstructNotationFromRows(data.notationData);

      return {
        id: doc.id,
        ...data,
        notationData: reconstructedData
      };
    }) as RaagNotationEntry[];
  } catch (error) {
    console.error('Error getting raag notations:', error);
    throw error;
  }
};

export const getRaagNotationById = async (
  raagId: string,
  notationId: string,
  collectionName: string = 'raags'
): Promise<RaagNotationEntry | null> => {
  try {
    const notationDocRef = doc(db, collectionName, raagId, 'notations', notationId);
    const snap = await getDoc(notationDocRef);
    if (!snap.exists()) return null;

    const data = snap.data() as any;
    const reconstructedData = reconstructNotationFromRows(data.notationData);

    return {
      id: snap.id,
      ...data,
      notationData: reconstructedData
    } as RaagNotationEntry;
  } catch (error) {
    console.error('Error getting raag notation by id:', error);
    throw error;
  }
};

// Delete notation entry
export const deleteRaagNotation = async (raagId: string, notationId: string, rowIndex?: number, collectionName: string = 'raags'): Promise<void> => {
  try {
    const notationDocRef = doc(db, collectionName, raagId, 'notations', notationId);

    if (rowIndex !== undefined && rowIndex !== null) {
      const notationDoc = await getDoc(notationDocRef);

      if (!notationDoc.exists()) {
        throw new Error('Notation entry does not exist');
      }

      const notationData = notationDoc.data();
      const existingNotationData = notationData.notationData || {};
      const existingRows = existingNotationData.notationRows || [];


      const updatedRows = existingRows
        .filter((_: any, idx: number) => idx !== rowIndex)
        .map((row: any, idx: number) => ({
          ...row,
          index: idx
        }));

      if (updatedRows.length === 0) {
        await deleteDoc(notationDocRef);
      } else {
        await updateDoc(notationDocRef, {
          notationData: {
            ...existingNotationData,
            notationRows: updatedRows
          },
          updatedAt: serverTimestamp()
        });
      }
    } else {
      await deleteDoc(notationDocRef);
    }
  } catch (error) {
    console.error('Error deleting raag notation:', error);
    throw error;
  }
};

export const deleteRaagNotationSection = async (raagId: string, notationId: string, sectionLabel: string, collectionName: string = 'raags'): Promise<void> => {
  try {
    const notationDocRef = doc(db, collectionName, raagId, 'notations', notationId);
    const notationDoc = await getDoc(notationDocRef);

    if (!notationDoc.exists()) {
      throw new Error('Notation entry does not exist');
    }

    const notationData = notationDoc.data();
    const existingNotationData = notationData.notationData || {};
    const existingRows = existingNotationData.notationRows || [];

    const updatedRows = existingRows
      .filter((row: any) => row.sectionLabel !== sectionLabel)
      .map((row: any, idx: number) => ({
        ...row,
        index: idx
      }));

    if (updatedRows.length === 0) {

      await updateDoc(notationDocRef, {
        notationData: {
          ...existingNotationData,
          notationRows: []
        },
        updatedAt: serverTimestamp()
      });
    } else {
      await updateDoc(notationDocRef, {
        notationData: {
          ...existingNotationData,
          notationRows: updatedRows
        },
        updatedAt: serverTimestamp()
      });
    }
  } catch (error) {
    console.error('Error deleting raag notation section:', error);
    throw error;
  }
};

// Duplicate notation entry - adds duplicated rows to the same entry
export const duplicateRaagNotation = async (raagId: string, notationId: string, collectionName: string = 'raags'): Promise<string> => {
  try {
    const notationDocRef = doc(db, collectionName, raagId, 'notations', notationId);
    const notationDoc = await getDoc(notationDocRef);

    if (!notationDoc.exists()) {
      throw new Error('Notation entry does not exist');
    }

    const notationData = notationDoc.data();
    const existingNotationData = notationData.notationData || {};
    const existingRows = existingNotationData.notationRows || [];

    const duplicatedRows = existingRows.map((row: any) => ({
      ...row,
      entries: row.entries ? row.entries.map((entry: any) => ({ ...entry })) : []
    }));


    const mergedRows = [...existingRows, ...duplicatedRows]
      .map((row: any, idx: number) => ({
        ...row,
        index: idx
      }));

    await updateDoc(notationDocRef, {
      notationData: {
        ...existingNotationData,
        notationRows: mergedRows
      },
      updatedAt: serverTimestamp()
    });

    return notationId;
  } catch (error) {
    console.error('Error duplicating raag notation:', error);
    throw error;
  }
};

export const duplicateRaagNotationSection = async (raagId: string, notationId: string, sectionLabel: string, collectionName: string = 'raags'): Promise<string> => {
  try {
    const notationDocRef = doc(db, collectionName, raagId, 'notations', notationId);
    const notationDoc = await getDoc(notationDocRef);

    if (!notationDoc.exists()) {
      throw new Error('Notation entry does not exist');
    }

    const notationData = notationDoc.data();
    const existingNotationData = notationData.notationData || {};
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

    await updateDoc(notationDocRef, {
      notationData: {
        ...existingNotationData,
        notationRows: newRows
      },
      updatedAt: serverTimestamp()
    });

    return notationId;
  } catch (error) {
    console.error('Error duplicating raag notation section:', error);
    throw error;
  }
};

// Update notation entry
export const updateRaagNotation = async (raagId: string, notationId: string, notationData: any, collectionName: string = 'raags'): Promise<void> => {
  try {
    const notationDocRef = doc(db, collectionName, raagId, 'notations', notationId);

    // Ensure notationRows array is properly formatted and sorted by index
    let processedNotationData = { ...notationData };
    if (processedNotationData.notationRows && Array.isArray(processedNotationData.notationRows)) {
      // Sort notationRows by index to ensure proper order
      processedNotationData.notationRows = [...processedNotationData.notationRows]
        .sort((a: any, b: any) => (a.index || 0) - (b.index || 0))
        .map((row: any, idx: number) => ({
          ...row,
          index: idx // Ensure sequential indexing starting from 0
        }));
    }

    // Remove notation key from processedNotationData if it exists
    const { notation, ...dataWithoutNotation } = processedNotationData;

    await updateDoc(notationDocRef, {
      id: notationId,
      notationData: dataWithoutNotation,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error updating raag notation:', error);
    throw error;
  }
};


export const updateRaagNotationRow = async (
  raagId: string,
  notationId: string,
  rowIndex: number,
  notationData: any,
  collectionName: string = 'raags'
): Promise<void> => {
  try {
    const notationDocRef = doc(db, collectionName, raagId, 'notations', notationId);
    const notationDoc = await getDoc(notationDocRef);

    if (!notationDoc.exists()) {
      throw new Error('Notation entry does not exist');
    }

    const existingData = notationDoc.data();
    const existingNotationData = existingData.notationData || {};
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

      const { notation, ...dataWithoutNotation } = processedNotationData;

      const mergedSectionLabels = {
        ...(existingNotationData.sectionLabels || {}),
        ...(processedNotationData.sectionLabels || {})
      };

      await updateDoc(notationDocRef, {
        notationData: {
          ...existingNotationData,
          ...dataWithoutNotation,
          sectionLabels: mergedSectionLabels,
          notationRows: reIndexedRows
        },
        updatedAt: serverTimestamp()
      });
    } else {
      throw new Error('No notation rows to update');
    }
  } catch (error) {
    console.error('Error updating raag notation row:', error);
    throw error;
  }
};

// Reorder notation rows
export const reorderRaagNotationRows = async (
  raagId: string,
  notationId: string,
  newOrder: number[],
  collectionName: string = 'raags'
): Promise<void> => {
  try {
    const notationDocRef = doc(db, collectionName, raagId, 'notations', notationId);
    const notationDoc = await getDoc(notationDocRef);

    if (!notationDoc.exists()) {
      throw new Error('Notation entry does not exist');
    }

    const existingData = notationDoc.data();
    const existingNotationData = existingData.notationData || {};
    const existingRows = existingNotationData.notationRows || [];

    if (newOrder.length !== existingRows.length) {
      throw new Error('New order array length does not match existing rows');
    }


    const reorderedRows = newOrder.map((originalIndex, newIndex) => ({
      ...existingRows[originalIndex],
      index: newIndex
    }));

    await updateDoc(notationDocRef, {
      notationData: {
        ...existingNotationData,
        notationRows: reorderedRows
      },
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error reordering raag notation rows:', error);
    throw error;
  }
};

// Extract YouTube video ID from URL
export const extractYouTubeId = (url: string): string | null => {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
    /youtube\.com\/watch\?.*v=([^&\n?#]+)/
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }

  return null;
};

export const updateGatBandishEntry = async (
  raagId: string,
  entryId: string,
  updates: Partial<GatBandishEntry>,
  collectionName: string = 'raags'
): Promise<void> => {
  try {
    const entryRef = doc(db, collectionName, raagId, 'gatBandish', entryId);
    await updateDoc(entryRef, {
      ...updates,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error(`Error updating gat/bandish entry in ${collectionName}:`, error);
    throw error;
  }
};

export const addGatBandishEntry = async (raagId: string, entry: Omit<GatBandishEntry, 'id' | 'createdAt'>, collectionName: string = 'raags'): Promise<string> => {
  try {
    const entryData = {
      ...entry,
      createdAt: serverTimestamp()
    };

    const docRef = await addDoc(collection(db, collectionName, raagId, 'gatBandish'), entryData);
    return docRef.id;
  } catch (error) {
    console.error(`Error adding gat/bandish entry in ${collectionName}:`, error);
    throw error;
  }
};

export const getGatBandishEntries = async (raagId: string, collectionName: string = 'raags'): Promise<GatBandishEntry[]> => {
  try {
    const q = query(collection(db, collectionName, raagId, 'gatBandish'), orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);

    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as GatBandishEntry));
  } catch (error) {
    console.error(`Error getting gat/bandish entries from ${collectionName}:`, error);
    throw error;
  }
};

export const deleteGatBandishEntry = async (raagId: string, entryId: string, collectionName: string = 'raags'): Promise<void> => {
  try {
    await deleteDoc(doc(db, collectionName, raagId, 'gatBandish', entryId));
  } catch (error) {
    console.error(`Error deleting gat/bandish entry from ${collectionName}:`, error);
    throw error;
  }
};

export const addGatBandishMedia = async (
  raagId: string,
  gatBandishEntryId: string,
  media: Omit<GatBandishMediaItem, 'id' | 'createdAt'>,
  collectionName: string = 'raags'
): Promise<string> => {
  try {
    const cleaned = removeUndefinedFields(media);
    const docRef = await addDoc(
      collection(db, collectionName, raagId, 'gatBandish', gatBandishEntryId, 'media'),
      { ...cleaned, createdAt: serverTimestamp() }
    );
    return docRef.id;
  } catch (error) {
    console.error(`Error adding gat/bandish media in ${collectionName}:`, error);
    throw error;
  }
};

export const getGatBandishMedia = async (
  raagId: string,
  gatBandishEntryId: string,
  collectionName: string = 'raags'
): Promise<GatBandishMediaItem[]> => {
  try {
    const q = query(
      collection(db, collectionName, raagId, 'gatBandish', gatBandishEntryId, 'media'),
      orderBy('createdAt', 'desc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ 
      id: d.id, 
      ...(d.data() as any),
      parentCategoryId: gatBandishEntryId
    })) as GatBandishMediaItem[];
  } catch (error) {
    console.error('Error getting gat/bandish media:', error);
    throw error;
  }
};

export const subscribeToGatBandishMedia = (
  raagId: string,
  gatBandishEntryId: string,
  onUpdate: (items: GatBandishMediaItem[]) => void,
  collectionName: string = 'raags'
) => {
  const q = query(
    collection(db, collectionName, raagId, 'gatBandish', gatBandishEntryId, 'media'),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const items = snapshot.docs.map((d) => ({
      id: d.id,
      ...(d.data() as any),
      parentCategoryId: gatBandishEntryId
    })) as GatBandishMediaItem[];
    onUpdate(items);
  });
};

export const updateGatBandishMedia = async (
  raagId: string,
  gatBandishEntryId: string,
  mediaId: string,
  updates: Partial<GatBandishMediaItem>,
  collectionName: string = 'raags'
): Promise<void> => {
  try {
    const ref = doc(db, collectionName, raagId, 'gatBandish', gatBandishEntryId, 'media', mediaId);
    await updateDoc(ref, removeUndefinedFields(updates));
  } catch (error) {
    console.error('Error updating gat/bandish media:', error);
    throw error;
  }
};

export const deleteGatBandishMedia = async (
  raagId: string,
  gatBandishEntryId: string,
  mediaId: string,
  collectionName: string = 'raags'
): Promise<void> => {
  try {
    await deleteDoc(doc(db, collectionName, raagId, 'gatBandish', gatBandishEntryId, 'media', mediaId));
  } catch (error) {
    console.error('Error deleting gat/bandish media:', error);
    throw error;
  }
};

// Delete an entire raag and its related subcollections
export const deleteRaag = async (raagId: string, collectionName: string = 'raags'): Promise<void> => {
  try {
    const raagRef = doc(db, collectionName, raagId);

    const uploadsSnap = await getDocs(collection(db, collectionName, raagId, 'uploads'));
    await Promise.all(uploadsSnap.docs.map(d => deleteDoc(d.ref)));

    const notationsSnap = await getDocs(collection(db, collectionName, raagId, 'notations'));
    await Promise.all(notationsSnap.docs.map(d => deleteDoc(d.ref)));

    const gatBandishSnap = await getDocs(collection(db, collectionName, raagId, 'gatBandish'));
    await Promise.all(
      gatBandishSnap.docs.map(async (entryDoc) => {
        const mediaSnap = await getDocs(
          collection(db, collectionName, raagId, 'gatBandish', entryDoc.id, 'media'),
        );
        await Promise.all(mediaSnap.docs.map(m => deleteDoc(m.ref)));
        await deleteDoc(entryDoc.ref);
      }),
    );

    await deleteDoc(raagRef);
  } catch (error) {
    console.error('Error deleting raag:', error);
    throw error;
  }
};


export const deleteRaagNotationPhrase = async (raagId: string, notationId: string, phraseId: string, collectionName: string = 'raags'): Promise<void> => {
  try {
    const notationDocRef = doc(db, collectionName, raagId, 'notations', notationId);
    const notationDoc = await getDoc(notationDocRef);

    if (!notationDoc.exists()) {
      throw new Error('Notation entry does not exist');
    }

    const notationData = notationDoc.data();
    const existingNotationData = notationData.notationData || {};
    const existingRows = existingNotationData.notationRows || [];

    const updatedRows = existingRows
      .filter((row: any) => (row.phraseId || 'default') !== phraseId)
      .map((row: any, idx: number) => ({
        ...row,
        index: idx
      }));

    if (updatedRows.length === 0) {
      await updateDoc(notationDocRef, {
        notationData: {
          ...existingNotationData,
          notationRows: []
        },
        updatedAt: serverTimestamp()
      });
    } else {
      await updateDoc(notationDocRef, {
        notationData: {
          ...existingNotationData,
          notationRows: updatedRows
        },
        updatedAt: serverTimestamp()
      });
    }
  } catch (error) {
    console.error('Error deleting raag notation phrase:', error);
    throw error;
  }
};

export const duplicateRaagNotationPhrase = async (raagId: string, notationId: string, phraseId: string, collectionName: string = 'raags'): Promise<string> => {
  try {
    const notationDocRef = doc(db, collectionName, raagId, 'notations', notationId);
    const notationDoc = await getDoc(notationDocRef);

    if (!notationDoc.exists()) {
      throw new Error('Notation entry does not exist');
    }

    const notationData = notationDoc.data();
    const existingNotationData = notationData.notationData || {};
    const existingRows = existingNotationData.notationRows || [];

    const rowsToDuplicate = existingRows.filter((row: any) => (row.phraseId || 'default') === phraseId);

    if (rowsToDuplicate.length === 0) {
      console.warn(`No rows found for phraseId: ${phraseId}`);
      return notationId;
    }

    const newPhraseId = uuidv4();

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

    await updateDoc(notationDocRef, {
      notationData: {
        ...existingNotationData,
        sectionLabels: newSectionLabels,
        notationRows: mergedRows
      },
      updatedAt: serverTimestamp()
    });

    return newPhraseId;
  } catch (error) {
    console.error('Error duplicating raag notation phrase:', error);
    throw error;
  }
};
