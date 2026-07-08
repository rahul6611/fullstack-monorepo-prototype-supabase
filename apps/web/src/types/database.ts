export type AccountType = 'Instructor' | 'Student' | 'SuperAdmin';
export type InvitationStatus = 'pending' | 'accepted' | 'expired';
export type MusicItemType = 'raag' | 'song' | 'taal' | 'laya' | 'tihai' | 'composition' | 'westernItem';
export type MediaUploadType = 'audio' | 'video' | 'image' | 'youtube' | 'facebook' | 'instagram' | 'tiktok' | 'pdf';
export type CommunityPostType = 'text' | 'media';
export type CommunityMediaType = 'video' | 'audio' | 'image' | 'youtube' | 'facebook' | 'instagram' | 'tiktok' | 'pdf';
export type ModuleDifficulty = 'basic' | 'intermediate' | 'advanced';
export type ExerciseCategory = 'exercises' | 'laya' | 'tihai';

// ─── Row Types ────────────────────────────────────────────────

export interface UserRow {
  id: string;
  first_name: string;
  last_name: string;
  email_address: string;
  account_type: AccountType;
  music_sub_style_types: string[];
  preferences: Record<string, unknown>;
  hidden_system_defaults: {
    raag?: string[];
    song?: string[];
    taal?: string[];
    exerciseCollection?: string[];
  };
  status: InvitationStatus | null;
  invitation_type: string | null;
  invitation_token: string | null;
  invitation_expires_at: string | null;
  invitation_accepted_at: string | null;
  is_temporary: boolean;
  invited_by_instructor_id: string | null;
  shared_items_from_students: SharedItemFromStudent[];
  created_at: string;
  updated_at: string;
}

export interface StudentInstructorLinkRow {
  id: string;
  student_id: string;
  instructor_id: string;
  joining_date: string;
  active_status: boolean;
  created_at: string;
}

export interface SharedItemRow {
  id: string;
  student_id: string;
  instructor_id: string;
  item_type: string;
  item_id: string;
  edit_access_gat_bandish_ids: string[];
  has_edit_access: boolean;
  created_at: string;
}

