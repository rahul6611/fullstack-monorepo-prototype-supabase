export type ModuleDifficultyLevel = 'basic' | 'intermediate' | 'advanced';

export type ModuleContentItemType = 'raag' | 'song' | 'exerciseCollection' | 'laya' | 'tihai' | 'taal';

export interface ModuleContentItem {
  id: string;
  type: ModuleContentItemType;
  contentId: string;
  parentContentId?: string;
  contentName: string;
  description?: string;
  order: number;
}

export interface ModuleContent {
  exerciseCollectionIds?: string[];
  individualExerciseIds?: string[];
  raagIds?: string[];
  songIds?: string[];
  taalIds?: string[];
  knowledgeBaseIds?: string[];
}

export interface Module {
  moduleId: string;
  moduleLabel: string;
  moduleDifficultyLevel: ModuleDifficultyLevel;
  moduleImage: string;
  moduleDescription: string;
  moduleContent: ModuleContent;
  moduleContentItems?: ModuleContentItem[];
  createdBy?: string;
  order?: number;
  createdAt?: any;
  updatedAt?: any;
}

export interface StudentModuleAssignment {
  moduleId: string;
  assignedBy: string;
  assignedDate: string;
  completed: boolean;
  progress?: number; // 0-100
}
