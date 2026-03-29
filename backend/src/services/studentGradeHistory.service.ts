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
  return prisma.$transaction(async (tx) => {
    const history = await tx.studentGradeLevelHistory.create({
      data: {
        studentId: data.studentId,
        sectionId: data.sectionId,
        academicYearId: data.academicYearId,
        status: 'InProgress',
        paymentProofUrl: data.paymentProofUrl,
      },
      include: historyInclude,
    });

    const year = await tx.academicYear.findUnique({
      where: { academicYearId: data.academicYearId },
      select: { status: true },
    });

    if (year?.status === 'Active') {
      const classes = await tx.class.findMany({
        where: { sectionId: data.sectionId, academicYearId: data.academicYearId },
        select: { classId: true },
      });

      const today = new Date();

      for (const cls of classes) {
        await tx.enrollment.upsert({
          where: { studentId_classId: { studentId: data.studentId, classId: cls.classId } },
          create: { studentId: data.studentId, classId: cls.classId, enrollmentDate: today, status: 'Enrolled' },
          update: { status: 'Enrolled', enrollmentDate: today },
        });
      }

      for (const cls of classes) {
        const count = await tx.enrollment.count({ where: { classId: cls.classId, status: 'Enrolled' } });
        await tx.class.update({ where: { classId: cls.classId }, data: { currentEnrollment: count } });
      }
    }

    return history;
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
