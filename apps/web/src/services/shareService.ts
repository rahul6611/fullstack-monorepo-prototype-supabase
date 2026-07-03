import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { StudentUser, StudentUserSharedItem, InstructorUser, InstructorUserSharedItem } from '../types/user';

export type ShareItemType = 'raag' | 'song' | 'taal' | 'exerciseCollection';

export const syncItemShareWithStudents = async (
  instructorId: string,
  itemType: ShareItemType,
  itemId: string,
  studentIdsToShare: string[],
  allContextStudentIds: string[]
): Promise<void> => {
  const writePromises = allContextStudentIds.map(async (studentId) => {
    const shouldHaveShare = studentIdsToShare.includes(studentId);

    const studentRef = doc(db, 'users', studentId);
    const snap = await getDoc(studentRef);
    if (!snap.exists()) return;

    const data = snap.data() as StudentUser;
    const existingItems: StudentUserSharedItem[] = data.sharedItems || [];

    const existingItemIndex = existingItems.findIndex(
      (item) =>
        item.itemType === itemType &&
        item.itemId === itemId &&
        item.instructorId === instructorId
    );

    if (shouldHaveShare) {
      if (existingItemIndex === -1) {
        const newItem: StudentUserSharedItem = {
          itemType,
          itemId,
          instructorId,
          createdAt: new Date().toISOString()
        };
        await updateDoc(studentRef, {
          sharedItems: [...existingItems, newItem]
        });
      }
     
    } else {
      if (existingItemIndex !== -1) {
        const newItems = existingItems.filter((_, index) => index !== existingItemIndex);
        await updateDoc(studentRef, {
          sharedItems: newItems
        });
      }
    }
  });

  await Promise.all(writePromises);
};

export const getSharedItemIdsForStudent = async (
  studentId: string,
  itemType?: ShareItemType
): Promise<string[]> => {
  const studentRef = doc(db, 'users', studentId);
  const snap = await getDoc(studentRef);
  if (!snap.exists()) {
    return [];
  }

  const data = snap.data() as StudentUser;
  const items: StudentUserSharedItem[] = data.sharedItems || [];

  const filtered = itemType
    ? items.filter((item) => item.itemType === itemType)
    : items;

  const ids = Array.from(new Set(filtered.map((item) => item.itemId)));
  return ids;
};

export const syncItemShareWithInstructors = async (
  studentId: string,
  itemType: ShareItemType,
  itemId: string,
  instructorIdsToShare: string[],
  allContextInstructorIds: string[]
): Promise<void> => {
  const writePromises = allContextInstructorIds.map(async (instructorId) => {
    const shouldHaveShare = instructorIdsToShare.includes(instructorId);

    const instructorRef = doc(db, 'users', instructorId);
    const snap = await getDoc(instructorRef);
    if (!snap.exists()) return;

    const data = snap.data() as InstructorUser;
    const existingItems: InstructorUserSharedItem[] = data.sharedItemsFromStudents || [];

    const existingItemIndex = existingItems.findIndex(
      (item) =>
        item.itemType === itemType &&
        item.itemId === itemId &&
        item.studentId === studentId
    );

    if (shouldHaveShare) {
      if (existingItemIndex === -1) {
        const newItem: InstructorUserSharedItem = {
          itemType,
          itemId,
          studentId,
          createdAt: new Date().toISOString()
        };
        await updateDoc(instructorRef, {
          sharedItemsFromStudents: [...existingItems, newItem]
        });
      }
    } else {
      if (existingItemIndex !== -1) {
        const newItems = existingItems.filter((_, index) => index !== existingItemIndex);
        await updateDoc(instructorRef, {
          sharedItemsFromStudents: newItems
        });
      }
    }
  });

  await Promise.all(writePromises);
};

export const getSharedItemIdsForInstructor = async (
  instructorId: string,
  itemType?: ShareItemType
): Promise<string[]> => {
  const instructorRef = doc(db, 'users', instructorId);
  const snap = await getDoc(instructorRef);
  if (!snap.exists()) {
    return [];
  }

  const data = snap.data() as InstructorUser;
  const items: InstructorUserSharedItem[] = data.sharedItemsFromStudents || [];

  const filtered = itemType
    ? items.filter((item) => item.itemType === itemType)
    : items;

  const ids = Array.from(new Set(filtered.map((item) => item.itemId)));
  return ids;
};

