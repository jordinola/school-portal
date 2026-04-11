import { prisma } from '../lib/prisma';
import { CourseStatus } from '@prisma/client';

type FlatSchoolLevel = { schoolLevelId: number; name: string; type: string };

function flattenLevels(schoolLevels: { schoolLevel: FlatSchoolLevel }[]): FlatSchoolLevel[] {
  return schoolLevels.map(({ schoolLevel }) => schoolLevel);
}

function flattenCourse<T extends { schoolLevels: { schoolLevel: FlatSchoolLevel }[] }>(course: T) {
  return { ...course, schoolLevels: flattenLevels(course.schoolLevels) };
}

export interface CreateCourseInput {
  courseCode: string;
  courseName: string;
  description?: string;
  credits?: number;
  schoolLevelIds?: number[];
  departmentId?: number;
  isMandatory?: boolean;
  status?: CourseStatus;
}

export interface UpdateCourseInput {
  courseCode?: string;
  courseName?: string;
  description?: string;
  credits?: number;
  schoolLevelIds?: number[];
  departmentId?: number;
  isMandatory?: boolean;
  status?: CourseStatus;
}

export interface CourseFilters {
  status?: string;
  schoolLevelId?: number;
  departmentId?: number;
  gradeLevelId?: number;
}

const courseSelect = {
  courseId: true,
  courseCode: true,
  courseName: true,
  description: true,
  credits: true,
  departmentId: true,
  isMandatory: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  schoolLevels: { include: { schoolLevel: true } },
  department: true,
  _count: { select: { classes: true } },
} as const;

async function validateSchoolLevelSubset(departmentId: number, schoolLevelIds: number[]) {
  const dept = await prisma.department.findUnique({
    where: { departmentId },
    include: { schoolLevels: true },
  });
  if (!dept) return; // FK constraint handles missing dept
  const allowedIds = dept.schoolLevels.map((sl) => sl.schoolLevelId);
  const invalid = schoolLevelIds.filter((id) => !allowedIds.includes(id));
  if (invalid.length > 0) {
    const err = new Error('One or more school levels are not served by this department') as Error & { statusCode: number };
    err.statusCode = 422;
    throw err;
  }
}

export async function findAll(filters?: CourseFilters) {
  const where: {
    status?: CourseStatus;
    schoolLevels?: { some: { schoolLevelId: number } };
    departmentId?: number;
    gradeLevels?: { some: { gradeLevelId: number } };
  } = {};

  if (filters?.status) where.status = filters.status as CourseStatus;
  if (filters?.schoolLevelId) where.schoolLevels = { some: { schoolLevelId: filters.schoolLevelId } };
  if (filters?.departmentId) where.departmentId = filters.departmentId;
  if (filters?.gradeLevelId) where.gradeLevels = { some: { gradeLevelId: filters.gradeLevelId } };

  const rows = await prisma.course.findMany({ where, select: courseSelect });
  return rows.map(flattenCourse);
}

type GradeLevelJoinRow = {
  gradeLevel: { gradeLevelId: number; levelName: string; levelNumber: number; schoolLevel: FlatSchoolLevel };
};

export async function findById(id: number) {
  const course = await prisma.course.findUnique({
    where: { courseId: id },
    select: {
      ...courseSelect,
      gradeLevels: {
        include: {
          gradeLevel: { include: { schoolLevel: true } },
        },
        orderBy: [
          { gradeLevel: { schoolLevel: { schoolLevelId: 'asc' } } },
          { gradeLevel: { levelNumber: 'asc' } },
        ],
      },
    },
  });
  if (!course) return null;
  const flattened = flattenCourse(course);
  return {
    ...flattened,
    gradeLevels: flattened.gradeLevels.map((g: GradeLevelJoinRow) => g.gradeLevel),
  };
}

export async function create(data: CreateCourseInput) {
  if (data.departmentId && data.schoolLevelIds?.length) {
    await validateSchoolLevelSubset(data.departmentId, data.schoolLevelIds);
  }
  const course = await prisma.course.create({
    data: {
      courseCode: data.courseCode,
      courseName: data.courseName,
      description: data.description,
      credits: data.credits,
      departmentId: data.departmentId ?? null,
      isMandatory: data.isMandatory,
      status: data.status,
      schoolLevels: data.schoolLevelIds?.length
        ? { create: data.schoolLevelIds.map((schoolLevelId) => ({ schoolLevelId })) }
        : undefined,
    },
    select: courseSelect,
  });
  return flattenCourse(course);
}

export async function update(id: number, data: UpdateCourseInput) {
  if (data.departmentId && data.schoolLevelIds?.length) {
    await validateSchoolLevelSubset(data.departmentId, data.schoolLevelIds);
  }
  const course = await prisma.$transaction(async (tx) => {
    if (data.schoolLevelIds !== undefined) {
      await tx.courseSchoolLevel.deleteMany({ where: { courseId: id } });
      if (data.schoolLevelIds.length > 0) {
        await tx.courseSchoolLevel.createMany({
          data: data.schoolLevelIds.map((schoolLevelId) => ({ courseId: id, schoolLevelId })),
        });
      }
    }
    return tx.course.update({
      where: { courseId: id },
      data: {
        courseCode: data.courseCode,
        courseName: data.courseName,
        description: data.description,
        credits: data.credits,
        departmentId: data.departmentId ?? null,
        isMandatory: data.isMandatory,
        status: data.status,
      },
      select: courseSelect,
    });
  });
  return flattenCourse(course);
}

export async function remove(id: number) {
  return prisma.course.delete({ where: { courseId: id } });
}
