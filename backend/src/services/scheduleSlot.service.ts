import { DayOfWeek, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';

interface AppError extends Error {
  statusCode: number;
  conflictError?: string;
  detail?: Record<string, unknown>;
}

function makeError(message: string, statusCode: number, conflictError?: string, detail?: Record<string, unknown>): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  if (conflictError) err.conflictError = conflictError;
  if (detail) err.detail = detail;
  return err;
}

function timesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && aEnd > bStart;
}

export interface CreateSlotInput {
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  roomNumber?: string;
}

export type UpdateSlotInput = Partial<Omit<CreateSlotInput, 'dayOfWeek'>>;

const slotWithClassInclude = {
  class: {
    include: {
      course: { select: { courseName: true } },
      section: { select: { sectionName: true, gradeLevel: { select: { levelName: true } } } },
      teacher: { select: { user: { select: { firstName: true, lastName: true } } } },
    },
  },
} satisfies Prisma.ScheduleSlotInclude;

const classWithSectionInclude = {
  section: {
    include: {
      gradeLevel: {
        include: {
          schoolLevel: {
            select: {
              recessStartTime: true,
              recessEndTime: true,
              recess2StartTime: true,
              recess2EndTime: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.ClassInclude;

async function checkConflicts(
  teacherId: number,
  sectionId: number,
  dayOfWeek: DayOfWeek,
  startTime: string,
  endTime: string,
  recessPeriods: Array<{ start: string; end: string }>,
  excludeSlotId?: number
) {
  // Recess overlaps — check each period
  for (const period of recessPeriods) {
    if (timesOverlap(startTime, endTime, period.start, period.end)) {
      throw makeError('Slot overlaps with recess', 422, 'RECESS_OVERLAP', {
        recessStartTime: period.start,
        recessEndTime: period.end,
      });
    }
  }

  // Fetch all slots on the same day (across all classes) excluding this slot
  const sameDaySlots = await prisma.scheduleSlot.findMany({
    where: {
      dayOfWeek,
      ...(excludeSlotId ? { NOT: { scheduleSlotId: excludeSlotId } } : {}),
    },
    include: slotWithClassInclude,
  });

  for (const slot of sameDaySlots) {
    if (!timesOverlap(startTime, endTime, slot.startTime, slot.endTime)) continue;

    // Teacher conflict
    if (slot.class.teacherId === teacherId) {
      throw makeError('Teacher conflict', 422, 'TEACHER_CONFLICT', {
        teacherName: `${slot.class.teacher.user.firstName} ${slot.class.teacher.user.lastName}`,
        courseName: slot.class.course.courseName,
        gradeLevelName: slot.class.section.gradeLevel.levelName,
        sectionName: slot.class.section.sectionName,
        dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
      });
    }

    // Section conflict
    if (slot.class.sectionId === sectionId) {
      throw makeError('Section conflict', 422, 'SECTION_CONFLICT', {
        courseName: slot.class.course.courseName,
        gradeLevelName: slot.class.section.gradeLevel.levelName,
        sectionName: slot.class.section.sectionName,
        dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
      });
    }
  }
}

export async function createSlot(classId: number, data: CreateSlotInput) {
  const cls = await prisma.class.findUnique({
    where: { classId },
    include: classWithSectionInclude,
  });
  if (!cls) throw makeError('Class not found', 404);

  // Duplicate slot check (same classId + dayOfWeek)
  const existing = await prisma.scheduleSlot.findFirst({
    where: { classId, dayOfWeek: data.dayOfWeek },
  });
  if (existing) {
    throw makeError('A slot for this class on that day already exists', 422, 'DUPLICATE_SLOT', {
      dayOfWeek: data.dayOfWeek,
    });
  }

  const schoolLevel = cls.section.gradeLevel.schoolLevel;
  const recessPeriods = [
    schoolLevel.recessStartTime && schoolLevel.recessEndTime
      ? { start: schoolLevel.recessStartTime, end: schoolLevel.recessEndTime }
      : null,
    schoolLevel.recess2StartTime && schoolLevel.recess2EndTime
      ? { start: schoolLevel.recess2StartTime, end: schoolLevel.recess2EndTime }
      : null,
  ].filter((p): p is { start: string; end: string } => p !== null);

  await checkConflicts(
    cls.teacherId, cls.sectionId,
    data.dayOfWeek, data.startTime, data.endTime,
    recessPeriods
  );

  return prisma.scheduleSlot.create({
    data: { classId, ...data },
  });
}

export async function updateSlot(classId: number, slotId: number, data: UpdateSlotInput) {
  const slot = await prisma.scheduleSlot.findUnique({
    where: { scheduleSlotId: slotId },
    include: { class: { include: classWithSectionInclude } },
  });
  if (!slot || slot.classId !== classId) throw makeError('Slot not found', 404);

  const startTime = data.startTime ?? slot.startTime;
  const endTime = data.endTime ?? slot.endTime;
  const schoolLevel = slot.class.section.gradeLevel.schoolLevel;
  const recessPeriods = [
    schoolLevel.recessStartTime && schoolLevel.recessEndTime
      ? { start: schoolLevel.recessStartTime, end: schoolLevel.recessEndTime }
      : null,
    schoolLevel.recess2StartTime && schoolLevel.recess2EndTime
      ? { start: schoolLevel.recess2StartTime, end: schoolLevel.recess2EndTime }
      : null,
  ].filter((p): p is { start: string; end: string } => p !== null);

  await checkConflicts(
    slot.class.teacherId, slot.class.sectionId,
    slot.dayOfWeek, startTime, endTime,
    recessPeriods,
    slotId
  );

  return prisma.scheduleSlot.update({
    where: { scheduleSlotId: slotId },
    data: { startTime, endTime, roomNumber: data.roomNumber },
  });
}

export async function deleteSlot(classId: number, slotId: number) {
  const slot = await prisma.scheduleSlot.findUnique({ where: { scheduleSlotId: slotId } });
  if (!slot || slot.classId !== classId) throw makeError('Slot not found', 404);

  // Guard: reject if ClassSessions exist (classSession model added in Class Sessions plan)
  // When classSession is available in Prisma client, uncomment:
  // const sessionCount = await prisma.classSession.count({ where: { scheduleSlotId: slotId } });
  // if (sessionCount > 0) throw makeError(`Cannot delete slot: ${sessionCount} logged session(s) exist`, 422);

  return prisma.scheduleSlot.delete({ where: { scheduleSlotId: slotId } });
}

export async function findBySection(sectionId: number) {
  return prisma.scheduleSlot.findMany({
    where: { class: { sectionId } },
    include: {
      class: {
        include: {
          course: { select: { courseId: true, courseName: true } },
          teacher: { select: { teacherId: true, user: { select: { firstName: true, lastName: true } } } },
        },
      },
    },
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  });
}
