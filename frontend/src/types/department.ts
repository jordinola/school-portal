export interface Department {
  departmentId: number;
  departmentName: string;
  description?: string;
  schoolLevels: { schoolLevelId: number; name: string; type: string }[];
  head?: { teacherId: number; user: { firstName: string; lastName: string } };
  _count?: { courses: number };
}

export interface DepartmentDetail extends Omit<Department, '_count'> {
  courses: DepartmentCourse[];
}

export interface DepartmentCourse {
  courseId: number;
  courseCode: string;
  courseName: string;
  status: 'Active' | 'Inactive';
  credits?: number;
  isMandatory: boolean;
}
