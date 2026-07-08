import { Platform } from 'react-native';
import { supabase } from '../config/supabase';
import { localDb } from '../sqliteDb';
import { queueOfflineOperation } from '../sqliteSync';
import type { ModuleRow } from '../types/database';

export interface Module {
  moduleId: string;
  moduleLabel: string;
  moduleDescription: string;
  moduleDifficultyLevel: 'basic' | 'intermediate' | 'advanced';
  moduleContentItems: any[];
  moduleContent?: any;
  createdBy: string;
  sortOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

const mapModule = (row: any): Module | null => {
  if (!row) return null;
  return {
    moduleId: row.id,
    moduleLabel: row.module_label,
    moduleDescription: row.module_description,
    moduleDifficultyLevel: row.module_difficulty || 'basic',
    moduleContentItems: row.module_content_items || [],
    moduleContent: row.module_content || {},
    createdBy: row.created_by,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

// ─── Module CRUD ──────────────────────────────────────────────

export const createModule = async (
  moduleLabel: string,
  moduleDescription: string,
  contentItems: ModuleRow['module_content_items'],
  createdBy: string,
  moduleDifficulty: ModuleRow['module_difficulty'] = 'basic'
): Promise<string> => {
  const moduleId = generateUUID();
  const dbData = {
    id: moduleId,
    module_label: moduleLabel,
    module_description: moduleDescription,
    module_difficulty: moduleDifficulty,
    module_image: '',
    module_content_items: contentItems.map((item, idx) => ({ ...item, order: idx })),
    module_content: {},
    created_by: createdBy,
  };

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('modules').insert(dbData);
    if (error) throw error;
  } else {
    await localDb.insert('modules', dbData);
    await queueOfflineOperation('modules', 'INSERT', moduleId, dbData);
  }
  return moduleId;
};

export const updateModule = async (
  moduleId: string,
  updates: {
    moduleLabel?: string;
    moduleDescription?: string;
    moduleContentItems?: any[];
    sortOrder?: number;
    moduleDifficultyLevel?: 'basic' | 'intermediate' | 'advanced';
  }
): Promise<void> => {
  const updateData: Record<string, unknown> = { id: moduleId };
  if (updates.moduleLabel !== undefined) updateData.module_label = updates.moduleLabel;
  if (updates.moduleDescription !== undefined) updateData.module_description = updates.moduleDescription;
  if (updates.moduleContentItems !== undefined) {
    updateData.module_content_items = updates.moduleContentItems.map((item, idx) => ({ ...item, order: idx }));
  }
  if (updates.sortOrder !== undefined) updateData.sort_order = updates.sortOrder;
  if (updates.moduleDifficultyLevel !== undefined) updateData.module_difficulty = updates.moduleDifficultyLevel;

  if (Platform.OS === 'web') {
    const { error } = await supabase.from('modules').update(updateData).eq('id', moduleId);
    if (error) throw error;
  } else {
    await localDb.update('modules', updateData, moduleId);
    await queueOfflineOperation('modules', 'UPDATE', moduleId, updateData);
  }
};

export const deleteModule = async (moduleId: string): Promise<void> => {
  if (Platform.OS === 'web') {
    const { error } = await supabase.from('modules').delete().eq('id', moduleId);
    if (error) throw error;
  } else {
    await localDb.delete('modules', moduleId);
    await queueOfflineOperation('modules', 'DELETE', moduleId, null);
  }
};

export const getModuleData = async (moduleId: string): Promise<Module | null> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('modules')
      .select('*')
      .eq('id', moduleId)
      .single();
    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }
    return mapModule(data);
  } else {
    const row = await localDb.get('modules', moduleId);
    return mapModule(row);
  }
};

export const getModulesForInstructor = async (instructorId: string): Promise<Module[]> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('modules')
      .select('*')
      .eq('created_by', instructorId);
    if (error) throw error;
    return (data ?? [])
      .map(mapModule)
      .filter(Boolean)
      .sort((a: any, b: any) => {
        if (a.sortOrder !== undefined && b.sortOrder !== undefined) return a.sortOrder - b.sortOrder;
        if (a.sortOrder !== undefined) return -1;
        if (b.sortOrder !== undefined) return 1;
        return new Date(b.updatedAt || '').getTime() - new Date(a.updatedAt || '').getTime();
      }) as Module[];
  } else {
    const rows = await localDb.list('modules', 'created_by = ?', [instructorId]);
    return rows
      .map(mapModule)
      .filter(Boolean)
      .sort((a: any, b: any) => {
        if (a.sortOrder !== undefined && b.sortOrder !== undefined) return a.sortOrder - b.sortOrder;
        if (a.sortOrder !== undefined) return -1;
        if (b.sortOrder !== undefined) return 1;
        return new Date(b.updatedAt || '').getTime() - new Date(a.updatedAt || '').getTime();
      }) as Module[];
  }
};

