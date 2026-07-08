import type * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

let dbInstance: SQLite.SQLiteDatabase | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase | null> {
  if (Platform.OS === 'web') return null;
  if (!dbInstance) {
    const SQLiteModule = require('expo-sqlite');
    dbInstance = await SQLiteModule.openDatabaseAsync('musicapp.db');
  }
  return dbInstance;
}

const JSON_COLUMNS: Record<string, string[]> = {
  users: ['preferences', 'hidden_system_defaults', 'shared_items_from_students', 'music_sub_style_types'],
  shared_items: ['edit_access_gat_bandish_ids'],
  music_items: ['detail_table', 'music_sub_style_types'],
  music_item_uploads: ['likes'],
  music_item_notations: ['notation_data'],
  gat_bandish_media: ['likes'],
  exercise_collections: ['exercises', 'levels', 'images', 'pattern_input', 'edit_access_student_ids'],
  modules: ['module_content_items', 'module_content'],
  class_assignments: ['assignments', 'part_minutes'],
  performances: ['likes'],
  community_posts: ['likes'],
  bols: ['data']
};

const BOOLEAN_COLUMNS: Record<string, string[]> = {
  users: ['is_temporary'],
  student_instructor_links: ['active_status'],
  shared_items: ['has_edit_access'],
  music_items: ['is_system_default'],
  exercise_collections: ['has_stroke', 'is_system_default'],
  student_module_assignments: ['completed'],
  performances: ['is_instructor_media']
};

export function prepareForSqlite(table: string, data: Record<string, any>): Record<string, any> {
  const prepared = { ...data };
  const jsonCols = JSON_COLUMNS[table] || [];
  const boolCols = BOOLEAN_COLUMNS[table] || [];

  for (const key of Object.keys(prepared)) {
    if (prepared[key] === undefined) {
      delete prepared[key];
      continue;
    }
    if (jsonCols.includes(key) && prepared[key] !== null && typeof prepared[key] !== 'string') {
      prepared[key] = JSON.stringify(prepared[key]);
    }
    if (boolCols.includes(key) || typeof prepared[key] === 'boolean') {
      prepared[key] = prepared[key] ? 1 : 0;
    }
  }
  return prepared;
}

export function parseFromSqlite(table: string, row: Record<string, any>): Record<string, any> {
  if (!row) return row;
  const parsed = { ...row };
  const jsonCols = JSON_COLUMNS[table] || [];
  const boolCols = BOOLEAN_COLUMNS[table] || [];

  for (const key of Object.keys(parsed)) {
    if (jsonCols.includes(key) && parsed[key]) {
      try {
        parsed[key] = JSON.parse(parsed[key]);
      } catch (e) {
        console.warn(`Failed to parse JSON for column ${key} in table ${table}:`, e);
      }
    }
    if (boolCols.includes(key)) {
      parsed[key] = parsed[key] === 1 || parsed[key] === '1' || parsed[key] === true;
    }
  }
  return parsed;
}

