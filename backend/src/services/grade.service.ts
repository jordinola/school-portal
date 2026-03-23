import { prisma } from '../lib/prisma';

export async function createOrUpdateGrade(data: {
  enrollmentId: number;
  assignmentId: number;
  score: string;
  feedback?: string;
  gradedBy?: number;
}) {
  const existing = await prisma.grade.findFirst({
    where: { enrollmentId: data.enrollmentId, assignmentId: data.assignmentId },
  });

  if (existing) {
    return prisma.grade.update({
      where: { gradeId: existing.gradeId },
      data: {
        score: data.score,
        feedback: data.feedback,
        gradedDate: new Date(),
        gradedBy: data.gradedBy,
      },
    });
  }

  return prisma.grade.create({
    data: {
      enrollmentId: data.enrollmentId,
      assignmentId: data.assignmentId,
      score: data.score,
      feedback: data.feedback,
      gradedDate: new Date(),
      gradedBy: data.gradedBy,
      submissionDate: new Date(),
    },
  });
}

export async function updateGrade(
  gradeId: number,
  data: { score?: string; feedback?: string; gradedBy?: number }
) {
  const existing = await prisma.grade.findUnique({ where: { gradeId } });
  if (!existing) throw Object.assign(new Error('Grade not found'), { statusCode: 404 });

  return prisma.grade.update({
    where: { gradeId },
    data: {
      score: data.score,
      feedback: data.feedback,
      ...(data.score !== undefined && { gradedDate: new Date() }),
      gradedBy: data.gradedBy,
    },
  });
}

export async function getEnrollmentGrades(enrollmentId: number) {
  return prisma.grade.findMany({
    where: { enrollmentId },
    include: {
      assignment: {
        select: {
          title: true,
          totalPoints: true,
          weightPercentage: true,
          assignmentType: true,
          dueDate: true,
        },
      },
    },
    orderBy: { gradedDate: 'desc' },
  });
}

export async function bulkGrade(grades: Array<{
  enrollmentId: number;
  assignmentId: number;
  score: string;
  feedback?: string;
  gradedBy?: number;
}>) {
  return Promise.all(grades.map((g) => createOrUpdateGrade(g)));
}

export async function getClassGrades(classId: number) {
  return prisma.grade.findMany({
    where: { enrollment: { classId } },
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
      assignment: { select: { title: true, totalPoints: true, assignmentType: true } },
    },
    orderBy: [
      { enrollment: { student: { user: { lastName: 'asc' } } } },
      { assignment: { dueDate: 'asc' } },
    ],
  });
}