export const getModulesByIds = async (moduleIds: string[]): Promise<Module[]> => {
  if (!moduleIds.length) return [];

  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('modules')
      .select('*')
      .in('id', moduleIds);
    if (error) throw error;
    return (data ?? []).map(mapModule).filter(Boolean) as Module[];
  } else {
    const placeholders = moduleIds.map(() => '?').join(',');
    const rows = await localDb.list('modules', `id IN (${placeholders})`, moduleIds);
    return rows.map(mapModule).filter(Boolean) as Module[];
  }
};

export const reorderModules = async (moduleIds: string[]): Promise<void> => {
  if (Platform.OS === 'web') {
    const updates = moduleIds.map((id, idx) =>
      supabase.from('modules').update({ sort_order: idx }).eq('id', id)
    );
    await Promise.all(updates);
  } else {
    for (let idx = 0; idx < moduleIds.length; idx++) {
      const id = moduleIds[idx];
      await localDb.update('modules', { sort_order: idx }, id);
      await queueOfflineOperation('modules', 'UPDATE', id, { id, sort_order: idx });
    }
  }
};

// ─── Exercise Collection Reorder ─────────────────────────────

export const reorderExerciseCollections = async (collectionIds: string[]): Promise<void> => {
  if (Platform.OS === 'web') {
    const updates = collectionIds.map((id, idx) =>
      supabase.from('exercise_collections').update({ sort_order: idx }).eq('id', id)
    );
    await Promise.all(updates);
  } else {
    for (let idx = 0; idx < collectionIds.length; idx++) {
      const id = collectionIds[idx];
      await localDb.update('exercise_collections', { sort_order: idx }, id);
      await queueOfflineOperation('exercise_collections', 'UPDATE', id, { id, sort_order: idx });
    }
  }
};

// ─── Student ↔ Module assignments ────────────────────────────

export const assignModuleToStudent = async (
  studentId: string,
  moduleId: string,
  instructorId: string
): Promise<void> => {
  const linkId = generateUUID();
  const dbDataAssignment = {
    id: generateUUID(),
    student_id: studentId,
    module_id: moduleId,
    assigned_by: instructorId,
  };

  const dbDataLink = {
    id: linkId,
    student_id: studentId,
    instructor_id: instructorId,
    active_status: 1,
  };

  if (Platform.OS === 'web') {
    const { error: assignErr } = await supabase
      .from('student_module_assignments')
      .upsert({ student_id: studentId, module_id: moduleId, assigned_by: instructorId }, {
        onConflict: 'student_id,module_id',
      });
    if (assignErr) throw assignErr;

    const { error: linkErr } = await supabase
      .from('student_instructor_links')
      .upsert({ student_id: studentId, instructor_id: instructorId }, {
        onConflict: 'student_id,instructor_id',
      });
    if (linkErr) throw linkErr;
  } else {
    const assignments = await localDb.list('student_module_assignments', 'student_id = ? AND module_id = ?', [studentId, moduleId]);
    if (assignments.length > 0) {
      await localDb.update('student_module_assignments', { assigned_by: instructorId }, assignments[0].id);
      await queueOfflineOperation('student_module_assignments', 'UPDATE', assignments[0].id, { id: assignments[0].id, assigned_by: instructorId });
    } else {
      await localDb.insert('student_module_assignments', dbDataAssignment);
      await queueOfflineOperation('student_module_assignments', 'INSERT', dbDataAssignment.id, dbDataAssignment);
    }

    const links = await localDb.list('student_instructor_links', 'student_id = ? AND instructor_id = ?', [studentId, instructorId]);
    if (links.length > 0) {
      await localDb.update('student_instructor_links', { active_status: 1 }, links[0].id);
      await queueOfflineOperation('student_instructor_links', 'UPDATE', links[0].id, { id: links[0].id, active_status: true });
    } else {
      await localDb.insert('student_instructor_links', dbDataLink);
      await queueOfflineOperation('student_instructor_links', 'INSERT', linkId, dbDataLink);
    }
  }
};

export const removeModuleFromStudent = async (
  studentId: string,
  moduleId: string,
  _instructorId: string
): Promise<void> => {
  if (Platform.OS === 'web') {
    const { error } = await supabase
      .from('student_module_assignments')
      .delete()
      .eq('student_id', studentId)
      .eq('module_id', moduleId);
    if (error) throw error;
  } else {
    const assignments = await localDb.list('student_module_assignments', 'student_id = ? AND module_id = ?', [studentId, moduleId]);
    if (assignments.length > 0) {
      const targetId = assignments[0].id;
      await localDb.delete('student_module_assignments', targetId);
      await queueOfflineOperation('student_module_assignments', 'DELETE', targetId, null);
    }
  }
};

export const getStudentAssignedModules = async (studentId: string): Promise<string[]> => {
  if (Platform.OS === 'web') {
    const { data, error } = await supabase
      .from('student_module_assignments')
      .select('module_id')
      .eq('student_id', studentId);
    if (error) throw error;
    return data?.map((r) => r.module_id) ?? [];
  } else {
    const rows = await localDb.list('student_module_assignments', 'student_id = ?', [studentId]);
    return rows.map((r) => r.module_id);
  }
};


