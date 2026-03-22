import { prisma } from '../lib/prisma';
import { AcademicYearStatus, Prisma } from '@prisma/client';

// ── Shared error factory ──────────────────────────────────────────────────────

interface AppError extends Error {
  statusCode: number;
}

function makeError(message: string, statusCode: number): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  return err;
}

// ── Input types ───────────────────────────────────────────────────────────────

export interface CreateAcademicYearInput {
  yearName: string;
  startDate: string;
  endDate: string;
}

export interface UpdateAcademicYearInput {
  yearName?: string;
  startDate?: string;
  endDate?: string;
}

export interface CreateTermForYearInput {
  termName: string;
  startDate: string;
  endDate: string;
}

export interface UpdateTermInput {
  termName?: string;
  startDate?: string;
  endDate?: string;
}

// ── List select (used by findAll, create, update, activate) ───────────────────

const listSelect = {
  academicYearId: true,
  yearName: true,
  startDate: true,
  endDate: true,
  isCurrent: true,
  status: true,
  _count: { select: { terms: true } },
} satisfies Prisma.AcademicYearSelect;

// ── Academic Year functions ───────────────────────────────────────────────────

export async function findAll() {
  return prisma.academicYear.findMany({
    select: listSelect,
    orderBy: { startDate: 'desc' },
  });
}

export async function findCurrent() {
  return prisma.academicYear.findFirst({
    where: { isCurrent: true },
    include: { terms: { orderBy: { startDate: 'asc' } } },
  });
}

export async function findById(id: number) {
  const year = await prisma.academicYear.findUnique({
    where: { academicYearId: id },
    include: { terms: { orderBy: { startDate: 'asc' } } },
  });
  if (!year) throw makeError('Academic year not found', 404);
  return year;
}

export async function create(data: CreateAcademicYearInput) {
  const start = new Date(data.startDate);
  const end = new Date(data.endDate);
  if (start >= end) throw makeError('Start date must be before end date', 400);

  try {
    return await prisma.academicYear.create({
      data: {
        yearName: data.yearName,
        startDate: start,
        endDate: end,
        status: AcademicYearStatus.Planned,
        isCurrent: false,
      },
      select: listSelect,
    });
  } catch (err) {
    if ((err as { code?: string }).code === 'P2002') {
      throw makeError('An academic year with this name already exists', 409);
    }
    throw err;
  }
}

export async function update(id: number, data: UpdateAcademicYearInput) {
  const year = await prisma.academicYear.findUnique({ where: { academicYearId: id } });
  if (!year) throw makeError('Academic year not found', 404);
  if (year.status === AcademicYearStatus.Completed) {
    throw makeError('Completed academic years cannot be modified', 403);
  }

  const start = data.startDate ? new Date(data.startDate) : year.startDate;
  const end = data.endDate ? new Date(data.endDate) : year.endDate;
  if (start >= end) throw makeError('Start date must be before end date', 400);

  try {
    return await prisma.academicYear.update({
      where: { academicYearId: id },
      data: {
        yearName: data.yearName,
        startDate: data.startDate ? start : undefined,
        endDate: data.endDate ? end : undefined,
      },
      select: listSelect,
    });
  } catch (err) {
    if ((err as { code?: string }).code === 'P2002') {
      throw makeError('An academic year with this name already exists', 409);
    }
    throw err;
  }
}

export async function remove(id: number) {
  const year = await prisma.academicYear.findUnique({ where: { academicYearId: id } });
  if (!year) throw makeError('Academic year not found', 404);
  if (year.status !== AcademicYearStatus.Planned) {
    throw makeError('Only planned academic years can be deleted', 400);
  }
  return prisma.academicYear.delete({ where: { academicYearId: id } });
}

export interface PreflightSection {
  sectionId: number;
  sectionName: string;
  gradeLevelName: string;
}

export interface ActivatePreflightResult {
  sectionsWithNoSchedule: PreflightSection[];
  totalSectionsToEnroll: number;
  totalStudentsToEnroll: number;
}

export async function activatePreflight(id: number): Promise<ActivatePreflightResult> {
  const year = await prisma.academicYear.findUnique({ where: { academicYearId: id } });
  if (!year) throw makeError('Academic year not found', 404);

  const sections = await prisma.section.findMany({
    where: { academicYearId: id },
    include: {
      gradeLevel: { select: { levelName: true } },
      classes: { include: { scheduleSlots: { select: { scheduleSlotId: true } } } },
    },
  });

  const sectionsWithNoSchedule: PreflightSection[] = sections
    .filter((s) => s.classes.every((c) => c.scheduleSlots.length === 0))
    .map((s) => ({
      sectionId: s.sectionId,
      sectionName: s.sectionName,
      gradeLevelName: s.gradeLevel.levelName,
    }));

  const totalStudentsToEnroll = await prisma.studentGradeLevelHistory.count({
    where: { academicYearId: id, status: 'InProgress' },
  });

  return {
    sectionsWithNoSchedule,
    totalSectionsToEnroll: sections.length,
    totalStudentsToEnroll,
  };
}

