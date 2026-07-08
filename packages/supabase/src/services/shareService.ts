import { Platform } from 'react-native';
import { supabase } from '../config/supabase';
import { localDb } from '../sqliteDb';
import { queueOfflineOperation } from '../sqliteSync';

export type ShareItemType = 'raag' | 'song' | 'taal' | 'exerciseCollection' | 'module';

const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

// ─── Instructor → Student sharing ────────────────────────────

export const syncItemShareWithStudents = async (
  instructorId: string,
  itemType: ShareItemType,
  itemId: string,
  studentIdsToShare: string[],
  allContextStudentIds: string[]
): Promise<void> => {
  const grantSet = new Set(studentIdsToShare);

  const writeOps = allContextStudentIds.map(async (studentId) => {
    const shouldHaveShare = grantSet.has(studentId);

    if (Platform.OS === 'web') {
      if (shouldHaveShare) {
        await supabase.from('shared_items').upsert(
          {
            student_id: studentId,
            instructor_id: instructorId,
            item_type: itemType,
            item_id: itemId,
          },
          { onConflict: 'student_id,instructor_id,item_type,item_id', ignoreDuplicates: true }
        );
      } else {
        await supabase
          .from('shared_items')
          .delete()
          .eq('student_id', studentId)
          .eq('instructor_id', instructorId)
          .eq('item_type', itemType)
          .eq('item_id', itemId);
      }
    } else {
      const existing = await localDb.list(
        'shared_items',
        'student_id = ? AND instructor_id = ? AND item_type = ? AND item_id = ?',
        [studentId, instructorId, itemType, itemId]
      );

      if (shouldHaveShare) {
        if (existing.length === 0) {
          const newId = generateUUID();
          const dbData = {
            id: newId,
            student_id: studentId,
            instructor_id: instructorId,
            item_type: itemType,
            item_id: itemId,
            edit_access_gat_bandish_ids: [],
          };
          await localDb.insert('shared_items', dbData);
          await queueOfflineOperation('shared_items', 'INSERT', newId, dbData);
        }
      } else {
        if (existing.length > 0) {
          const targetId = existing[0].id;
          await localDb.delete('shared_items', targetId);
          await queueOfflineOperation('shared_items', 'DELETE', targetId, null);
        }
      }
    }
  });

  await Promise.all(writeOps);
};

export const getSharedItemIdsForStudent = async (
  studentId: string,
  itemType?: ShareItemType
): Promise<string[]> => {
  if (Platform.OS === 'web') {
    let query = supabase.from('shared_items').select('item_id').eq('student_id', studentId);
    if (itemType) {
      query = query.eq('item_type', itemType);
    }
    const { data, error } = await query;
    if (error) {
      console.error('Error getting shared item IDs for student:', error);
      return [];
    }
    return Array.from(new Set(data?.map((row) => row.item_id) ?? []));
  } else {
    let rows = [];
    if (itemType) {
      rows = await localDb.list('shared_items', 'student_id = ? AND item_type = ?', [studentId, itemType]);
    } else {
      rows = await localDb.list('shared_items', 'student_id = ?', [studentId]);
    }
    return Array.from(new Set(rows.map((row) => row.item_id)));
  }
};

// ─── Student → Instructor sharing ────────────────────────────

export const syncItemShareWithInstructors = async (
  studentId: string,
  itemType: ShareItemType,
  itemId: string,
  instructorIdsToShare: string[],
  allContextInstructorIds: string[]
): Promise<void> => {
  const grantSet = new Set(instructorIdsToShare);

  const writeOps = allContextInstructorIds.map(async (instructorId) => {
    const shouldHaveShare = grantSet.has(instructorId);

    if (Platform.OS === 'web') {
      if (shouldHaveShare) {
        await supabase.from('shared_items').upsert(
          {
            student_id: studentId,
            instructor_id: instructorId,
            item_type: itemType,
            item_id: itemId,
          },
          { onConflict: 'student_id,instructor_id,item_type,item_id', ignoreDuplicates: true }
        );
      } else {
        await supabase
          .from('shared_items')
          .delete()
          .eq('student_id', studentId)
          .eq('instructor_id', instructorId)
          .eq('item_type', itemType)
          .eq('item_id', itemId);
      }
    } else {
      const existing = await localDb.list(
        'shared_items',
        'student_id = ? AND instructor_id = ? AND item_type = ? AND item_id = ?',
        [studentId, instructorId, itemType, itemId]
      );

      if (shouldHaveShare) {
        if (existing.length === 0) {
          const newId = generateUUID();
          const dbData = {
            id: newId,
            student_id: studentId,
            instructor_id: instructorId,
            item_type: itemType,
            item_id: itemId,
            edit_access_gat_bandish_ids: [],
          };
          await localDb.insert('shared_items', dbData);
          await queueOfflineOperation('shared_items', 'INSERT', newId, dbData);
        }
      } else {
        if (existing.length > 0) {
          const targetId = existing[0].id;
          await localDb.delete('shared_items', targetId);
          await queueOfflineOperation('shared_items', 'DELETE', targetId, null);
        }
      }
    }
  });

  await Promise.all(writeOps);
};

