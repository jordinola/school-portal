import { prisma } from '../lib/prisma';
import { GradeLevelHistoryStatus } from '@prisma/client';

export interface CreateHistoryInput {
  studentId: number;
  sectionId: number;
  academicYearId: number;
  paymentProofUrl?: string;
}

const historyInclude = {
  section: {
    include: {
      gradeLevel: { include: { schoolLevel: true } },
      academicYear: true,
      tutor: { include: { user: { select: { firstName: true, lastName: true } } } },
    },
  },
  academicYear: true,
} as const;

export async function findByStudent(studentId: number) {
  return prisma.studentGradeLevelHistory.findMany({
    where: { studentId },
    include: historyInclude,
    orderBy: { academicYear: { startDate: 'desc' } },
  });
}

export async function findCurrent(studentId: number) {
  return prisma.studentGradeLevelHistory.findFirst({
    where: { studentId, status: 'InProgress' },
    include: historyInclude,
  });
}

export async function create(data: CreateHistoryInput) {
  return prisma.studentGradeLevelHistory.create({
    data: {
      studentId: data.studentId,
      sectionId: data.sectionId,
      academicYearId: data.academicYearId,
      status: 'InProgress',
      paymentProofUrl: data.paymentProofUrl,
    },
    include: historyInclude,
  });
}

export async function updateStatus(historyId: number, status: GradeLevelHistoryStatus) {
  const isTerminal = status !== 'InProgress';
  return prisma.studentGradeLevelHistory.update({
    where: { historyId },
    data: {
      status,
      promotionDate: isTerminal ? new Date() : null,
    },
    include: historyInclude,
  });
}