export const syncGatBandishEditAccess = async (
  instructorId: string,
  itemType: ShareItemType,
  itemId: string,
  gatBandishId: string,
  studentIdsToGrant: string[],
  allContextStudentIds: string[]
): Promise<void> => {
  const writePromises = allContextStudentIds.map(async (studentId) => {
    const shouldHaveAccess = studentIdsToGrant.includes(studentId);

    const studentRef = doc(db, 'users', studentId);
    const snap = await getDoc(studentRef);
    if (!snap.exists()) return;

    const data = snap.data() as StudentUser;
    const existingItems: StudentUserSharedItem[] = data.sharedItems || [];
    const sharedItemIndex = existingItems.findIndex(
      (item) =>
        item.itemType === itemType &&
        item.itemId === itemId &&
        item.instructorId === instructorId
    );

    const legacyRaagIndex =
      itemType !== 'raag'
        ? existingItems.findIndex(
            (item) =>
              item.itemType === 'raag' &&
              item.itemId === itemId &&
              item.instructorId === instructorId
          )
        : -1;

    let nextItems: StudentUserSharedItem[];

    if (shouldHaveAccess) {
      if (sharedItemIndex === -1 && legacyRaagIndex === -1) {
        const newItem: StudentUserSharedItem = {
          itemType,
          itemId,
          instructorId,
          createdAt: new Date().toISOString(),
          editAccessGatBandishIds: [gatBandishId]
        };
        nextItems = [...existingItems, newItem];
      } else {
        const indexToUpdate = sharedItemIndex !== -1 ? sharedItemIndex : legacyRaagIndex;
        const existing = existingItems[indexToUpdate];
        const existingIds = existing.editAccessGatBandishIds || [];
        if (existingIds.includes(gatBandishId)) {
          if (legacyRaagIndex !== -1 && sharedItemIndex === -1 && itemType !== 'raag') {
            const migrated: StudentUserSharedItem = {
              ...existing,
              itemType,
              editAccessGatBandishIds: existingIds
            };
            nextItems = [...existingItems];
            nextItems[legacyRaagIndex] = migrated;
            await updateDoc(studentRef, { sharedItems: nextItems });
          }
          return;
        }

        const updated: StudentUserSharedItem = {
          ...existing,
          itemType: sharedItemIndex !== -1 ? existing.itemType : itemType,
          editAccessGatBandishIds: [...existingIds, gatBandishId]
        };
        nextItems = [...existingItems];
        nextItems[indexToUpdate] = updated;
      }
    } else {
      const indexToUpdate =
        sharedItemIndex !== -1 ? sharedItemIndex : legacyRaagIndex;
      if (indexToUpdate === -1) return;

      const existing = existingItems[indexToUpdate];
      const existingIds = existing.editAccessGatBandishIds || [];
      if (!existingIds.includes(gatBandishId)) return;

      const updatedIds = existingIds.filter((id) => id !== gatBandishId);
      const updated: StudentUserSharedItem = {
        ...existing,
        editAccessGatBandishIds: updatedIds
      };
      nextItems = [...existingItems];
      nextItems[indexToUpdate] = updated;
    }

    await updateDoc(studentRef, { sharedItems: nextItems });
  });

  await Promise.all(writePromises);
};

export const syncExerciseCollectionEditAccess = async (
  instructorId: string,
  collectionId: string,
  studentIdsToGrant: string[],
  allContextStudentIds: string[]
): Promise<void> => {
  const collectionRef = doc(db, 'exerciseCollections', collectionId);
  const collectionSnap = await getDoc(collectionRef);
  const existingEditIds: string[] = collectionSnap.exists()
    ? (collectionSnap.data()?.editAccessStudentIds || [])
    : [];

  const grantSet = new Set(studentIdsToGrant);
  let nextEditIds = [...existingEditIds];
  allContextStudentIds.forEach((studentId) => {
    if (grantSet.has(studentId)) {
      if (!nextEditIds.includes(studentId)) {
        nextEditIds.push(studentId);
      }
    } else {
      nextEditIds = nextEditIds.filter((id) => id !== studentId);
    }
  });

  const writePromises = allContextStudentIds.map(async (studentId) => {
    const shouldHaveAccess = grantSet.has(studentId);

    const studentRef = doc(db, 'users', studentId);
    const snap = await getDoc(studentRef);
    if (!snap.exists()) return;

    const data = snap.data() as StudentUser;
    const existingItems: StudentUserSharedItem[] = data.sharedItems || [];
    const itemIndex = existingItems.findIndex(
      (item) =>
        item.itemType === 'exerciseCollection' &&
        item.itemId === collectionId &&
        item.instructorId === instructorId
    );

    let nextItems: StudentUserSharedItem[];

    if (shouldHaveAccess) {
      if (itemIndex === -1) {
        const newItem: StudentUserSharedItem = {
          itemType: 'exerciseCollection',
          itemId: collectionId,
          instructorId,
          createdAt: new Date().toISOString(),
          hasEditAccess: true
        };
        nextItems = [...existingItems, newItem];
      } else {
        const existing = existingItems[itemIndex];
        if (existing.hasEditAccess === true) return;

        const updated: StudentUserSharedItem = {
          ...existing,
          hasEditAccess: true
        };
        nextItems = [...existingItems];
        nextItems[itemIndex] = updated;
      }
    } else {
      nextEditIds = nextEditIds.filter((id) => id !== studentId);

      if (itemIndex === -1) return;

      const existing = existingItems[itemIndex];
      if (!existing.hasEditAccess) return;

      const updated: StudentUserSharedItem = {
        ...existing,
        hasEditAccess: false
      };
      nextItems = [...existingItems];
      nextItems[itemIndex] = updated;
    }

    await updateDoc(studentRef, { sharedItems: nextItems });
  });

  await Promise.all(writePromises);

  if (collectionSnap.exists()) {
    await updateDoc(collectionRef, { editAccessStudentIds: nextEditIds });
  }
};

