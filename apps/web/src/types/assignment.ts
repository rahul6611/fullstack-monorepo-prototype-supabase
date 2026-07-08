export type AssignmentType = 'exercise' | 'raag' | 'taal' | 'song';

export type AccompanimentType = 'tabla' | 'metronome' | 'none';

export interface AssignmentItem {
  id: string;
  type: AssignmentType;
  itemId: string; // ID of the exercise or raag
  title: string;
  description?: string;
  bpm?: number | number[];
  repetitions?: number;
  accompanimentType?: AccompanimentType;
  minutes?: number;
  assignedAt: any; // Firestore timestamp
  assignedBy: string; // Instructor ID
  parentItemId?: string;
}

export interface ClassAssignment {
  id: string;
  studentId: string;
  instructorId: string;
  classId: string; // Reference to class
  classDate: string; // ISO date string
  classTime?: string;
  assignments: AssignmentItem[];
  partMinutes?: number[];
  jitsiRoomName?: string;
  recordingUrl?: string;
  recordingPublicId?: string;
  lastRecordingAt?: string;
  createdAt: any;
  updatedAt: any;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string; // Reference to AssignmentItem.id
  classAssignmentId: string; // Reference to ClassAssignment.id
  studentId: string;
  instructorId: string;
  mediaUrl: string;
  mediaType: 'video' | 'audio';
  fileName: string;
  fileSize: number;
  practiceCount?: number;
  submittedAt: any;
  createdAt: any;
}

