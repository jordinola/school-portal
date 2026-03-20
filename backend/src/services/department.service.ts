import { prisma } from '../lib/prisma';

export interface CreateDepartmentInput {
  departmentName: string;
  departmentHead?: number;
  description?: string;
  budget?: number;
  schoolLevelIds?: number[];
}

export interface UpdateDepartmentInput {
  departmentName?: string;
  departmentHead?: number;
  description?: string;
  budget?: number;
  schoolLevelIds?: number[];
}

type FlatSchoolLevel = { schoolLevelId: number; name: string; type: string };

function flattenLevels(schoolLevels: { schoolLevel: FlatSchoolLevel }[]): FlatSchoolLevel[] {
  return schoolLevels.map(({ schoolLevel }) => schoolLevel);
}

const departmentInclude = {
  head: {
    include: {
      user: {
        select: {
          userId: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    },
  },
  schoolLevels: { include: { schoolLevel: true } },
} as const;

export async function findAll() {
  const rows = await prisma.department.findMany({
    include: {
      ...departmentInclude,
      _count: { select: { courses: true } },
    },
  });
  return rows.map((d) => ({ ...d, schoolLevels: flattenLevels(d.schoolLevels) }));
}

export async function findById(id: number) {
  const department = await prisma.department.findUnique({
    where: { departmentId: id },
    include: {
      ...departmentInclude,
      courses: {
        select: {
          courseId: true,
          courseCode: true,
          courseName: true,
          status: true,
          credits: true,
          isMandatory: true,
        },
        orderBy: { courseName: 'asc' },
      },
    },
  });
  if (!department) return null;
  return { ...department, schoolLevels: flattenLevels(department.schoolLevels) };
}

export async function create(data: CreateDepartmentInput) {
  const department = await prisma.department.create({
    data: {
      departmentName: data.departmentName,
      departmentHead: data.departmentHead,
      description: data.description,
      budget: data.budget,
      schoolLevels: data.schoolLevelIds?.length
        ? { create: data.schoolLevelIds.map((schoolLevelId) => ({ schoolLevelId })) }
        : undefined,
    },
    include: departmentInclude,
  });
  return { ...department, schoolLevels: flattenLevels(department.schoolLevels) };
}

export async function update(id: number, data: UpdateDepartmentInput) {
  const department = await prisma.$transaction(async (tx) => {
    if (data.schoolLevelIds !== undefined) {
      await tx.departmentSchoolLevel.deleteMany({ where: { departmentId: id } });
      if (data.schoolLevelIds.length > 0) {
        await tx.departmentSchoolLevel.createMany({
          data: data.schoolLevelIds.map((schoolLevelId) => ({ departmentId: id, schoolLevelId })),
        });
      }
    }
    return tx.department.update({
      where: { departmentId: id },
      data: {
        departmentName: data.departmentName,
        departmentHead: data.departmentHead,
        description: data.description,
        budget: data.budget,
      },
      include: departmentInclude,
    });
  });
  return { ...department, schoolLevels: flattenLevels(department.schoolLevels) };
}

export async function remove(id: number) {
  const courseCount = await prisma.course.count({
    where: { departmentId: id },
  });
  if (courseCount > 0) {
    const err = new Error('Cannot delete — courses exist for this department') as Error & { status: number };
    err.status = 409;
    throw err;
  }
  return prisma.department.delete({ where: { departmentId: id } });
}
