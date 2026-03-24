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
  /** String score: letter (AD/A/B/C) for Initial/Primary, numeric string (0-20) for Secondary */
  score: string | null;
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
  description: string;
  assignmentType: AssignmentType;
  link?: string;
  dueDate?: string;
}

export interface GradeFormValues {
  enrollmentId: number;
  assignmentId: number;
  score: string;
  feedback?: string;
}

/** Shape returned by GET /api/assignments/:id/grades */
export interface AssignmentGradesResponse {
  assignment: {
    title: string;
    assignmentType: AssignmentType | null;
    dueDate: string | null;
  };
  schoolLevelType: 'Initial' | 'Primary' | 'Secondary';
  students: Array<{
    enrollmentId: number;
    studentName: string;
    gradeId: number | null;
    score: string | null;
    feedback: string | null;
  }>;
}