export const getSharedItemIdsForInstructor = async (
  instructorId: string,
  itemType?: ShareItemType
): Promise<string[]> => {
  if (Platform.OS === 'web') {
    let query = supabase.from('shared_items').select('item_id').eq('instructor_id', instructorId);
    if (itemType) {
      query = query.eq('item_type', itemType);
    }
    const { data, error } = await query;
    if (error) {
      console.error('Error getting shared item IDs for instructor:', error);
      return [];
    }
    return Array.from(new Set(data?.map((row) => row.item_id) ?? []));
  } else {
    let rows = [];
    if (itemType) {
      rows = await localDb.list('shared_items', 'instructor_id = ? AND item_type = ?', [instructorId, itemType]);
    } else {
      rows = await localDb.list('shared_items', 'instructor_id = ?', [instructorId]);
    }
    return Array.from(new Set(rows.map((row) => row.item_id)));
  }
};

// ─── Gat/Bandish Edit Access ──────────────────────────────────

export const syncGatBandishEditAccess = async (
  instructorId: string,
  itemType: ShareItemType,
  itemId: string,
  gatBandishId: string,
  studentIdsToGrant: string[],
  allContextStudentIds: string[]
): Promise<void> => {
  const grantSet = new Set(studentIdsToGrant);

  const writeOps = allContextStudentIds.map(async (studentId) => {
    const shouldHaveAccess = grantSet.has(studentId);

    if (Platform.OS === 'web') {
      const { data: existing } = await supabase
        .from('shared_items')
        .select('id, edit_access_gat_bandish_ids')
        .eq('student_id', studentId)
        .eq('instructor_id', instructorId)
        .eq('item_type', itemType)
        .eq('item_id', itemId)
        .single();

      if (shouldHaveAccess) {
        if (!existing) {
          await supabase.from('shared_items').insert({
            student_id: studentId,
            instructor_id: instructorId,
            item_type: itemType,
            item_id: itemId,
            edit_access_gat_bandish_ids: [gatBandishId],
          });
        } else {
          const currentIds: string[] = existing.edit_access_gat_bandish_ids ?? [];
          if (!currentIds.includes(gatBandishId)) {
            await supabase
              .from('shared_items')
              .update({ edit_access_gat_bandish_ids: [...currentIds, gatBandishId] })
              .eq('id', existing.id);
          }
        }
      } else {
        if (existing) {
          const updated = (existing.edit_access_gat_bandish_ids ?? []).filter(
            (id: string) => id !== gatBandishId
          );
          await supabase
            .from('shared_items')
            .update({ edit_access_gat_bandish_ids: updated })
            .eq('id', existing.id);
        }
      }
    } else {
      const existing = await localDb.list(
        'shared_items',
        'student_id = ? AND instructor_id = ? AND item_type = ? AND item_id = ?',
        [studentId, instructorId, itemType, itemId]
      );

      if (shouldHaveAccess) {
        if (existing.length === 0) {
          const newId = generateUUID();
          const dbData = {
            id: newId,
            student_id: studentId,
            instructor_id: instructorId,
            item_type: itemType,
            item_id: itemId,
            edit_access_gat_bandish_ids: [gatBandishId],
          };
          await localDb.insert('shared_items', dbData);
          await queueOfflineOperation('shared_items', 'INSERT', newId, dbData);
        } else {
          const currentIds: string[] = existing[0].edit_access_gat_bandish_ids ?? [];
          if (!currentIds.includes(gatBandishId)) {
            const updated = [...currentIds, gatBandishId];
            await localDb.update('shared_items', { edit_access_gat_bandish_ids: updated }, existing[0].id);
            await queueOfflineOperation('shared_items', 'UPDATE', existing[0].id, {
              id: existing[0].id,
              edit_access_gat_bandish_ids: updated,
            });
          }
        }
      } else {
        if (existing.length > 0) {
          const currentIds: string[] = existing[0].edit_access_gat_bandish_ids ?? [];
          const updated = currentIds.filter((id) => id !== gatBandishId);
          await localDb.update('shared_items', { edit_access_gat_bandish_ids: updated }, existing[0].id);
          await queueOfflineOperation('shared_items', 'UPDATE', existing[0].id, {
            id: existing[0].id,
            edit_access_gat_bandish_ids: updated,
          });
        }
      }
    }
  });

  await Promise.all(writeOps);
};

// ─── Exercise Collection Edit Access ─────────────────────────

export const syncExerciseCollectionEditAccess = async (
  _instructorId: string,
  collectionId: string,
  studentIdsToGrant: string[],
  allContextStudentIds: string[]
): Promise<void> => {
  let existing: string[] = [];

  if (Platform.OS === 'web') {
    const { data: collection } = await supabase
      .from('exercise_collections')
      .select('edit_access_student_ids')
      .eq('id', collectionId)
      .single();
    existing = collection?.edit_access_student_ids ?? [];
  } else {
    const row = await localDb.get('exercise_collections', collectionId);
    existing = row?.edit_access_student_ids ?? [];
  }

  const grantSet = new Set(studentIdsToGrant);
  let next = [...existing];
  allContextStudentIds.forEach((studentId) => {
    if (grantSet.has(studentId)) {
      if (!next.includes(studentId)) next.push(studentId);
    } else {
      next = next.filter((id) => id !== studentId);
    }
  });

  if (Platform.OS === 'web') {
    await supabase
      .from('exercise_collections')
      .update({ edit_access_student_ids: next })
      .eq('id', collectionId);
  } else {
    await localDb.update('exercise_collections', { edit_access_student_ids: next }, collectionId);
    await queueOfflineOperation('exercise_collections', 'UPDATE', collectionId, {
      id: collectionId,
      edit_access_student_ids: next,
    });
  }
};
