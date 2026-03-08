import { prisma } from '../lib/prisma';
import { AssignmentType } from '@prisma/client';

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
  totalPoints: number;
  weightPercentage?: number;
  dueDate?: string;
}) {
  return prisma.assignment.create({
    data: {
      classId,
      title: data.title,
      description: data.description,
      assignmentType: data.assignmentType as AssignmentType | undefined,
      totalPoints: data.totalPoints,
      weightPercentage: data.weightPercentage,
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
