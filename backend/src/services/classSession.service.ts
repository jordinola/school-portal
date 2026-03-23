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

export async function listSessions(classId: number, startDate?: string, endDate?: string) {
  const cls = await prisma.class.findUnique({ where: { classId } });
  if (!cls) throw makeError('Class not found', 404);

  return prisma.classSession.findMany({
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
