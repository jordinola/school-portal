export interface Department {
  departmentId: number;
  departmentName: string;
  description?: string;
  schoolLevel?: { schoolLevelId: number; name: string; type: string };
  head?: { teacherId: number; user: { firstName: string; lastName: string } };
  _count?: { courses: number };
}

export interface DepartmentDetail extends Department {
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
