import { prisma } from '../lib/prisma';
import { AttendanceStatus, EnrollmentStatus, SubmissionStatus, Prisma } from '@prisma/client';

// ─── Types ────────────────────────────────────────────────────────────────────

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

export interface AttendanceSummary {
  totalRecords: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  attendanceRate: number;
}

export interface GradeRangeBucket {
  range: string;
  count: number;
}

export interface TopClassEntry {
  classId: number;
  className: string;
  courseCode: string;
  averageGrade: number;
  studentCount: number;
}

export interface TeacherDashboard {
  classes: Array<{
    classId: number;
    className: string;
    studentCount: number;
    pendingSubmissions: number;
  }>;
  recentAttendance: Array<{
    date: string;
    presentCount: number;
    totalCount: number;
  }>;
}

export interface StudentDashboard {
  enrollments: Array<{
    classId: number;
    className: string;
    courseCode: string;
    currentGrade?: string;
  }>;
  attendanceSummary: {
    present: number;
    absent: number;
    late: number;
    attendanceRate: number;
  };
  recentGrades: Array<{
    gradeId: number;
    pointsEarned: Prisma.Decimal | null;
    gradedDate: Date | null;
    feedback: string | null;
    assignment: {
      title: string;
      totalPoints: Prisma.Decimal;
      assignmentType: string | null;
    };
  }>;
}

// ─── Service functions ────────────────────────────────────────────────────────

export async function getAdminOverview(): Promise<AdminOverview> {
  const [totalStudents, totalTeachers, totalCourses, totalClasses, activeEnrollments] =
    await Promise.all([
      prisma.student.count(),
      prisma.teacher.count(),
      prisma.course.count(),
      prisma.class.count(),
      prisma.enrollment.count({ where: { status: EnrollmentStatus.Enrolled } }),
    ]);

  return { totalStudents, totalTeachers, totalCourses, totalClasses, activeEnrollments };
}

export async function getEnrollmentTrend(): Promise<EnrollmentTrendPoint[]> {
  // Build date boundaries for the last 6 calendar months
  const now = new Date();
  const months: Array<{ label: string; gte: Date; lt: Date }> = [];

  for (let i = 5; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    const label = start.toLocaleString('default', { month: 'short', year: 'numeric' });
    months.push({ label, gte: start, lt: end });
  }

  const counts = await Promise.all(
    months.map(({ gte, lt }) =>
      prisma.enrollment.count({
        where: {
          enrollmentDate: { gte, lt },
        },
      })
    )
  );

  return months.map(({ label }, idx) => ({ month: label, count: counts[idx] }));
}

export async function getAttendanceSummary(): Promise<AttendanceSummary> {
  const currentTerm = await prisma.term.findFirst({ where: { isCurrent: true } });

  // No active term → return zeroes rather than querying all-time records
  if (!currentTerm) {
    return { totalRecords: 0, presentCount: 0, absentCount: 0, lateCount: 0, excusedCount: 0, attendanceRate: 0 };
  }

  const baseWhere = {
    attendanceDate: { gte: currentTerm.startDate, lte: currentTerm.endDate },
  };

  const [totalRecords, presentCount, absentCount, lateCount, excusedCount] = await Promise.all([
    prisma.attendance.count({ where: baseWhere }),
    prisma.attendance.count({ where: { ...baseWhere, status: AttendanceStatus.Present } }),
    prisma.attendance.count({ where: { ...baseWhere, status: AttendanceStatus.Absent } }),
    prisma.attendance.count({ where: { ...baseWhere, status: AttendanceStatus.Late } }),
    prisma.attendance.count({ where: { ...baseWhere, status: AttendanceStatus.Excused } }),
  ]);

  const attendanceRate =
    totalRecords > 0
      ? Math.round(((presentCount + lateCount) / totalRecords) * 10000) / 100
      : 0;

  return { totalRecords, presentCount, absentCount, lateCount, excusedCount, attendanceRate };
}

export async function getGradeDistribution(): Promise<GradeRangeBucket[]> {
  // Fetch all graded entries (pointsEarned not null) with their assignment totalPoints
  const grades = await prisma.grade.findMany({
    where: { pointsEarned: { not: null } },
    select: {
      pointsEarned: true,
      assignment: { select: { totalPoints: true } },
    },
  });

  const buckets: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };

  for (const g of grades) {
    if (g.pointsEarned === null) continue;
    const pct = (Number(g.pointsEarned) / Number(g.assignment.totalPoints)) * 100;

    if (pct >= 90) buckets['A']++;
    else if (pct >= 80) buckets['B']++;
    else if (pct >= 70) buckets['C']++;
    else if (pct >= 60) buckets['D']++;
    else buckets['F']++;
  }

  return [
    { range: 'A (90-100)', count: buckets['A'] },
    { range: 'B (80-89)', count: buckets['B'] },
    { range: 'C (70-79)', count: buckets['C'] },
    { range: 'D (60-69)', count: buckets['D'] },
    { range: 'F (<60)', count: buckets['F'] },
  ];
}

