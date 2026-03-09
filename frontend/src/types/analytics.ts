// ---------------------------------------------------------------------------
// Admin Analytics
// ---------------------------------------------------------------------------

export interface AdminOverview {
  totalStudents: number;
  totalTeachers: number;
  totalCourses: number;
  totalClasses: number;
  activeEnrollments: number;
}

export interface EnrollmentTrendPoint {
  month: string;
  count: number;
}

export interface AdminAttendanceSummary {
  totalRecords: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  attendanceRate: number;
}

export interface GradeDistributionPoint {
  range: string; // 'A' | 'B' | 'C' | 'D' | 'F'
  count: number;
}

export interface TopClass {
  classId: number;
  className: string;
  courseCode: string;
  averageGrade: number;
  studentCount: number;
}

// ---------------------------------------------------------------------------
// Teacher Analytics
// ---------------------------------------------------------------------------

export interface TeacherClass {
  id: number;
  name: string;
  studentCount: number;
  pendingSubmissions: number;
}

export interface TeacherRecentAttendance {
  date: string;
  present: number;
  total: number;
}

export interface TeacherDashboard {
  classes: TeacherClass[];
  recentAttendance: TeacherRecentAttendance[];
}

// ---------------------------------------------------------------------------
// Student Analytics
// ---------------------------------------------------------------------------

export interface StudentEnrollmentSummary {
  classId: number;
  className: string;
  courseCode: string;
  courseName: string;
  currentGrade: string | null;
}

export interface StudentAttendanceSummary {
  presentCount: number;
  absentCount: number;
  lateCount: number;
  attendanceRate: number;
}

export interface StudentRecentGrade {
  assignmentName: string;
  courseName: string;
  grade: number;
  letterGrade: string;
  gradedAt: string;
}

export interface StudentDashboard {
  enrollments: StudentEnrollmentSummary[];
  attendanceSummary: StudentAttendanceSummary;
  recentGrades: StudentRecentGrade[];
}