export async function initSqliteDb(): Promise<void> {
  const db = await getDb();
  if (!db) return;

  console.log('⚡ Initializing local SQLite database schema...');

  await db.execAsync('PRAGMA foreign_keys = ON;');

  // Users table
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      first_name TEXT DEFAULT '',
      last_name TEXT DEFAULT '',
      email_address TEXT NOT NULL,
      account_type TEXT NOT NULL,
      music_sub_style_types TEXT DEFAULT '[]',
      preferences TEXT DEFAULT '{}',
      hidden_system_defaults TEXT DEFAULT '{}',
      status TEXT,
      invitation_type TEXT,
      invitation_token TEXT,
      invitation_expires_at TEXT,
      invitation_accepted_at TEXT,
      is_temporary INTEGER DEFAULT 0,
      invited_by_instructor_id TEXT,
      shared_items_from_students TEXT DEFAULT '[]',
      created_at TEXT,
      updated_at TEXT
    );
  `);

  // Student instructor links
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS student_instructor_links (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      instructor_id TEXT NOT NULL,
      joining_date TEXT,
      active_status INTEGER DEFAULT 1,
      created_at TEXT,
      UNIQUE(student_id, instructor_id)
    );
  `);

  // Shared items
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS shared_items (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      instructor_id TEXT NOT NULL,
      item_type TEXT NOT NULL,
      item_id TEXT NOT NULL,
      edit_access_gat_bandish_ids TEXT DEFAULT '[]',
      has_edit_access INTEGER DEFAULT 0,
      created_at TEXT,
      UNIQUE(student_id, instructor_id, item_type, item_id)
    );
  `);

  // Music items
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS music_items (
      id TEXT PRIMARY KEY,
      item_type TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      hero_image TEXT DEFAULT '',
      detail_table TEXT DEFAULT '[]',
      source_item_id TEXT,
      is_system_default INTEGER DEFAULT 0,
      created_by TEXT,
      music_sub_style_types TEXT DEFAULT '[]',
      main_notation_id TEXT,
      created_at TEXT,
      updated_at TEXT
    );
  `);

  // Music item uploads
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS music_item_uploads (
      id TEXT PRIMARY KEY,
      music_item_id TEXT NOT NULL,
      upload_type_enum TEXT NOT NULL,
      url TEXT NOT NULL,
      title TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      youtube_id TEXT,
      file_name TEXT,
      file_size INTEGER,
      uploaded_by TEXT,
      uploaded_by_name TEXT,
      upload_type TEXT,
      parent_category_id TEXT,
      likes TEXT DEFAULT '{}',
      likes_count INTEGER DEFAULT 0,
      comments_count INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT,
      FOREIGN KEY(music_item_id) REFERENCES music_items(id) ON DELETE CASCADE
    );
  `);

  // Music item notations
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS music_item_notations (
      id TEXT PRIMARY KEY,
      music_item_id TEXT NOT NULL,
      notation_data TEXT DEFAULT '{}',
      created_at TEXT,
      updated_at TEXT,
      FOREIGN KEY(music_item_id) REFERENCES music_items(id) ON DELETE CASCADE
    );
  `);

  // Gat bandish entries
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS gat_bandish_entries (
      id TEXT PRIMARY KEY,
      music_item_id TEXT NOT NULL,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      taal TEXT,
      laya TEXT,
      prasang TEXT,
      audio_url TEXT,
      audio_file_name TEXT,
      created_at TEXT,
      updated_at TEXT,
      FOREIGN KEY(music_item_id) REFERENCES music_items(id) ON DELETE CASCADE
    );
  `);

  // Gat bandish media
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS gat_bandish_media (
      id TEXT PRIMARY KEY,
      gat_bandish_id TEXT NOT NULL,
      type TEXT NOT NULL,
      url TEXT NOT NULL,
      youtube_id TEXT,
      file_name TEXT,
      title TEXT,
      notes TEXT,
      file_size INTEGER,
      uploaded_by TEXT,
      uploaded_by_name TEXT,
      upload_type TEXT,
      parent_category_id TEXT,
      likes TEXT DEFAULT '{}',
      likes_count INTEGER DEFAULT 0,
      comments_count INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT,
      FOREIGN KEY(gat_bandish_id) REFERENCES gat_bandish_entries(id) ON DELETE CASCADE
    );
  `);

  // Exercise collections
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS exercise_collections (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      hero_image TEXT DEFAULT '',
      additional_notes TEXT DEFAULT '',
      pattern_type TEXT,
      creation_mode TEXT,
      beats_per_cycle TEXT,
      beats_breakdown TEXT,
      has_stroke INTEGER DEFAULT 0,
      pattern_input TEXT DEFAULT '[]',
      category TEXT DEFAULT 'exercises',
      exercises TEXT DEFAULT '[]',
      exercise_count INTEGER DEFAULT 0,
      levels TEXT DEFAULT '[]',
      images TEXT DEFAULT '[]',
      is_system_default INTEGER DEFAULT 0,
      created_by TEXT,
      edit_access_student_ids TEXT DEFAULT '[]',
      sort_order INTEGER,
      created_at TEXT,
      updated_at TEXT
    );
  `);

  // Modules
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS modules (
      id TEXT PRIMARY KEY,
      module_label TEXT NOT NULL,
      module_description TEXT DEFAULT '',
      module_difficulty TEXT NOT NULL,
      module_image TEXT DEFAULT '',
      module_content_items TEXT DEFAULT '[]',
      module_content TEXT DEFAULT '{}',
      created_by TEXT,
      sort_order INTEGER,
      created_at TEXT,
      updated_at TEXT
    );
  `);

  // Student module assignments
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS student_module_assignments (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      module_id TEXT NOT NULL,
      assigned_by TEXT,
      completed INTEGER DEFAULT 0,
      progress INTEGER DEFAULT 0,
      created_at TEXT,
      UNIQUE(student_id, module_id)
    );
  `);

  // Class assignments
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS class_assignments (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      instructor_id TEXT NOT NULL,
      class_id TEXT NOT NULL,
      class_date TEXT NOT NULL,
      class_time TEXT DEFAULT '',
      assignments TEXT DEFAULT '[]',
      part_minutes TEXT DEFAULT '[]',
      created_at TEXT,
      updated_at TEXT
    );
  `);

  // Assignment submissions
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS assignment_submissions (
      id TEXT PRIMARY KEY,
      assignment_id TEXT NOT NULL,
      class_assignment_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      instructor_id TEXT NOT NULL,
      media_url TEXT NOT NULL,
      media_type TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      practice_count INTEGER DEFAULT 0,
      submitted_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY(class_assignment_id) REFERENCES class_assignments(id) ON DELETE CASCADE
    );
  `);

  // Performances
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS performances (
      id TEXT PRIMARY KEY,
      submission_id TEXT,
      student_id TEXT,
      student_name TEXT DEFAULT '',
      student_email TEXT DEFAULT '',
      instructor_id TEXT NOT NULL,
      media_url TEXT NOT NULL,
      media_type TEXT NOT NULL,
      file_name TEXT NOT NULL,
      title TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      file_size INTEGER DEFAULT 0,
      assignment_title TEXT DEFAULT '',
      assignment_id TEXT DEFAULT '',
      upload_type TEXT DEFAULT 'Performance',
      is_instructor_media INTEGER DEFAULT 0,
      youtube_id TEXT,
      source_doc_path TEXT,
      likes TEXT DEFAULT '{}',
      likes_count INTEGER DEFAULT 0,
      comments_count INTEGER DEFAULT 0,
      shared_at TEXT,
      created_at TEXT,
      updated_at TEXT
    );
  `);

  // Community posts
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS community_posts (
      id TEXT PRIMARY KEY,
      author_id TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      post_type TEXT NOT NULL,
      title TEXT DEFAULT '',
      text_content TEXT DEFAULT '',
      media_type TEXT,
      media_url TEXT,
      youtube_id TEXT,
      file_name TEXT,
      file_size INTEGER,
      upload_type TEXT,
      source_doc_path TEXT,
      likes TEXT DEFAULT '{}',
      likes_count INTEGER DEFAULT 0,
      comments_count INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT
    );
  `);

  // Media comments
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS media_comments (
      id TEXT PRIMARY KEY,
      media_id TEXT NOT NULL,
      author_id TEXT NOT NULL,
      author_name TEXT NOT NULL,
      text_content TEXT NOT NULL,
      created_at TEXT,
      updated_at TEXT
    );
  `);

  // Bols
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS bols (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      data TEXT DEFAULT '{}',
      created_by TEXT,
      created_at TEXT,
      updated_at TEXT
    );
  `);

  // Offline sync queue table
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS sync_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_name TEXT NOT NULL,
      operation TEXT NOT NULL,
      record_id TEXT NOT NULL,
      payload TEXT,
      created_at TEXT NOT NULL
    );
  `);

  console.log('✅ SQLite Schema initialized successfully.');
}

