import type { NotationSystem } from '../utils/notationSystemConfig';

export type AccountType = 'Instructor' | 'Student' | 'SuperAdmin';

export interface StudentReference {
  studentId: string;
  studentJoiningDate: string;
  studentActiveStatus: boolean;
}

export interface UserPreferences {
  notationSystem?: NotationSystem;
  showTablaTab?: boolean;
  showPakhawajTab?: boolean;
  showMridangamTab?: boolean;
}

export interface BaseUser {
  userId: string;
  firebaseUid?: string;
  firstName: string;
  lastName: string;
  emailAddress: string;
  accountType: AccountType;
  musicSubStyleTypes: string[];
  hiddenSystemDefaults?: {
    raag?: string[];
    song?: string[];
    taal?: string[];
    exerciseCollection?: string[];
  };
  preferences?: UserPreferences;
}

export interface InstructorUserSharedItem {
  itemType: 'raag' | 'song' | 'taal' | 'exerciseCollection';
  itemId: string;
  studentId: string;
  createdAt?: any;
}

export interface InstructorUser extends BaseUser {
  accountType: 'Instructor';
  studentsArray: StudentReference[];
  createdModules?: string[];
  sharedItemsFromStudents?: InstructorUserSharedItem[];
}

export interface StudentUserSharedItem {
  itemType: 'raag' | 'song' | 'taal' | 'exerciseCollection';
  itemId: string;
  instructorId: string;
  createdAt?: any;
  editAccessGatBandishIds?: string[];
  hasEditAccess?: boolean;
}

export interface StudentUser extends BaseUser {
  accountType: 'Student';
  instructorIds?: string[];
  instructorEmails?: string[];
  joiningDate: string;
  activeStatus: boolean;
  assignedModules?: string[];
  sharedItems?: StudentUserSharedItem[];
}

export interface SuperAdminUser extends BaseUser {
  accountType: 'SuperAdmin';
  permissions: string[];
}

export type User = InstructorUser | StudentUser | SuperAdminUser;

