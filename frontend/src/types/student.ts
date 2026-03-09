export interface StudentUser {
  userId: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  profilePictureUrl?: string;
  status: string;
}

export interface StudentParent {
  parentId: number;
  relationship: string;
  user: {
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber?: string;
  };
}

export interface StudentEnrollment {
  enrollmentId: number;
  status: string;
  enrollmentDate: string;
  class: {
    classId: number;
    className: string;
    course: { courseName: string; courseCode: string };
    term: { termName: string };
    teacher?: { user: { firstName: string; lastName: string } };
  };
}

export interface Student {
  studentId: number;
  studentNumber: string;
  currentGradeLevel?: string;
  section?: string;
  status: 'Active' | 'Graduated' | 'Transferred' | 'Dropped';
  enrollmentDate: string;
  bloodGroup?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelationship?: string;
  medicalConditions?: string;
  allergies?: string;
  user: StudentUser;
  parents?: StudentParent[];
  enrollments?: StudentEnrollment[];
}

export interface ReportCard {
  enrollmentId: number;
  status: string;
  finalPercentage: number | null;
  letterGrade: string | null;
  gradeCount: number;
  class: {
    className: string;
    course: { courseName: string; courseCode: string };
    term: { termName: string };
  };
}

export interface StudentsApiResponse {
  data: Student[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}
