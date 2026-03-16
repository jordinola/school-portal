import { prisma } from '../lib/prisma';
import { AcademicYearStatus, Prisma } from '@prisma/client';

// ── Shared error factory ──────────────────────────────────────────────────────

function makeError(message: string, statusCode: number): Error {
  const err = new Error(message);
  (err as Error & { statusCode: number }).statusCode = statusCode;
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
  isCurrent?: boolean;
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

  return prisma.academicYear.create({
    data: {
      yearName: data.yearName,
      startDate: start,
      endDate: end,
      status: AcademicYearStatus.Planned,
      isCurrent: false,
    },
    select: listSelect,
  });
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

  return prisma.academicYear.update({
    where: { academicYearId: id },
    data: {
      yearName: data.yearName,
      startDate: data.startDate ? new Date(data.startDate) : undefined,
      endDate: data.endDate ? new Date(data.endDate) : undefined,
    },
    select: listSelect,
  });
}

export async function remove(id: number) {
  const year = await prisma.academicYear.findUnique({ where: { academicYearId: id } });
  if (!year) throw makeError('Academic year not found', 404);
  if (year.status !== AcademicYearStatus.Planned) {
    throw makeError('Only planned academic years can be deleted', 400);
  }
  return prisma.academicYear.delete({ where: { academicYearId: id } });
}

export async function activate(id: number) {
  const year = await prisma.academicYear.findUnique({ where: { academicYearId: id } });
  if (!year) throw makeError('Academic year not found', 404);
  if (year.status !== AcademicYearStatus.Planned) {
    throw makeError('This academic year cannot be activated', 400);
  }
  const activeYear = await prisma.academicYear.findFirst({
    where: { status: AcademicYearStatus.Active },
  });
  if (activeYear) {
    throw makeError('Complete the current active year before activating a new one', 409);
  }

  return prisma.$transaction(async (tx) => {
    await tx.academicYear.updateMany({ data: { isCurrent: false } });
    return tx.academicYear.update({
      where: { academicYearId: id },
      data: { status: AcademicYearStatus.Active, isCurrent: true },
      select: listSelect,
    });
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
      isCurrent: data.isCurrent ?? false,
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
      startDate: data.startDate ? new Date(data.startDate) : undefined,
      endDate: data.endDate ? new Date(data.endDate) : undefined,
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
