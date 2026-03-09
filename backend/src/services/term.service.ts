import { prisma } from '../lib/prisma';

export interface CreateTermInput {
  academicYearId: number;
  termName: string;
  startDate: string;
  endDate: string;
  isCurrent?: boolean;
}

export interface UpdateTermInput {
  termName?: string;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
}

export async function findAll(academicYearId?: number) {
  return prisma.term.findMany({
    where: academicYearId ? { academicYearId } : undefined,
    include: { academicYear: true },
    orderBy: { startDate: 'asc' },
  });
}

export async function findById(id: number) {
  return prisma.term.findUnique({
    where: { termId: id },
    include: { academicYear: true },
  });
}

export async function create(data: CreateTermInput) {
  return prisma.term.create({
    data: {
      academicYearId: data.academicYearId,
      termName: data.termName,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      isCurrent: data.isCurrent,
    },
    include: { academicYear: true },
  });
}

export async function setCurrent(id: number) {
  // Find the term first to get its academicYearId
  const term = await prisma.term.findUnique({
    where: { termId: id },
    select: { academicYearId: true },
  });

  if (!term) throw new Error('Term not found');

  // Use a transaction: set all terms in same year to false, then set this one to true
  return prisma.$transaction(async (tx) => {
    await tx.term.updateMany({
      where: { academicYearId: term.academicYearId },
      data: { isCurrent: false },
    });

    return tx.term.update({
      where: { termId: id },
      data: { isCurrent: true },
      include: { academicYear: true },
    });
  });
}
