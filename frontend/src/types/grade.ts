export type AssignmentType =
  | 'Homework'
  | 'Quiz'
  | 'Exam'
  | 'Project'
  | 'Presentation'
  | 'Other';

export interface Assignment {
  assignmentId: number;
  classId?: number;
  title: string;
  description?: string;
  assignmentType: AssignmentType;
  totalPoints: number;
  weightPercentage?: number;
  dueDate?: string;
  assignedDate?: string;
  materials?: unknown[];
}

export interface Grade {
  gradeId: number;
  enrollmentId: number;
  assignmentId: number;
  pointsEarned: number;
  feedback?: string;
  gradedDate?: string;
  gradedBy?: number;
  /** Populated when fetching by enrollment or class */
  assignment?: {
    title: string;
    totalPoints: number;
    weightPercentage?: number;
    assignmentType: AssignmentType;
  };
  /** Populated when fetching by class (student info attached) */
  enrollment?: {
    enrollmentId: number;
    student?: {
      studentId: number;
      studentNumber: string;
      user: {
        firstName: string;
        lastName: string;
        profilePictureUrl?: string;
      };
    };
  };
}

export interface AssignmentFormValues {
  title: string;
  description?: string;
  assignmentType: AssignmentType;
  totalPoints: number;
  weightPercentage?: number;
  dueDate?: string;
}

export interface GradeFormValues {
  enrollmentId: number;
  assignmentId: number;
  pointsEarned: number;
  feedback?: string;
}
