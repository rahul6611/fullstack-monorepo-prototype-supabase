export interface ReviewItem {
  id: string;
  studentName: string;
  studentPhoto?: string;
  submissionType: 'video' | 'homework';
  date: string;
  time: string;
  status: 'new' | 'checked';
  rating?: number;
}

export const reviewData: ReviewItem[] = [
  {
    id: '1',
    studentName: 'Johnatan',
    submissionType: 'video',
    date: 'May 1',
    time: '9:43 AM',
    status: 'new',
  },
  {
    id: '2',
    studentName: 'Alice',
    submissionType: 'video',
    date: 'Apr 28',
    time: '4:07 PM',
    status: 'new',
  },
  {
    id: '3',
    studentName: 'Tom',
    submissionType: 'homework',
    date: 'Apr 28',
    time: '4:07 PM',
    status: 'new',
  },
  {
    id: '4',
    studentName: 'Johnatan',
    submissionType: 'video',
    date: 'May 1',
    time: '9:43 AM',
    status: 'checked',
    rating: 5,
  },
  {
    id: '5',
    studentName: 'Alice',
    submissionType: 'video',
    date: 'May 1',
    time: '9:43 AM',
    status: 'checked',
    rating: 3,
  },
  {
    id: '6',
    studentName: 'Tim',
    submissionType: 'homework',
    date: 'May 1',
    time: '9:43 AM',
    status: 'checked',
    rating: 4,
  },
];

