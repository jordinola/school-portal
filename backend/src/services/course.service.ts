import { prisma } from '../lib/prisma';
import { CourseStatus } from '@prisma/client';

export interface CreateCourseInput {
  courseCode: string;
  courseName: string;
  description?: string;
  credits?: number;
  schoolLevelId?: number;
  departmentId?: number;
  isMandatory?: boolean;
  status?: CourseStatus;
}

export interface UpdateCourseInput {
  courseCode?: string;
  courseName?: string;
  description?: string;
  credits?: number;
  schoolLevelId?: number;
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
  schoolLevelId: true,
  departmentId: true,
  isMandatory: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  schoolLevel: true,
  department: true,
  _count: { select: { classes: true } },
} as const;

export async function findAll(filters?: CourseFilters) {
  const where: {
    status?: CourseStatus;
    schoolLevelId?: number;
    departmentId?: number;
    gradeLevels?: { some: { gradeLevelId: number } };
  } = {};

  if (filters?.status) {
    where.status = filters.status as CourseStatus;
  }
  if (filters?.schoolLevelId) where.schoolLevelId = filters.schoolLevelId;
  if (filters?.departmentId) where.departmentId = filters.departmentId;
  if (filters?.gradeLevelId) where.gradeLevels = { some: { gradeLevelId: filters.gradeLevelId } };

  return prisma.course.findMany({ where, select: courseSelect });
}

export async function findById(id: number) {
  return prisma.course.findUnique({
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
}

export async function create(data: CreateCourseInput) {
  return prisma.course.create({
    data: {
      courseCode: data.courseCode,
      courseName: data.courseName,
      description: data.description,
      credits: data.credits,
      schoolLevelId: data.schoolLevelId ?? null,
      departmentId: data.departmentId ?? null,
      isMandatory: data.isMandatory,
      status: data.status,
    },
    select: courseSelect,
  });
}

export async function update(id: number, data: UpdateCourseInput) {
  return prisma.course.update({
    where: { courseId: id },
    data: {
      courseCode: data.courseCode,
      courseName: data.courseName,
      description: data.description,
      credits: data.credits,
      schoolLevelId: data.schoolLevelId ?? null,
      departmentId: data.departmentId ?? null,
      isMandatory: data.isMandatory,
      status: data.status,
    },
    select: courseSelect,
  });
}

export async function remove(id: number) {
  return prisma.course.delete({ where: { courseId: id } });
}
