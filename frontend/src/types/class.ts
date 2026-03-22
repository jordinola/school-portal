export interface ClassRecord {
  classId: number;
  className: string;
  academicYearId: number;
  academicYear: { academicYearId: number; yearName: string };
  course: { courseId: number; courseName: string; courseCode: string };
  teacher: {
    teacherId: number;
    user: { firstName: string; lastName: string };
  };
  section: {
    sectionId: number;
    sectionName: string;
    gradeLevel: { gradeLevelId: number; levelName: string };
  };
  maxCapacity: number | null;
  currentEnrollment: number;
  _count: { enrollments: number };
}
