import { prisma } from '../lib/prisma';

export async function createOrUpdateGrade(data: {
  enrollmentId: number;
  assignmentId: number;
  pointsEarned: number;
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
        pointsEarned: data.pointsEarned,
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
      pointsEarned: data.pointsEarned,
      feedback: data.feedback,
      gradedDate: new Date(),
      gradedBy: data.gradedBy,
      submissionDate: new Date(),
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
  pointsEarned: number;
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

export async function calculateFinalGrade(enrollmentId: number) {
  const grades = await prisma.grade.findMany({
    where: { enrollmentId },
    include: {
      assignment: { select: { totalPoints: true, weightPercentage: true } },
    },
  });

  let totalWeighted = 0;
  let totalWeight = 0;

  for (const g of grades) {
    if (g.pointsEarned !== null) {
      const w = Number(g.assignment.weightPercentage ?? 0);
      const pct = (Number(g.pointsEarned) / Number(g.assignment.totalPoints)) * 100;
      totalWeighted += pct * w;
      totalWeight += w;
    }
  }

  const finalPct = totalWeight > 0
    ? Math.round((totalWeighted / totalWeight) * 100) / 100
    : 0;

  const letter =
    finalPct >= 90 ? 'A'
    : finalPct >= 80 ? 'B'
    : finalPct >= 70 ? 'C'
    : finalPct >= 60 ? 'D'
    : 'F';

  await prisma.enrollment.update({
    where: { enrollmentId },
    data: { finalPercentage: finalPct, finalGrade: letter },
  });

  return { finalPercentage: finalPct, letterGrade: letter };
}
