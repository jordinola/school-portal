import { prisma } from '../lib/prisma';
import { AttendanceStatus } from '@prisma/client';

// Mark a single attendance record (upsert — idempotent)
export async function markAttendance(data: {
  enrollmentId: number;
  attendanceDate: string; // YYYY-MM-DD
  status: 'Present' | 'Absent' | 'Late' | 'Excused';
  checkInTime?: string;
  notes?: string;
  markedBy: number; // userId
}) {
  const date = new Date(data.attendanceDate);
  return prisma.attendance.upsert({
    where: {
      enrollmentId_attendanceDate: {
        enrollmentId: data.enrollmentId,
        attendanceDate: date,
      },
    },
    update: {
      status: data.status as AttendanceStatus,
      checkInTime: data.checkInTime,
      notes: data.notes,
      markedBy: data.markedBy,
      markedAt: new Date(),
    },
    create: {
      enrollmentId: data.enrollmentId,
      attendanceDate: date,
      status: data.status as AttendanceStatus,
      checkInTime: data.checkInTime,
      notes: data.notes,
      markedBy: data.markedBy,
    },
  });
}

// Bulk mark attendance for a whole class on a date
export async function bulkMarkAttendance(
  records: Array<{
    enrollmentId: number;
    attendanceDate: string;
    status: 'Present' | 'Absent' | 'Late' | 'Excused';
    notes?: string;
    markedBy: number;
  }>
) {
  return Promise.all(records.map((r) => markAttendance(r)));
}

// Get attendance for a class on a specific date (via enrollment relation)
export async function getClassAttendanceByDate(classId: number, date: string) {
  const attendanceDate = new Date(date);
  return prisma.attendance.findMany({
    where: {
      enrollment: { classId },
      attendanceDate,
    },
    include: {
      enrollment: {
        include: {
          student: {
            include: {
              user: { select: { firstName: true, lastName: true, profilePictureUrl: true } },
            },
          },
        },
      },
    },
    orderBy: { enrollment: { student: { user: { lastName: 'asc' } } } },
  });
}

// Get attendance history for a student
export async function getStudentAttendance(studentId: number, classId?: number) {
  const where: {
    enrollment: { studentId: number; classId?: number };
  } = {
    enrollment: { studentId },
  };
  if (classId !== undefined) where.enrollment.classId = classId;
  return prisma.attendance.findMany({
    where,
    include: {
      enrollment: {
        include: {
          class: { include: { course: { select: { courseName: true } } } },
        },
      },
    },
    orderBy: { attendanceDate: 'desc' },
  });
}

// Update an existing attendance record
export async function updateAttendance(
  attendanceId: number,
  data: {
    status?: 'Present' | 'Absent' | 'Late' | 'Excused';
    notes?: string;
    checkInTime?: string;
  }
) {
  const existing = await prisma.attendance.findUnique({ where: { attendanceId } });
  if (!existing) throw new Error('Attendance record not found');
  return prisma.attendance.update({
    where: { attendanceId },
    data: {
      status: data.status as AttendanceStatus | undefined,
      notes: data.notes,
      checkInTime: data.checkInTime,
    },
  });
}

// Attendance report for a class
export async function getClassAttendanceReport(classId: number) {
  const records = await prisma.attendance.findMany({
    where: {
      enrollment: { classId },
    },
    include: {
      enrollment: {
        include: {
          student: {
            include: {
              user: { select: { firstName: true, lastName: true } },
            },
          },
        },
      },
    },
    orderBy: [{ enrollment: { studentId: 'asc' } }, { attendanceDate: 'asc' }],
  });

  type AttendanceRecord = (typeof records)[number];

  // Group by student
  const byStudent = new Map<number, { name: string; records: AttendanceRecord[] }>();
  for (const r of records) {
    const sid = r.enrollment.studentId;
    if (!byStudent.has(sid)) {
      const u = r.enrollment.student.user;
      byStudent.set(sid, { name: `${u.firstName} ${u.lastName}`, records: [] });
    }
    byStudent.get(sid)!.records.push(r);
  }

  return Array.from(byStudent.entries()).map(([studentId, { name, records: recs }]) => {
    const total = recs.length;
    const present = recs.filter((r) => ['Present', 'Late'].includes(r.status)).length;
    const absent = recs.filter((r) => r.status === 'Absent').length;
    const excused = recs.filter((r) => r.status === 'Excused').length;
    const percentage = total > 0 ? Math.round((present / total) * 100) : 0;
    return { studentId, name, total, present, absent, excused, percentage };
  });
}

// Attendance report for a student in a term
export async function getStudentAttendanceReport(studentId: number, termId: number) {
  const term = await prisma.term.findUnique({ where: { termId } });
  if (!term) {
    const err = new Error('Term not found') as Error & { statusCode: number };
    err.statusCode = 404;
    throw err;
  }

  const records = await prisma.attendance.findMany({
    where: {
      enrollment: { studentId },
      attendanceDate: { gte: term.startDate, lte: term.endDate },
    },
    include: {
      enrollment: {
        include: {
          class: { include: { course: { select: { courseName: true, courseCode: true } } } },
        },
      },
    },
    orderBy: { attendanceDate: 'desc' },
  });

  const total = records.length;
  const present = records.filter((r) => ['Present', 'Late'].includes(r.status)).length;
  const absent = records.filter((r) => r.status === 'Absent').length;
  const excused = records.filter((r) => r.status === 'Excused').length;
  const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

  return { studentId, total, present, absent, excused, percentage, records };
}