export const localDb = {
  async insert(table: string, data: Record<string, any>): Promise<void> {
    const db = await getDb();
    if (!db) return;
    const prepared = prepareForSqlite(table, data);
    const keys = Object.keys(prepared);
    const values = Object.values(prepared);
    const placeholders = keys.map(() => '?').join(', ');
    const sql = `INSERT OR REPLACE INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`;
    await db.runAsync(sql, values);
  },

  async update(table: string, data: Record<string, any>, id: string): Promise<void> {
    const db = await getDb();
    if (!db) return;
    const prepared = prepareForSqlite(table, data);
    const keys = Object.keys(prepared);
    const values = Object.values(prepared);
    const setClause = keys.map(key => `${key} = ?`).join(', ');
    const sql = `UPDATE ${table} SET ${setClause} WHERE id = ?`;
    await db.runAsync(sql, [...values, id]);
  },

  async delete(table: string, id: string): Promise<void> {
    const db = await getDb();
    if (!db) return;
    const sql = `DELETE FROM ${table} WHERE id = ?`;
    await db.runAsync(sql, [id]);
  },

  async get(table: string, id: string): Promise<Record<string, any> | null> {
    const db = await getDb();
    if (!db) return null;
    const sql = `SELECT * FROM ${table} WHERE id = ?`;
    const row = await db.getFirstAsync(sql, [id]) as Record<string, any>;
    return row ? parseFromSqlite(table, row) : null;
  },

  async list(table: string, whereClause?: string, params: any[] = [], orderClause?: string): Promise<Record<string, any>[]> {
    const db = await getDb();
    if (!db) return [];
    let sql = `SELECT * FROM ${table}`;
    if (whereClause) {
      sql += ` WHERE ${whereClause}`;
    }
    if (orderClause) {
      sql += ` ORDER BY ${orderClause}`;
    }
    const rows = await db.getAllAsync(sql, params) as Record<string, any>[];
    return rows.map(row => parseFromSqlite(table, row));
  }
};
