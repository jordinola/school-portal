import { prisma } from '../lib/prisma';
import { AssignmentType, EnrollmentStatus } from '@prisma/client';

export async function getClassAssignments(classId: number) {
  return prisma.assignment.findMany({
    where: { classId },
    orderBy: { dueDate: 'asc' },
  });
}

export async function getById(assignmentId: number) {
  const assignment = await prisma.assignment.findUnique({
    where: { assignmentId },
    include: {
      class: { include: { course: true } },
      materials: { include: { material: true } },
    },
  });
  if (!assignment) throw new Error('Assignment not found');
  return assignment;
}

export async function create(classId: number, data: {
  title: string;
  description?: string;
  assignmentType?: string;
  classSessionId?: number;
  dueDate?: string;
}) {
  return prisma.assignment.create({
    data: {
      classId,
      title: data.title,
      description: data.description,
      assignmentType: data.assignmentType as AssignmentType | undefined,
      totalPoints: 20,
      classSessionId: data.classSessionId,
      dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
    },
  });
}

export async function update(assignmentId: number, data: Partial<{
  title: string;
  description: string;
  totalPoints: number;
  weightPercentage: number;
  dueDate: string;
}>) {
  const existing = await prisma.assignment.findUnique({ where: { assignmentId } });
  if (!existing) throw new Error('Assignment not found');

  return prisma.assignment.update({
    where: { assignmentId },
    data: {
      title: data.title,
      description: data.description,
      totalPoints: data.totalPoints,
      weightPercentage: data.weightPercentage,
      dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
    },
  });
}

export async function remove(assignmentId: number) {
  const existing = await prisma.assignment.findUnique({ where: { assignmentId } });
  if (!existing) throw new Error('Assignment not found');
  await prisma.assignment.delete({ where: { assignmentId } });
}

export async function linkMaterial(assignmentId: number, materialId: number, isRequired = true) {
  return prisma.assignmentMaterial.upsert({
    where: { assignmentId_materialId: { assignmentId, materialId } },
    update: { isRequired },
    create: { assignmentId, materialId, isRequired },
  });
}

export async function getAssignmentGrades(assignmentId: number) {
  const assignment = await prisma.assignment.findUnique({
    where: { assignmentId },
    select: {
      title: true,
      assignmentType: true,
      dueDate: true,
      class: {
        select: {
          section: {
            select: {
              gradeLevel: {
                select: {
                  schoolLevel: {
                    select: { type: true },
                  },
                },
              },
            },
          },
          enrollments: {
            where: { status: EnrollmentStatus.Enrolled },
            select: {
              enrollmentId: true,
              student: {
                select: {
                  user: { select: { firstName: true, lastName: true } },
                },
              },
              grades: {
                where: { assignmentId },
                select: {
                  gradeId: true,
                  score: true,
                  feedback: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!assignment) throw Object.assign(new Error('Assignment not found'), { statusCode: 404 });

  const cls = assignment.class;
  if (!cls) {
    throw Object.assign(new Error('Class not found for this assignment'), { statusCode: 422 });
  }
  if (!cls.section?.gradeLevel?.schoolLevel) {
    throw Object.assign(new Error('Class hierarchy is incomplete for this assignment'), { statusCode: 422 });
  }

  const schoolLevelType = cls.section.gradeLevel.schoolLevel.type as string;

  const students = cls.enrollments.map((enrollment) => {
    const grade = enrollment.grades[0] ?? null;
    return {
      enrollmentId: enrollment.enrollmentId,
      studentName: `${enrollment.student.user.firstName} ${enrollment.student.user.lastName}`,
      gradeId: grade?.gradeId ?? null,
      score: grade?.score ?? null,
      feedback: grade?.feedback ?? null,
    };
  });

  return {
    assignment: {
      title: assignment.title,
      assignmentType: assignment.assignmentType,
      dueDate: assignment.dueDate,
    },
    schoolLevelType,
    students,
  };
}