export async function activate(id: number) {
  return prisma.$transaction(async (tx) => {
    const year = await tx.academicYear.findUnique({ where: { academicYearId: id } });
    if (!year) throw makeError('Academic year not found', 404);
    if (year.status !== AcademicYearStatus.Planned) throw makeError('This academic year cannot be activated', 400);
    const activeYear = await tx.academicYear.findFirst({ where: { status: AcademicYearStatus.Active } });
    if (activeYear) throw makeError('Complete the current active year before activating a new one', 409);

    await tx.academicYear.updateMany({ data: { isCurrent: false } });
    const updated = await tx.academicYear.update({
      where: { academicYearId: id },
      data: { status: AcademicYearStatus.Active, isCurrent: true },
      select: listSelect,
    });

    // Enrollment batch: for each section → term → class → InProgress student → upsert Enrollment
    const sections = await tx.section.findMany({
      where: { academicYearId: id },
      include: {
        studentHistories: {
          where: { status: 'InProgress', academicYearId: id },
          select: { studentId: true },
        },
        classes: {
          include: { term: { select: { academicYearId: true } } },
        },
      },
    });

    const today = new Date();

    for (const section of sections) {
      for (const cls of section.classes) {
        if (cls.term.academicYearId !== id) continue;
        for (const { studentId } of section.studentHistories) {
          await tx.enrollment.upsert({
            where: { studentId_classId: { studentId, classId: cls.classId } },
            create: { studentId, classId: cls.classId, enrollmentDate: today, status: 'Enrolled' },
            update: { status: 'Enrolled', enrollmentDate: today },
          });
        }
      }
    }

    // Collect all affected class IDs
    const affectedClassIds = new Set<number>();
    for (const section of sections) {
      for (const cls of section.classes) {
        if (cls.term.academicYearId !== id) continue;
        affectedClassIds.add(cls.classId);
      }
    }

    // Update currentEnrollment counts with live count (accurate across multi-section classes)
    for (const classId of affectedClassIds) {
      const count = await tx.enrollment.count({ where: { classId, status: 'Enrolled' } });
      await tx.class.update({ where: { classId }, data: { currentEnrollment: count } });
    }

    return updated;
  });
}

// ── Term functions (nested under academic year) ───────────────────────────────

export async function findTermsByYear(academicYearId: number) {
  return prisma.term.findMany({
    where: { academicYearId },
    orderBy: { startDate: 'asc' },
  });
}

export async function createTermForYear(academicYearId: number, data: CreateTermForYearInput) {
  const year = await prisma.academicYear.findUnique({ where: { academicYearId } });
  if (!year) throw makeError('Academic year not found', 404);
  if (year.status === AcademicYearStatus.Completed) {
    throw makeError('Completed academic years cannot be modified', 403);
  }

  const start = new Date(data.startDate);
  const end = new Date(data.endDate);
  if (start >= end) throw makeError('Start date must be before end date', 400);
  if (start < year.startDate || end > year.endDate) {
    throw makeError('Term dates must fall within the academic year', 400);
  }

  return prisma.term.create({
    data: {
      academicYearId,
      termName: data.termName,
      startDate: start,
      endDate: end,
      isCurrent: false,
    },
  });
}

export async function updateTerm(termId: number, academicYearId: number, data: UpdateTermInput) {
  const term = await prisma.term.findUnique({
    where: { termId },
    include: { academicYear: true },
  });
  if (!term) throw makeError('Term not found', 404);
  if (term.academicYearId !== academicYearId) throw makeError('Term not found', 404);
  if (term.academicYear.status === AcademicYearStatus.Completed) {
    throw makeError('Completed academic years cannot be modified', 403);
  }

  const start = data.startDate ? new Date(data.startDate) : term.startDate;
  const end = data.endDate ? new Date(data.endDate) : term.endDate;
  if (start >= end) throw makeError('Start date must be before end date', 400);

  return prisma.term.update({
    where: { termId },
    data: {
      termName: data.termName,
      startDate: data.startDate ? start : undefined,
      endDate: data.endDate ? end : undefined,
    },
  });
}

export async function removeTerm(termId: number) {
  const term = await prisma.term.findUnique({ where: { termId } });
  if (!term) throw makeError('Term not found', 404);
  try {
    return await prisma.term.delete({ where: { termId } });
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === 'P2003') {
      throw makeError('Cannot delete this term — it is still in use', 409);
    }
    throw err;
  }
}
