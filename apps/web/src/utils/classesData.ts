export interface PriorPractice {
  exerciseName: string;
  percentage: number;
}

export interface ClassCard {
  id: string;
  instructorName: string;
  instructorPhoto?: string;
  time: string;
  date: string;
  homeworkStatus: 'Review' | 'Not submitted yet';
  priorPractice: PriorPractice[];
}

export const classesData: ClassCard[] = [
  {
    id: '1',
    instructorName: 'Tim',
    time: '10:30 AM',
    date: new Date().toISOString().split('T')[0],
    homeworkStatus: 'Review',
    priorPractice: [
      { exerciseName: 'Exercise name goes here', percentage: 57 },
      { exerciseName: 'Exercise name goes here', percentage: 31 },
      { exerciseName: 'Exercise name goes here', percentage: 84 },
      { exerciseName: 'Exercise name goes here', percentage: 92 },
    ],
  },
  {
    id: '2',
    instructorName: 'Alice',
    time: '2:00 PM',
    date: new Date().toISOString().split('T')[0],
    homeworkStatus: 'Not submitted yet',
    priorPractice: [
      { exerciseName: 'Exercise name goes here', percentage: 94 },
      { exerciseName: 'Exercise name goes here', percentage: 86 },
    ],
  },
  {
    id: '3',
    instructorName: 'Johnatan',
    time: '10:30 AM',
    date: '2024-06-13', 
    homeworkStatus: 'Review',
    priorPractice: [
      { exerciseName: 'Exercise name goes here', percentage: 75 },
      { exerciseName: 'Exercise name goes here', percentage: 68 },
      { exerciseName: 'Exercise name goes here', percentage: 82 },
    ],
  },
];

