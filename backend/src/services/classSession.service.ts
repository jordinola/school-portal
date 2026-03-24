import { prisma } from '../lib/prisma';

interface AppError extends Error { statusCode: number }
function makeError(message: string, statusCode: number): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  return err;
}

export interface CreateSessionInput {
  date: string;
  createdBy: number;
  topic?: string;
  notes?: string;
}

export interface UpdateSessionInput {
  topic?: string | null;
  notes?: string | null;
}

async function assertTeacherOwnsClass(classTeacherId: number, userId: number): Promise<void> {
  const teacher = await prisma.teacher.findUnique({ where: { userId } });
  if (!teacher) throw makeError('No teacher record found for this user', 403);
  if (teacher.teacherId !== classTeacherId) throw makeError('You do not have access to this class', 403);
}

export async function listSessions(classId: number, startDate?: string, endDate?: string, userId?: number) {
  const cls = await prisma.class.findUnique({ where: { classId } });
  if (!cls) throw makeError('Class not found', 404);

  const sessions = await prisma.classSession.findMany({
    where: {
      scheduleSlot: { classId },
      ...(startDate || endDate ? {
        date: {
          ...(startDate ? { gte: new Date(startDate) } : {}),
          ...(endDate ? { lte: new Date(endDate) } : {}),
        },
      } : {}),
    },
    include: {
      _count: { select: { assignments: true } },
    },
    orderBy: { date: 'desc' },
  });

  if (!userId) return sessions;

  // For authenticated students: replace _count.assignments with the pending
  // (ungraded) count so the timeline chip shows work still to be done.
  const enrollment = await prisma.enrollment.findFirst({
    where: { student: { userId }, class: { classId } },
    select: { enrollmentId: true },
  });
  if (!enrollment) return sessions;

  const sessionIds = sessions.map((s) => s.classSessionId);
  const pendingAssignments = await prisma.assignment.findMany({
    where: {
      classSessionId: { in: sessionIds },
      grades: { none: { enrollmentId: enrollment.enrollmentId } },
    },
    select: { classSessionId: true },
  });

  const pendingBySession = new Map<number, number>();
  for (const a of pendingAssignments) {
    if (a.classSessionId !== null) {
      pendingBySession.set(a.classSessionId, (pendingBySession.get(a.classSessionId) ?? 0) + 1);
    }
  }

  return sessions.map((s) => ({
    ...s,
    _count: { assignments: pendingBySession.get(s.classSessionId) ?? 0 },
  }));
}

export async function getSession(classId: number, sessionId: number) {
  const session = await prisma.classSession.findUnique({
    where: { classSessionId: sessionId },
    include: {
      scheduleSlot: true,
      assignments: { orderBy: { dueDate: 'asc' } },
      materials: { orderBy: { uploadDate: 'desc' } },
    },
  });
  if (!session || session.scheduleSlot.classId !== classId) throw makeError('Session not found', 404);
  return session;
}

export async function createSession(classId: number, data: CreateSessionInput) {
  // NOTE: uses findFirst to get any slot for this class — used to read academicYear date bounds
  // and obtain a scheduleSlotId. Resolving the correct slot from the session date's weekday
  // is out of scope for this iteration.
  const slot = await prisma.scheduleSlot.findFirst({
    where: { classId },
    include: { class: { include: { academicYear: { select: { startDate: true, endDate: true } } } } },
  });
  if (!slot) throw makeError('This class has no schedule slots — add a schedule before logging sessions', 404);

  const sessionDate = new Date(data.date);
  const { startDate, endDate } = slot.class.academicYear;
  if (sessionDate < startDate || sessionDate > endDate) {
    throw makeError(
      `Session date must fall within the academic year (${startDate.toISOString().slice(0, 10)} – ${endDate.toISOString().slice(0, 10)})`,
      422
    );
  }

  return prisma.classSession.create({
    data: {
      scheduleSlotId: slot.scheduleSlotId,
      date: sessionDate,
      topic: data.topic,
      notes: data.notes,
      createdBy: data.createdBy,
    },
  });
}

export async function updateSession(
  classId: number,
  sessionId: number,
  userId: number,
  data: UpdateSessionInput
) {
  const session = await prisma.classSession.findUnique({
    where: { classSessionId: sessionId },
    include: { scheduleSlot: { include: { class: { select: { classId: true, teacherId: true } } } } },
  });
  if (!session || session.scheduleSlot.class.classId !== classId) throw makeError('Session not found', 404);

  const user = await prisma.user.findUnique({
    where: { userId },
    include: { roles: { include: { role: true } } },
  });
  const isAdmin = user?.roles.some((r) => r.role.roleName === 'Administrator');
  if (!isAdmin) {
    await assertTeacherOwnsClass(session.scheduleSlot.class.teacherId, userId);
  }

  return prisma.classSession.update({
    where: { classSessionId: sessionId },
    data: { topic: data.topic, notes: data.notes },
  });
}

export async function getSessionAttendance(classId: number, sessionId: number) {
  const session = await getSession(classId, sessionId);
  const date = session.date;

  const enrollments = await prisma.enrollment.findMany({
    where: { classId, status: 'Enrolled' },
    include: {
      student: { include: { user: { select: { firstName: true, lastName: true } } } },
    },
    orderBy: { student: { user: { lastName: 'asc' } } },
  });

  const records = await prisma.attendance.findMany({
    where: {
      enrollmentId: { in: enrollments.map((e) => e.enrollmentId) },
      attendanceDate: date,
    },
  });

  const attendanceMap = new Map<number, string>();
  for (const r of records) attendanceMap.set(r.enrollmentId, r.status);

  const roster = enrollments.map((e) => ({
    enrollmentId: e.enrollmentId,
    studentId: e.studentId,
    studentName: `${e.student.user.firstName} ${e.student.user.lastName}`,
    status: attendanceMap.get(e.enrollmentId) ?? null,
  }));

  return { date, roster };
}

export async function bulkUpsertAttendance(
  classId: number,
  sessionId: number,
  userId: number,
  records: Array<{ enrollmentId: number; status: string }>
) {
  const session = await getSession(classId, sessionId);
  const date = session.date;

  // Validate that all enrollmentIds belong to this class (prevents cross-class attendance forgery)
  const validEnrollments = await prisma.enrollment.findMany({
    where: { classId, status: 'Enrolled', enrollmentId: { in: records.map((r) => r.enrollmentId) } },
    select: { enrollmentId: true },
  });
  const validIds = new Set(validEnrollments.map((e) => e.enrollmentId));
  const safeRecords = records.filter((r) => validIds.has(r.enrollmentId));

  await prisma.$transaction(
    safeRecords.map((r) =>
      prisma.attendance.upsert({
        where: { enrollmentId_attendanceDate: { enrollmentId: r.enrollmentId, attendanceDate: date } },
        create: {
          enrollmentId: r.enrollmentId,
          attendanceDate: date,
          status: r.status as 'Present' | 'Absent' | 'Late' | 'Excused',
          markedBy: userId,
        },
        update: {
          status: r.status as 'Present' | 'Absent' | 'Late' | 'Excused',
          markedBy: userId,
        },
      })
    )
  );

  return { updated: safeRecords.length };
}
