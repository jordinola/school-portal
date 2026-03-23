export interface EnrollmentClass {
  classId: number;
  className: string;
  course: { courseCode: string; courseName: string; credits: number };
  term: { termName: string; startDate: string; endDate: string };
  teacher?: { user: { firstName: string; lastName: string } };
}

export interface Enrollment {
  enrollmentId: number;
  status: 'Enrolled' | 'Dropped' | 'Completed';
  enrollmentDate: string;
  finalGrade?: string | null;
  finalPercentage?: number | null;
  class: EnrollmentClass;
  student?: {
    studentId: number;
    studentNumber: string;
    user: {
      firstName: string;
      lastName: string;
      email: string;
      profilePictureUrl?: string;
    };
  };
}

export interface TranscriptEntry {
  enrollmentId: number;
  status: string;
  enrollmentDate: string;
  finalPercentage: number | null;
  finalGrade: string | null;
  gradeCount: number;
  class: {
    className: string;
    course: { courseCode: string; courseName: string; credits: number };
    academicYear: { yearName: string };
  };
}
