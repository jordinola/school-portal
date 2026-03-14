import { prisma } from '../lib/prisma';

export interface CreateSectionInput {
  gradeLevelId: number;
  academicYearId: number;
  sectionName: string;
  tutorId?: number;
}

export interface UpdateSectionInput {
  sectionName?: string;
  tutorId?: number | null;
}

export interface SectionFilters {
  gradeLevelId?: number;
  academicYearId?: number;
}

const sectionInclude = {
  gradeLevel: { include: { schoolLevel: true } },
  academicYear: true,
  tutor: { include: { user: { select: { firstName: true, lastName: true } } } },
  _count: { select: { classes: true, studentHistories: true } },
} as const;

export async function findAll(filters: SectionFilters = {}) {
  const where: { gradeLevelId?: number; academicYearId?: number } = {};
  if (filters.gradeLevelId) where.gradeLevelId = filters.gradeLevelId;
  if (filters.academicYearId) where.academicYearId = filters.academicYearId;

  return prisma.section.findMany({
    where,
    include: sectionInclude,
    orderBy: [{ gradeLevel: { levelNumber: 'asc' } }, { sectionName: 'asc' }],
  });
}

export async function findById(id: number) {
  return prisma.section.findUnique({
    where: { sectionId: id },
    include: sectionInclude,
  });
}

export async function create(data: CreateSectionInput) {
  return prisma.section.create({
    data: {
      gradeLevelId: data.gradeLevelId,
      academicYearId: data.academicYearId,
      sectionName: data.sectionName,
      tutorId: data.tutorId ?? null,
    },
    include: sectionInclude,
  });
}

export async function update(id: number, data: UpdateSectionInput) {
  return prisma.section.update({
    where: { sectionId: id },
    data: {
      sectionName: data.sectionName,
      tutorId: data.tutorId,
    },
    include: sectionInclude,
  });
}

export async function remove(id: number) {
  return prisma.section.delete({ where: { sectionId: id } });
}
