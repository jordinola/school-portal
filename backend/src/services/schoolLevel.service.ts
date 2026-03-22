import { prisma } from '../lib/prisma';

export interface UpdateSchoolLevelInput {
  name?: string;
  description?: string;
  recessStartTime?: string | null;
  recessEndTime?: string | null;
  recess2StartTime?: string | null;
  recess2EndTime?: string | null;
}

const schoolLevelInclude = {
  _count: { select: { gradeLevels: true, teachers: true, courseLevels: true } },
} as const;

export async function findAll() {
  return prisma.schoolLevel.findMany({
    include: schoolLevelInclude,
    orderBy: { schoolLevelId: 'asc' },
  });
}

export async function findById(id: number) {
  return prisma.schoolLevel.findUnique({
    where: { schoolLevelId: id },
    include: {
      ...schoolLevelInclude,
      gradeLevels: { orderBy: { levelNumber: 'asc' } },
    },
  });
}

export async function update(id: number, data: UpdateSchoolLevelInput) {
  return prisma.schoolLevel.update({
    where: { schoolLevelId: id },
    data: {
      name: data.name,
      description: data.description,
      recessStartTime: data.recessStartTime,
      recessEndTime: data.recessEndTime,
      recess2StartTime: data.recess2StartTime,
      recess2EndTime: data.recess2EndTime,
    },
    include: schoolLevelInclude,
  });
}