export interface MusicItemRow {
  id: string;
  item_type: MusicItemType;
  name: string;
  description: string;
  hero_image: string;
  detail_table: DetailTableRow[];
  source_item_id: string | null;
  is_system_default: boolean;
  created_by: string | null;
  music_sub_style_types: string[];
  main_notation_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface MusicItemUploadRow {
  id: string;
  music_item_id: string;
  upload_type_enum: MediaUploadType;
  url: string;
  title: string;
  notes: string;
  youtube_id: string | null;
  file_name: string | null;
  file_size: number | null;
  uploaded_by: string | null;
  uploaded_by_name: string | null;
  upload_type: string | null;
  parent_category_id: string | null;
  likes: Record<string, boolean>;
  likes_count: number;
  comments_count: number;
  created_at: string;
  updated_at: string;
}

export interface MusicItemNotationRow {
  id: string;
  music_item_id: string;
  notation_data: NotationData;
  created_at: string;
  updated_at: string;
}

export interface GatBandishEntryRow {
  id: string;
  music_item_id: string;
  type: string;
  name: string;
  taal: string | null;
  laya: string | null;
  prasang: string | null;
  audio_url: string | null;
  audio_file_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface GatBandishMediaRow {
  id: string;
  gat_bandish_id: string;
  type: MediaUploadType;
  url: string;
  youtube_id: string | null;
  file_name: string | null;
  title: string | null;
  notes: string | null;
  file_size: number | null;
  uploaded_by: string | null;
  uploaded_by_name: string | null;
  upload_type: string | null;
  parent_category_id: string | null;
  likes: Record<string, boolean>;
  likes_count: number;
  comments_count: number;
  created_at: string;
  updated_at: string;
}

export interface ExerciseCollectionRow {
  id: string;
  title: string;
  description: string;
  hero_image: string;
  additional_notes: string;
  pattern_type: 'music' | 'percussion' | null;
  creation_mode: 'different' | 'anchored' | null;
  beats_per_cycle: string | null;
  beats_breakdown: string | null;
  has_stroke: boolean | null;
  pattern_input: string[] | null;
  category: ExerciseCategory;
  exercises: ExerciseData[];
  exercise_count: number;
  levels: CollectionDifficultyLevel[];
  images: Array<{ url: string; fileName: string; type?: string; title?: string; notes?: string }>;
  is_system_default: boolean;
  created_by: string | null;
  edit_access_student_ids: string[];
  sort_order: number | null;
  created_at: string;
  updated_at: string;
}

export interface ModuleRow {
  id: string;
  module_label: string;
  module_description: string;
  module_difficulty: ModuleDifficulty;
  module_image: string;
  module_content_items: ModuleContentItem[];
  module_content: Record<string, unknown>;
  created_by: string | null;
  sort_order: number | null;
  created_at: string;
  updated_at: string;
}

export interface StudentModuleAssignmentRow {
  id: string;
  student_id: string;
  module_id: string;
  assigned_by: string | null;
  completed: boolean;
  progress: number;
  created_at: string;
}

export interface ClassAssignmentRow {
  id: string;
  student_id: string;
  instructor_id: string;
  class_id: string;
  class_date: string;
  class_time: string;
  assignments: AssignmentItem[];
  part_minutes: number[] | null;
  created_at: string;
  updated_at: string;
}

export interface AssignmentSubmissionRow {
  id: string;
  assignment_id: string;
  class_assignment_id: string;
  student_id: string;
  instructor_id: string;
  media_url: string;
  media_type: 'video' | 'audio';
  file_name: string;
  file_size: number;
  practice_count: number;
  submitted_at: string;
  created_at: string;
}

export interface PerformanceRow {
  id: string;
  submission_id: string | null;
  student_id: string | null;
  student_name: string;
  student_email: string;
  instructor_id: string;
  media_url: string;
  media_type: 'video' | 'audio';
  file_name: string;
  title: string;
  notes: string;
  file_size: number;
  assignment_title: string;
  assignment_id: string;
  upload_type: string;
  is_instructor_media: boolean;
  youtube_id: string | null;
  source_doc_path: string | null;
  likes: Record<string, boolean>;
  likes_count: number;
  comments_count: number;
  shared_at: string;
  created_at: string;
  updated_at: string;
}

export interface CommunityPostRow {
  id: string;
  author_id: string;
  author_name: string;
  author_role: 'Instructor' | 'Student' | 'Other';
  post_type: CommunityPostType;
  title: string;
  text_content: string;
  media_type: CommunityMediaType | null;
  media_url: string | null;
  youtube_id: string | null;
  file_name: string | null;
  file_size: number | null;
  upload_type: string | null;
  source_doc_path: string | null;
  likes: Record<string, boolean>;
  likes_count: number;
  comments_count: number;
  created_at: string;
  updated_at: string;
}

export interface MediaCommentRow {
  id: string;
  media_id: string;
  author_id: string;
  author_name: string;
  text_content: string;
  created_at: string;
  updated_at: string;
}

export interface BolRow {
  id: string;
  name: string;
  data: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface MediaRow {
  id: string;
  url: string;
  type: string;
  file_name: string;
  file_size: number;
  cloudinary_public_id: string | null;
  uploaded_by: string | null;
  created_at: string;
}

// ─── Embedded JSONB Types ─────────────────────────────────────

export interface DetailTableRow {
  feature: string;
  detail: string;
  notes: string;
}

export interface NotationRow {
  index: number;
  phraseId?: string;
  sectionLabel?: string;
  entries: NotationEntry[];
}

export interface NotationEntry {
  phraseId?: string;
  absoluteBeat?: number;
  beat?: number;
  [key: string]: any;
}

export interface NotationData {
  notationRows?: NotationRow[];
  sectionLabels?: Record<string, string>;
  beatsPerMeasure?: number;
  [key: string]: any;
}

export interface CollectionDifficultyLevel {
  id: string;
  name: string;
  patternType: 'metronome' | 'tabla' | 'none';
  bpmVariants: string[];
  laya: string[];
  raag: string;
  practiceAmountType: 'time' | 'repetitions' | 'none';
  practiceAmountValue?: string | string[];
}

export interface ExerciseData {
  id: string;
  title: string;
  description: string;
  heroImage: string;
  difficultyLevels: Record<string, unknown>;
  isRaag?: boolean;
  createdBy?: string;
  isSystemDefault?: boolean;
  notationId?: string;
}

export interface ModuleContentItem {
  id: string;
  type: 'raag' | 'song' | 'exerciseCollection' | 'laya' | 'tihai' | 'taal';
  contentId: string;
  parentContentId?: string;
  contentName: string;
  description?: string;
  order: number;
}

export interface AssignmentItem {
  id: string;
  type: 'exercise' | 'raag' | 'taal' | 'song';
  itemId: string;
  title: string;
  description?: string;
  bpm?: number | number[];
  repetitions?: number;
  accompanimentType?: 'tabla' | 'metronome' | 'none';
  minutes?: number;
  assignedAt: string;
  assignedBy: string;
  parentItemId?: string;
}

export interface SharedItemFromStudent {
  itemType: 'raag' | 'song' | 'taal' | 'exerciseCollection';
  itemId: string;
  studentId: string;
  createdAt?: string;
}

// ─── Supabase Database Type (used with createClient<Database>) ─

export interface Database {
  public: {
    Tables: {
      users: {
        Row: UserRow;
        Insert: Partial<UserRow> & { id: string; email_address: string; account_type: AccountType };
        Update: Partial<UserRow>;
      };
      student_instructor_links: {
        Row: StudentInstructorLinkRow;
        Insert: Omit<StudentInstructorLinkRow, 'id' | 'created_at'>;
        Update: Partial<StudentInstructorLinkRow>;
      };
      shared_items: {
        Row: SharedItemRow;
        Insert: Omit<SharedItemRow, 'id' | 'created_at'>;
        Update: Partial<SharedItemRow>;
      };
      music_items: {
        Row: MusicItemRow;
        Insert: Omit<MusicItemRow, 'created_at' | 'updated_at'>;
        Update: Partial<MusicItemRow>;
      };
      music_item_uploads: {
        Row: MusicItemUploadRow;
        Insert: Omit<MusicItemUploadRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<MusicItemUploadRow>;
      };
      music_item_notations: {
        Row: MusicItemNotationRow;
        Insert: Omit<MusicItemNotationRow, 'created_at' | 'updated_at'>;
        Update: Partial<MusicItemNotationRow>;
      };
      gat_bandish_entries: {
        Row: GatBandishEntryRow;
        Insert: Omit<GatBandishEntryRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<GatBandishEntryRow>;
      };
      gat_bandish_media: {
        Row: GatBandishMediaRow;
        Insert: Omit<GatBandishMediaRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<GatBandishMediaRow>;
      };
      exercise_collections: {
        Row: ExerciseCollectionRow;
        Insert: Omit<ExerciseCollectionRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<ExerciseCollectionRow>;
      };
      modules: {
        Row: ModuleRow;
        Insert: Omit<ModuleRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<ModuleRow>;
      };
      student_module_assignments: {
        Row: StudentModuleAssignmentRow;
        Insert: Omit<StudentModuleAssignmentRow, 'id' | 'created_at'>;
        Update: Partial<StudentModuleAssignmentRow>;
      };
      class_assignments: {
        Row: ClassAssignmentRow;
        Insert: Omit<ClassAssignmentRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<ClassAssignmentRow>;
      };
      assignment_submissions: {
        Row: AssignmentSubmissionRow;
        Insert: Omit<AssignmentSubmissionRow, 'id' | 'created_at'>;
        Update: Partial<AssignmentSubmissionRow>;
      };
      performances: {
        Row: PerformanceRow;
        Insert: Omit<PerformanceRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<PerformanceRow>;
      };
      community_posts: {
        Row: CommunityPostRow;
        Insert: Omit<CommunityPostRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<CommunityPostRow>;
      };
      media_comments: {
        Row: MediaCommentRow;
        Insert: Omit<MediaCommentRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<MediaCommentRow>;
      };
      bols: {
        Row: BolRow;
        Insert: Omit<BolRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<BolRow>;
      };
      media: {
        Row: MediaRow;
        Insert: Omit<MediaRow, 'id' | 'created_at'>;
        Update: Partial<MediaRow>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      account_type: AccountType;
      invitation_status: InvitationStatus;
      music_item_type: MusicItemType;
      media_upload_type: MediaUploadType;
      community_post_type: CommunityPostType;
      module_difficulty: ModuleDifficulty;
      exercise_category: ExerciseCategory;
    };
  };
}
