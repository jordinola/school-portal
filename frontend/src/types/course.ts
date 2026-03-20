export interface GradeLevelSummary {
  gradeLevelId: number;
  levelName: string;
  levelNumber: number;
  schoolLevel: { schoolLevelId: number; name: string; type: string };
}

export interface Course {
  courseId: number;
  courseCode: string;
  courseName: string;
  description?: string;
  credits?: number;
  isMandatory: boolean;
  status: 'Active' | 'Inactive';
  schoolLevels: { schoolLevelId: number; name: string; type: string }[];
  departmentId?: number;
  department?: string | { departmentId: number; departmentName: string };
  gradeLevels?: GradeLevelSummary[];
}

export interface Teacher {
  teacherId: number;
  firstName: string;
  lastName: string;
  email?: string;
}

export interface Term {
  termId: number;
  termName: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export interface ClassSection {
  classId: number;
  className: string;
  section?: string;
  roomNumber?: string;
  scheduleDays?: string;
  startTime?: string;
  endTime?: string;
  maxCapacity?: number;
  currentEnrollment?: number;
  course: Course;
  term: Term;
  teacher: Teacher;
}
