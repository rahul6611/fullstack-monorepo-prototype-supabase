import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, where, getDocs, orderBy, arrayRemove } from 'firebase/firestore';
import { db } from '../config/firebase';
import { serverTimestamp } from 'firebase/firestore';
import type { Module, ModuleContentItem, StudentModuleAssignment } from '../types/module';
import type { User, StudentUser, InstructorUser } from '../types/user';

const uuidv4 = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;


// ─── Module CRUD ───────────────────────────────────────────────

export const createModule = async (
  moduleLabel: string,
  moduleDescription: string,
  contentItems: ModuleContentItem[],
  createdBy: string,
  moduleDifficultyLevel: string = 'basic',
): Promise<string> => {
  const moduleId = uuidv4();
  const moduleRef = doc(db, 'modules', moduleId);

  const moduleData: Module = {
    moduleId,
    moduleLabel,
    moduleDescription,
    moduleDifficultyLevel: moduleDifficultyLevel as any,
    moduleImage: '',
    moduleContent: {},
    moduleContentItems: contentItems.map((item, idx) => ({ ...item, order: idx })),
    createdBy,
  };

  await setDoc(moduleRef, {
    ...moduleData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return moduleId;
};

export const updateModule = async (
  moduleId: string,
  updates: Partial<Pick<Module, 'moduleLabel' | 'moduleDescription' | 'moduleContentItems' | 'order' | 'moduleDifficultyLevel'>>,
): Promise<void> => {
  const ref = doc(db, 'modules', moduleId);
  const updateData: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (updates.moduleLabel !== undefined) updateData.moduleLabel = updates.moduleLabel;
  if (updates.moduleDescription !== undefined) updateData.moduleDescription = updates.moduleDescription;
  if (updates.moduleContentItems !== undefined) {
    updateData.moduleContentItems = updates.moduleContentItems.map((item, idx) => ({ ...item, order: idx }));
  }
  if (updates.order !== undefined) updateData.order = updates.order;
  if (updates.moduleDifficultyLevel !== undefined) updateData.moduleDifficultyLevel = updates.moduleDifficultyLevel;

  await updateDoc(ref, updateData);
};

export const deleteModule = async (moduleId: string): Promise<void> => {
  const ref = doc(db, 'modules', moduleId);
  await deleteDoc(ref);
};

export const getModulesForInstructor = async (instructorId: string): Promise<Module[]> => {
  const modulesRef = collection(db, 'modules');
  // Removing orderBy('updatedAt', 'desc') to avoid requiring a manually created compound index
  const q = query(modulesRef, where('createdBy', '==', instructorId));
  const snapshot = await getDocs(q);
  
  const modules = snapshot.docs.map((d) => ({
    moduleId: d.id,
    ...(d.data() as Omit<Module, 'moduleId'>),
  }));

  // Sort by 'order' first (if available), then fallback to 'updatedAt' or 'createdAt'
  return modules.sort((a, b) => {
    if (a.order !== undefined && b.order !== undefined) {
      return a.order - b.order;
    }
    if (a.order !== undefined) return -1;
    if (b.order !== undefined) return 1;

    const dateA = a.updatedAt?.toDate?.() || a.createdAt?.toDate?.() || new Date(0);
    const dateB = b.updatedAt?.toDate?.() || b.createdAt?.toDate?.() || new Date(0);
    return dateB.getTime() - dateA.getTime();
  });
};

export const reorderModules = async (moduleIds: string[]): Promise<void> => {
  const updates = moduleIds.map((id, idx) => {
    const ref = doc(db, 'modules', id);
    return updateDoc(ref, { order: idx, updatedAt: serverTimestamp() });
  });
  await Promise.all(updates);
};


// ─── Exercise Collection Reorder ───────────────────────────────

export const reorderExerciseCollections = async (collectionIds: string[]): Promise<void> => {
  const updates = collectionIds.map((id, idx) => {
    const ref = doc(db, 'exerciseCollections', id);
    return updateDoc(ref, { order: idx, updatedAt: serverTimestamp() });
  });
  await Promise.all(updates);
};


// ─── Assign Modules to Students ────────────────────────────────

export const assignModuleToStudent = async (
  studentId: string,
  moduleId: string,
  instructorId: string
): Promise<void> => {
  try {
    const studentDocRef = doc(db, 'users', studentId);
    const studentDoc = await getDoc(studentDocRef);
    
    if (!studentDoc.exists()) {
      throw new Error('Student not found');
    }

    const studentData = studentDoc.data() as StudentUser;
    const assignedModules = studentData.assignedModules || [];
    
    if (!assignedModules.includes(moduleId)) {
      await updateDoc(studentDocRef, {
        assignedModules: [...assignedModules, moduleId]
      });
    }
    const instructorIds = studentData.instructorIds || [];
    if (!instructorIds.includes(instructorId)) {
      await updateDoc(studentDocRef, {
        instructorIds: [...instructorIds, instructorId]
      });
    }

 
    const instructorDocRef = doc(db, 'users', instructorId);
    const instructorDoc = await getDoc(instructorDocRef);
    
    if (instructorDoc.exists()) {
      const instructorData = instructorDoc.data() as InstructorUser;
      const studentsArray = instructorData.studentsArray || [];
      
      const studentExists = studentsArray.some(s => s.studentId === studentId);
      
      if (!studentExists) {
        await updateDoc(instructorDocRef, {
          studentsArray: [
            ...studentsArray,
            {
              studentId,
              studentJoiningDate: new Date().toISOString().split('T')[0],
              studentActiveStatus: true
            }
          ]
        });
      }
    }
  } catch (error) {
    console.error('Error assigning module to student:', error);
    throw error;
  }
};

export const getModulesByIds = async (moduleIds: string[]): Promise<Module[]> => {
  if (moduleIds.length === 0) return [];
  
  try {
    const modulesRef = collection(db, 'modules');
    // Firestore 'in' query supports up to 10 items. For more, we'd need to batch.
    // However, usually assigned modules are few. If more than 10, we'll need batching.
    const batches = [];
    while (moduleIds.length > 0) {
      batches.push(moduleIds.splice(0, 10));
    }
    
    const results: Module[] = [];
    for (const batch of batches) {
      const q = query(modulesRef, where('moduleId', 'in', batch));
      const snapshot = await getDocs(q);
      snapshot.forEach(d => {
        results.push({
          moduleId: d.id,
          ...(d.data() as Omit<Module, 'moduleId'>)
        });
      });
    }
    
    return results;
  } catch (error) {
    console.error('Error fetching modules by ids:', error);
    throw error;
  }
};


export const removeModuleFromStudent = async (
  studentId: string,
  moduleId: string,
  instructorId: string
): Promise<void> => {
  try {
    const studentDocRef = doc(db, 'users', studentId);
    const studentDoc = await getDoc(studentDocRef);
    
    if (!studentDoc.exists()) {
      throw new Error('Student not found');
    }

    const studentData = studentDoc.data() as StudentUser;
    const assignedModules = studentData.assignedModules || [];
    
    if (assignedModules.includes(moduleId)) {
      await updateDoc(studentDocRef, {
        assignedModules: assignedModules.filter(id => id !== moduleId)
      });
    }
  } catch (error) {
    console.error('Error removing module from student:', error);
    throw error;
  }
};


export const getStudentAssignedModules = async (studentId: string): Promise<string[]> => {
  try {
    const studentDoc = await getDoc(doc(db, 'users', studentId));
    if (studentDoc.exists()) {
      const studentData = studentDoc.data() as StudentUser;
      return studentData.assignedModules || [];
    }
    return [];
  } catch (error) {
    console.error('Error getting student assigned modules:', error);
    throw error;
  }
};


export const getInstructorStudents = async (instructorId: string): Promise<Array<StudentUser & { firebaseUid: string }>> => {
  try {
    const q = query(
      collection(db, 'users'),
      where('accountType', '==', 'Student'),
      where('instructorIds', 'array-contains', instructorId)
    );
    
    const querySnapshot = await getDocs(q);
    const students: Array<StudentUser & { firebaseUid: string }> = [];
    querySnapshot.forEach((doc) => {
      students.push({
        ...doc.data() as StudentUser,
        firebaseUid: doc.id
      });
    });
    
    return students;
  } catch (error) {
    console.error('Error getting instructor students:', error);
    throw error;
  }
};

export const linkStudentToInstructor = async (
  studentId: string,
  instructorId: string
): Promise<void> => {
  try {
    const studentDocRef = doc(db, 'users', studentId);
    const studentDoc = await getDoc(studentDocRef);
    
    if (!studentDoc.exists()) {
      throw new Error('Student not found');
    }

    const studentData = studentDoc.data() as StudentUser;
    const instructorIds = studentData.instructorIds || [];
    
    if (!instructorIds.includes(instructorId)) {
      await updateDoc(studentDocRef, {
        instructorIds: [...instructorIds, instructorId]
      });
    }

    const instructorDocRef = doc(db, 'users', instructorId);
    const instructorDoc = await getDoc(instructorDocRef);
    
    if (instructorDoc.exists()) {
      const instructorData = instructorDoc.data() as InstructorUser;
      const studentsArray = instructorData.studentsArray || [];
      
      const studentExists = studentsArray.some(s => s.studentId === studentId);
      
      if (!studentExists) {
        await updateDoc(instructorDocRef, {
          studentsArray: [
            ...studentsArray,
            {
              studentId,
              studentJoiningDate: new Date().toISOString().split('T')[0],
              studentActiveStatus: true
            }
          ]
        });
      }
    }
  } catch (error) {
    console.error('Error linking student to instructor:', error);
    throw error;
  }
};

export const unlinkStudentFromInstructor = async (
  studentId: string,
  instructorId: string
): Promise<void> => {
  try {
    const studentDocRef = doc(db, 'users', studentId);
    await updateDoc(studentDocRef, {
      instructorIds: arrayRemove(instructorId),
    });

    const instructorDocRef = doc(db, 'users', instructorId);
    const instructorDoc = await getDoc(instructorDocRef);
    if (instructorDoc.exists()) {
      const instructorData = instructorDoc.data() as InstructorUser;
      const studentsArray = instructorData.studentsArray || [];
      const updatedStudents = studentsArray.filter(
        (s) => s.studentId === undefined || s.studentId !== studentId
      );
      await updateDoc(instructorDocRef, {
        studentsArray: updatedStudents,
      });
    }
  } catch (error) {
    console.error('Error unlinking student from instructor:', error);
    throw error;
  }
};
