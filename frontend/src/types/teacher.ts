export interface TeacherUser {
  userId: number;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  profilePictureUrl?: string;
  status: string;
}

export interface TeacherClass {
  classId: number;
  className: string;
  roomNumber?: string;
  scheduleDays?: string;
  startTime?: string;
  endTime?: string;
  maxCapacity?: number;
  currentEnrollment?: number;
  course: { courseName: string; courseCode: string };
  academicYear: { yearName: string; isCurrent?: boolean };
  section?: {
    sectionName: string;
    gradeLevel: { levelName: string };
  };
}

export interface TutoredSection {
  sectionId: number;
  sectionName: string;
  gradeLevel: {
    gradeLevelId: number;
    levelName: string;
  };
  academicYear?: {
    academicYearId: number;
    yearName: string;
  };
}

export interface Teacher {
  teacherId: number;
  employeeNumber: string;
  department?: { departmentId: number; departmentName: string } | null;
  schoolLevel?: { schoolLevelId: number; name: string } | null;
  departmentId?: number | null;
  specialization?: string;
  qualification?: string;
  yearsOfExperience?: number;
  employmentType?: 'FullTime' | 'PartTime' | 'Contract';
  status: string;
  hireDate: string;
  user: TeacherUser;
  classes?: TeacherClass[];
  tutoredSections?: TutoredSection[];
}

export interface TeachersApiResponse {
  data: Teacher[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}
