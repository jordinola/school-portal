import { prisma } from '../lib/prisma';

export interface GradeLevelFilters {
  schoolLevelId?: number;
  academicYearId?: number;
}

export interface CreateGradeLevelInput {
  schoolLevelId: number;
  levelNumber: number;
  levelName: string;
}

export interface UpdateGradeLevelInput {
  levelNumber?: number;
  levelName?: string;
}

export async function findAll(filters: GradeLevelFilters = {}) {
  const where: { schoolLevelId?: number } = {};
  if (filters.schoolLevelId) where.schoolLevelId = filters.schoolLevelId;

  if (filters.academicYearId) {
    return prisma.gradeLevel.findMany({
      where,
      include: {
        schoolLevel: true,
        _count: { select: { sections: { where: { academicYearId: filters.academicYearId } } } },
      },
      orderBy: [{ schoolLevelId: 'asc' }, { levelNumber: 'asc' }],
    });
  }

  return prisma.gradeLevel.findMany({
    where,
    include: { schoolLevel: true, _count: { select: { sections: true } } },
    orderBy: [{ schoolLevelId: 'asc' }, { levelNumber: 'asc' }],
  });
}

export async function findById(id: number) {
  return prisma.gradeLevel.findUnique({
    where: { gradeLevelId: id },
    include: { schoolLevel: true, sections: { orderBy: { sectionName: 'asc' } } },
  });
}

export async function create(data: CreateGradeLevelInput) {
  return prisma.gradeLevel.create({
    data: {
      schoolLevelId: data.schoolLevelId,
      levelNumber: data.levelNumber,
      levelName: data.levelName,
    },
    include: { schoolLevel: true },
  });
}

export async function update(id: number, data: UpdateGradeLevelInput) {
  return prisma.gradeLevel.update({
    where: { gradeLevelId: id },
    data: {
      levelNumber: data.levelNumber,
      levelName: data.levelName,
    },
    include: { schoolLevel: true },
  });
}

export async function remove(id: number) {
  const sectionCount = await prisma.section.count({ where: { gradeLevelId: id } });
  if (sectionCount > 0) {
    const err = new Error('Grade level has sections and cannot be deleted');
    (err as Error & { statusCode: number }).statusCode = 409;
    throw err;
  }
  return prisma.gradeLevel.delete({ where: { gradeLevelId: id } });
}

export async function findEligibleStudents(gradeLevelId: number, academicYearId: number) {
  // Resolve the section IDs that belong to this grade level for this year
  const sections = await prisma.section.findMany({
    where: { gradeLevelId, academicYearId },
    select: { sectionId: true },
  });
  const gradeLevelSectionIds = sections.map((s) => s.sectionId);

  // Return students who:
  //   - are enrolled in this academic year (have a history record for it)
  //   - are NOT already assigned to a section in this grade level
  return prisma.student.findMany({
    where: {
      status: 'Active',
      gradeLevelHistories: {
        some: { academicYearId },
        none: { sectionId: { in: gradeLevelSectionIds } },
      },
    },
    include: {
      user: { select: { firstName: true, lastName: true } },
    },
    orderBy: [{ user: { lastName: 'asc' } }, { user: { firstName: 'asc' } }],
  });
}
