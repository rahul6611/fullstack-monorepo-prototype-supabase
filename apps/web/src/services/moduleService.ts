import { supabase } from '../config/supabase';
import type { ModuleRow, StudentModuleAssignmentRow } from '../types/database';
import type { Module } from '../types/module';

export const mapModuleRowToModule = (row: any): Module | null => {
  if (!row) return null;
  return {
    moduleId: row.id,
    moduleLabel: row.module_label || '',
    moduleDifficultyLevel: row.module_difficulty || 'basic',
    moduleImage: row.module_image || '',
    moduleDescription: row.module_description || '',
    moduleContent: row.module_content || {},
    moduleContentItems: (row.module_content_items || []).map((item: any) => ({
      id: item.id || '',
      type: item.type || '',
      contentId: item.contentId || item.content_id || '',
      parentContentId: item.parentContentId || item.parent_content_id,
      contentName: item.contentName || item.content_name || '',
      description: item.description,
      order: item.order || 0,
    })),
    createdBy: row.created_by,
    order: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

// ─── Module CRUD ──────────────────────────────────────────────

export const createModule = async (
  moduleLabel: string,
  moduleDescription: string,
  contentItems: any[],
  createdBy: string,
  moduleDifficulty: string = 'basic',
): Promise<string> => {
  const { data, error } = await supabase
    .from('modules')
    .insert({
      module_label: moduleLabel,
      module_description: moduleDescription,
      module_difficulty: moduleDifficulty,
      module_image: '',
      module_content_items: contentItems.map((item, idx) => ({
        id: item.id || '',
        type: item.type || '',
        content_id: item.contentId || item.content_id || '',
        parent_content_id: item.parentContentId || item.parent_content_id || null,
        content_name: item.contentName || item.content_name || '',
        description: item.description || '',
        order: idx,
      })),
      module_content: {},
      created_by: createdBy,
    })
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
};

export const updateModule = async (
  moduleId: string,
  updates: any,
): Promise<void> => {
  const updateData: Record<string, unknown> = {};
  if (updates.moduleLabel !== undefined) updateData.module_label = updates.moduleLabel;
  if (updates.moduleDescription !== undefined) updateData.module_description = updates.moduleDescription;
  if (updates.moduleContentItems !== undefined) {
    updateData.module_content_items = updates.moduleContentItems.map((item: any, idx: number) => ({
      id: item.id || '',
      type: item.type || '',
      content_id: item.contentId || item.content_id || '',
      parent_content_id: item.parentContentId || item.parent_content_id || null,
      content_name: item.contentName || item.content_name || '',
      description: item.description || '',
      order: idx,
    }));
  }
  if (updates.order !== undefined) updateData.sort_order = updates.order;
  if (updates.moduleDifficultyLevel !== undefined) updateData.module_difficulty = updates.moduleDifficultyLevel;

  const { error } = await supabase.from('modules').update(updateData).eq('id', moduleId);
  if (error) throw error;
};

export const deleteModule = async (moduleId: string): Promise<void> => {
  const { error } = await supabase.from('modules').delete().eq('id', moduleId);
  if (error) throw error;
};

export const getModulesForInstructor = async (instructorId: string): Promise<Module[]> => {
  const { data, error } = await supabase
    .from('modules')
    .select('*')
    .eq('created_by', instructorId);

  if (error) throw error;

  const mapped = (data ?? []).map(mapModuleRowToModule).filter(Boolean) as Module[];
  return mapped.sort((a, b) => {
    if (a.order !== null && a.order !== undefined && b.order !== null && b.order !== undefined) return a.order - b.order;
    if (a.order !== null && a.order !== undefined) return -1;
    if (b.order !== null && b.order !== undefined) return 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
};

export const getModulesByIds = async (moduleIds: string[]): Promise<Module[]> => {
  if (!moduleIds.length) return [];

  const { data, error } = await supabase
    .from('modules')
    .select('*')
    .in('id', moduleIds);

  if (error) throw error;
  return (data ?? []).map(mapModuleRowToModule).filter(Boolean) as Module[];
};

export const reorderModules = async (moduleIds: string[]): Promise<void> => {
  const updates = moduleIds.map((id, idx) =>
    supabase.from('modules').update({ sort_order: idx }).eq('id', id),
  );
  await Promise.all(updates);
};

// ─── Exercise Collection Reorder ─────────────────────────────

export const reorderExerciseCollections = async (collectionIds: string[]): Promise<void> => {
  const updates = collectionIds.map((id, idx) =>
    supabase.from('exercise_collections').update({ sort_order: idx }).eq('id', id),
  );
  await Promise.all(updates);
};

// ─── Student ↔ Module assignments ────────────────────────────

export const assignModuleToStudent = async (
  studentId: string,
  moduleId: string,
  instructorId: string,
): Promise<void> => {
  // Upsert module assignment
  const { error: assignErr } = await supabase
    .from('student_module_assignments')
    .upsert({ student_id: studentId, module_id: moduleId, assigned_by: instructorId }, {
      onConflict: 'student_id,module_id',
    });
  if (assignErr) throw assignErr;

  // Ensure student-instructor link exists
  const { error: linkErr } = await supabase
    .from('student_instructor_links')
    .upsert({ student_id: studentId, instructor_id: instructorId }, {
      onConflict: 'student_id,instructor_id',
    });
  if (linkErr) throw linkErr;
};

export const removeModuleFromStudent = async (
  studentId: string,
  moduleId: string,
  _instructorId: string,
): Promise<void> => {
  const { error } = await supabase
    .from('student_module_assignments')
    .delete()
    .eq('student_id', studentId)
    .eq('module_id', moduleId);

  if (error) throw error;
};

export const getStudentAssignedModules = async (studentId: string): Promise<string[]> => {
  const { data, error } = await supabase
    .from('student_module_assignments')
    .select('module_id')
    .eq('student_id', studentId);

  if (error) throw error;
  return data?.map((r) => r.module_id) ?? [];
};

// ─── Instructor ↔ Student links ───────────────────────────────

export const getInstructorStudents = async (instructorId: string) => {
  const { data, error } = await supabase
    .from('student_instructor_links')
    .select('student_id, active_status, joining_date, users!student_instructor_links_student_id_fkey(*, student_module_assignments(module_id))')
    .eq('instructor_id', instructorId)
    .eq('active_status', true);

  if (error) throw error;

  return (data ?? []).map((row: any) => {
    const user = Array.isArray(row.users) ? row.users[0] : row.users;
    if (!user) return null;
    return {
      userId: user.id,
      firebaseUid: user.id,
      firstName: user.first_name,
      lastName: user.last_name,
      emailAddress: user.email_address,
      accountType: 'Student' as const,
      joiningDate: row.joining_date,
      activeStatus: !!row.active_status,
      musicSubStyleTypes: user.music_sub_style_types || [],
      assignedModules: (user.student_module_assignments || []).map((a: any) => a.module_id),
    };
  }).filter(Boolean);
};

export const linkStudentToInstructor = async (
  studentId: string,
  instructorId: string,
): Promise<void> => {
  const { error } = await supabase
    .from('student_instructor_links')
    .upsert({ student_id: studentId, instructor_id: instructorId }, {
      onConflict: 'student_id,instructor_id',
    });
  if (error) throw error;
};

export const unlinkStudentFromInstructor = async (
  studentId: string,
  instructorId: string,
): Promise<void> => {
  const { error } = await supabase
    .from('student_instructor_links')
    .delete()
    .eq('student_id', studentId)
    .eq('instructor_id', instructorId);

  if (error) throw error;
};