export async function getTopClasses(limit = 5): Promise<TopClassEntry[]> {
  // Pull all grades with their assignment totalPoints so we can compute a percentage per grade
  const classes = await prisma.class.findMany({
    select: {
      classId: true,
      className: true,
      course: { select: { courseCode: true } },
      enrollments: {
        where: { status: EnrollmentStatus.Enrolled },
        select: {
          grades: {
            select: {
              pointsEarned: true,
              assignment: { select: { totalPoints: true } },
            },
          },
        },
      },
    },
  });

  const entries: TopClassEntry[] = classes
    .map((cls) => {
      let totalPct = 0;
      let gradeCount = 0;
      let studentCount = 0;

      for (const enrollment of cls.enrollments) {
        studentCount++;
        for (const grade of enrollment.grades) {
          if (grade.pointsEarned !== null) {
            totalPct += (Number(grade.pointsEarned) / Number(grade.assignment.totalPoints)) * 100;
            gradeCount++;
          }
        }
      }

      return {
        classId: cls.classId,
        className: cls.className,
        courseCode: cls.course.courseCode,
        averageGrade: gradeCount > 0 ? Math.round((totalPct / gradeCount) * 100) / 100 : 0,
        studentCount,
      };
    })
    .filter((entry) => entry.studentCount > 0)
    .sort((a, b) => b.averageGrade - a.averageGrade)
    .slice(0, limit);

  return entries;
}

export async function getTeacherDashboard(teacherId: number): Promise<TeacherDashboard> {
  const teacherClasses = await prisma.class.findMany({
    where: { teacherId },
    select: {
      classId: true,
      className: true,
      enrollments: {
        where: { status: EnrollmentStatus.Enrolled },
        select: {
          enrollmentId: true,
          submissions: {
            where: { submissionStatus: 'Submitted' },
            select: { submissionId: true },
          },
        },
      },
    },
  });

  const classesResult = teacherClasses.map((cls) => {
    let pendingSubmissions = 0;
    let studentCount = 0;

    for (const enrollment of cls.enrollments) {
      studentCount++;
      pendingSubmissions += enrollment.submissions.length;
    }

    return {
      classId: cls.classId,
      className: cls.className,
      studentCount,
      pendingSubmissions,
    };
  });

  // Recent attendance: last 7 days across all teacher's classes
  const classIds = teacherClasses.map((c) => c.classId);
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const recentAttendanceRecords = await prisma.attendance.findMany({
    where: {
      enrollment: { classId: { in: classIds } },
      attendanceDate: { gte: sevenDaysAgo },
    },
    select: {
      attendanceDate: true,
      status: true,
    },
    orderBy: { attendanceDate: 'asc' },
  });

  // Group by date
  const byDate = new Map<string, { present: number; total: number }>();
  for (const record of recentAttendanceRecords) {
    const dateKey = record.attendanceDate.toISOString().split('T')[0] as string;
    const existing = byDate.get(dateKey) ?? { present: 0, total: 0 };
    existing.total++;
    if (record.status === AttendanceStatus.Present || record.status === AttendanceStatus.Late) {
      existing.present++;
    }
    byDate.set(dateKey, existing);
  }

  const recentAttendance = Array.from(byDate.entries()).map(([date, counts]) => ({
    date,
    presentCount: counts.present,
    totalCount: counts.total,
  }));

  return { classes: classesResult, recentAttendance };
}

export async function getStudentDashboard(studentId: number): Promise<StudentDashboard> {
  // Enrollments with class and course info
  const enrollments = await prisma.enrollment.findMany({
    where: { studentId, status: EnrollmentStatus.Enrolled },
    select: {
      enrollmentId: true,
      finalGrade: true,
      class: {
        select: {
          classId: true,
          className: true,
          course: { select: { courseCode: true } },
        },
      },
    },
  });

  const enrollmentIds = enrollments.map((e) => e.enrollmentId);

  const enrollmentsResult = enrollments.map((e) => ({
    classId: e.class.classId,
    className: e.class.className,
    courseCode: e.class.course.courseCode,
    currentGrade: e.finalGrade ?? undefined,
  }));

  // Attendance summary across all current enrollments
  const [present, absent, late, totalAttendance] = await Promise.all([
    prisma.attendance.count({
      where: { enrollmentId: { in: enrollmentIds }, status: AttendanceStatus.Present },
    }),
    prisma.attendance.count({
      where: { enrollmentId: { in: enrollmentIds }, status: AttendanceStatus.Absent },
    }),
    prisma.attendance.count({
      where: { enrollmentId: { in: enrollmentIds }, status: AttendanceStatus.Late },
    }),
    prisma.attendance.count({ where: { enrollmentId: { in: enrollmentIds } } }),
  ]);

  const attendanceRate =
    totalAttendance > 0
      ? Math.round(((present + late) / totalAttendance) * 10000) / 100
      : 0;

  // Recent 5 grades
  const recentGrades = await prisma.grade.findMany({
    where: {
      enrollmentId: { in: enrollmentIds },
      pointsEarned: { not: null },
    },
    select: {
      gradeId: true,
      pointsEarned: true,
      gradedDate: true,
      feedback: true,
      assignment: {
        select: {
          title: true,
          totalPoints: true,
          assignmentType: true,
        },
      },
    },
    orderBy: { gradedDate: 'desc' },
    take: 5,
  });

  return {
    enrollments: enrollmentsResult,
    attendanceSummary: { present, absent, late, attendanceRate },
    recentGrades,
  };
}
