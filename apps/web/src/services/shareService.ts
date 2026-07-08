import { supabase } from '../config/supabase';
import type { SharedItemRow } from '../types/database';

export type ShareItemType = 'raag' | 'song' | 'taal' | 'exerciseCollection';

export const syncItemShareWithStudents = async (
  instructorId: string,
  itemType: ShareItemType,
  itemId: string,
  studentIdsToShare: string[],
  allContextStudentIds: string[],
): Promise<void> => {
  const grantSet = new Set(studentIdsToShare);

  const writeOps = allContextStudentIds.map(async (studentId) => {
    const shouldHaveShare = grantSet.has(studentId);

    if (shouldHaveShare) {
      const { error } = await supabase.from('shared_items').upsert(
        {
          student_id: studentId,
          instructor_id: instructorId,
          item_type: itemType,
          item_id: itemId,
        },
        { onConflict: 'student_id,instructor_id,item_type,item_id', ignoreDuplicates: true },
      );
      if (error) console.error('Error sharing item with student:', error);
    } else {
      const { error } = await supabase
        .from('shared_items')
        .delete()
        .eq('student_id', studentId)
        .eq('instructor_id', instructorId)
        .eq('item_type', itemType)
        .eq('item_id', itemId);
      if (error) console.error('Error unsharing item from student:', error);
    }
  });

  await Promise.all(writeOps);
};

export const getSharedItemIdsForStudent = async (
  studentId: string,
  itemType?: ShareItemType,
): Promise<string[]> => {
  let query = supabase
    .from('shared_items')
    .select('item_id')
    .eq('student_id', studentId);

  if (itemType) {
    query = query.eq('item_type', itemType);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error getting shared item IDs for student:', error);
    return [];
  }

  const ids = Array.from(new Set(data?.map((row) => row.item_id) ?? []));
  return ids;
};

export const syncItemShareWithInstructors = async (
  studentId: string,
  itemType: ShareItemType,
  itemId: string,
  instructorIdsToShare: string[],
  allContextInstructorIds: string[],
): Promise<void> => {
  const grantSet = new Set(instructorIdsToShare);

  const writeOps = allContextInstructorIds.map(async (instructorId) => {
    const shouldHaveShare = grantSet.has(instructorId);

    if (shouldHaveShare) {
      await supabase.from('shared_items').upsert(
        {
          student_id: studentId,
          instructor_id: instructorId,
          item_type: itemType,
          item_id: itemId,
        },
        { onConflict: 'student_id,instructor_id,item_type,item_id', ignoreDuplicates: true },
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
  });

  await Promise.all(writeOps);
};

export const getSharedItemIdsForInstructor = async (
  instructorId: string,
  itemType?: ShareItemType,
): Promise<string[]> => {
  let query = supabase
    .from('shared_items')
    .select('item_id')
    .eq('instructor_id', instructorId);

  if (itemType) {
    query = query.eq('item_type', itemType);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error getting shared item IDs for instructor:', error);
    return [];
  }

  return Array.from(new Set(data?.map((row) => row.item_id) ?? []));
};

export const syncGatBandishEditAccess = async (
  instructorId: string,
  itemType: ShareItemType,
  itemId: string,
  gatBandishId: string,
  studentIdsToGrant: string[],
  allContextStudentIds: string[],
): Promise<void> => {
  const grantSet = new Set(studentIdsToGrant);

  const writeOps = allContextStudentIds.map(async (studentId) => {
    const shouldHaveAccess = grantSet.has(studentId);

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
          (id: string) => id !== gatBandishId,
        );
        await supabase
          .from('shared_items')
          .update({ edit_access_gat_bandish_ids: updated })
          .eq('id', existing.id);
      }
    }
  });

  await Promise.all(writeOps);
};
  
export const syncExerciseCollectionEditAccess = async (
  _instructorId: string,
  collectionId: string,
  studentIdsToGrant: string[],
  allContextStudentIds: string[],
): Promise<void> => {
  const { data: collection } = await supabase
    .from('exercise_collections')
    .select('edit_access_student_ids')
    .eq('id', collectionId)
    .single();

  const existing: string[] = collection?.edit_access_student_ids ?? [];
  const grantSet = new Set(studentIdsToGrant);

  let next = [...existing];
  allContextStudentIds.forEach((studentId) => {
    if (grantSet.has(studentId)) {
      if (!next.includes(studentId)) next.push(studentId);
    } else {
      next = next.filter((id) => id !== studentId);
    }
  });

  await supabase
    .from('exercise_collections')
    .update({ edit_access_student_ids: next })
    .eq('id', collectionId);
};
