export interface Timestamp {
  seconds: number;
  nanoseconds: number;
  toDate?: () => Date;
  toMillis?: () => number;
}

export type AssignmentType = 'exercise' | 'raag' | 'song' | 'taal';

export interface AssignmentItem {
  id: string;
  type: AssignmentType;
  itemId: string;
  title: string;
  assignedBy: string;
  bpm?: number | number[];
  repetitions?: number;
  accompanimentType?: 'tabla' | 'metronome' | 'none';
  minutes?: number;
  parentItemId?: string;
  [key: string]: any;
}

export interface ClassAssignment {
  id: string;
  studentId: string;
  instructorId: string;
  classId: string;
  classDate: string;
  classTime: string;
  assignments: AssignmentItem[];
  partMinutes?: number[];
  jitsiRoomName?: string;
  recordingUrl?: string;
  recordingPublicId?: string;
  lastRecordingAt?: string;
  createdAt?: Timestamp | { seconds: number; nanoseconds: number; toMillis?: () => number };
  [key: string]: any;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  classAssignmentId: string;
  studentId: string;
  instructorId: string;
  mediaUrl: string;
  mediaType: 'video' | 'audio';
  fileName: string;
  duration: number;
  practiceCount: number;
  submittedAt: Timestamp;
}
