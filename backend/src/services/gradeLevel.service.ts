import { prisma } from '../lib/prisma';

export interface GradeLevelFilters {
  schoolLevelId?: number;
}

export async function findAll(filters: GradeLevelFilters = {}) {
  const where: { schoolLevelId?: number } = {};
  if (filters.schoolLevelId) where.schoolLevelId = filters.schoolLevelId;

  return prisma.gradeLevel.findMany({
    where,
    include: { schoolLevel: true },
    orderBy: [{ schoolLevelId: 'asc' }, { levelNumber: 'asc' }],
  });
}

export async function findById(id: number) {
  return prisma.gradeLevel.findUnique({
    where: { gradeLevelId: id },
    include: { schoolLevel: true, sections: { orderBy: { sectionName: 'asc' } } },
  });
}
