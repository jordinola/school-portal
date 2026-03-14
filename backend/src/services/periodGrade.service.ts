import { prisma } from '../lib/prisma';

export interface UpsertPeriodGradeInput {
  enrollmentId: number;
  termId: number;
  numericGrade: number;
  letterGrade?: string;
  notes?: string;
  gradedBy?: number;
}

const periodGradeInclude = {
  term: true,
  grader: { include: { user: { select: { firstName: true, lastName: true } } } },
} as const;

export async function findByEnrollment(enrollmentId: number) {
  return prisma.periodGrade.findMany({
    where: { enrollmentId },
    include: periodGradeInclude,
    orderBy: { term: { startDate: 'asc' } },
  });
}

export async function upsert(data: UpsertPeriodGradeInput) {
  if (data.numericGrade < 0 || data.numericGrade > 20) {
    throw new Error('numericGrade must be between 0 and 20');
  }

  return prisma.periodGrade.upsert({
    where: { enrollmentId_termId: { enrollmentId: data.enrollmentId, termId: data.termId } },
    create: {
      enrollmentId: data.enrollmentId,
      termId: data.termId,
      numericGrade: data.numericGrade,
      letterGrade: data.letterGrade ?? null,
      notes: data.notes ?? null,
      gradedBy: data.gradedBy ?? null,
    },
    update: {
      numericGrade: data.numericGrade,
      letterGrade: data.letterGrade ?? null,
      notes: data.notes ?? null,
      gradedBy: data.gradedBy ?? null,
    },
    include: periodGradeInclude,
  });
}

export async function remove(periodGradeId: number) {
  return prisma.periodGrade.delete({ where: { periodGradeId } });
}
