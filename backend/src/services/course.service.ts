import { prisma } from '../lib/prisma';
import { CourseStatus } from '@prisma/client';

export interface CreateCourseInput {
  courseCode: string;
  courseName: string;
  description?: string;
  credits?: number;
  gradeLevel?: string;
  department?: string;
  isMandatory?: boolean;
  status?: CourseStatus;
}

export interface UpdateCourseInput {
  courseCode?: string;
  courseName?: string;
  description?: string;
  credits?: number;
  gradeLevel?: string;
  department?: string;
  isMandatory?: boolean;
  status?: CourseStatus;
}

export interface CourseFilters {
  status?: string;
  department?: string;
}

const courseSelect = {
  courseId: true,
  courseCode: true,
  courseName: true,
  description: true,
  credits: true,
  gradeLevel: true,
  department: true,
  isMandatory: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { classes: true } },
} as const;

export async function findAll(filters?: CourseFilters) {
  const where: { status?: CourseStatus; department?: string } = {};

  if (filters?.status) {
    where.status = filters.status as CourseStatus;
  }
  if (filters?.department) {
    where.department = filters.department;
  }

  return prisma.course.findMany({ where, select: courseSelect });
}

export async function findById(id: number) {
  return prisma.course.findUnique({
    where: { courseId: id },
    select: courseSelect,
  });
}

export async function create(data: CreateCourseInput) {
  return prisma.course.create({
    data: {
      courseCode: data.courseCode,
      courseName: data.courseName,
      description: data.description,
      credits: data.credits,
      gradeLevel: data.gradeLevel,
      department: data.department,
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
      gradeLevel: data.gradeLevel,
      department: data.department,
      isMandatory: data.isMandatory,
      status: data.status,
    },
    select: courseSelect,
  });
}

export async function remove(id: number) {
  return prisma.course.delete({ where: { courseId: id } });
}

export async function findByDepartment(dept: string) {
  return prisma.course.findMany({
    where: { department: dept },
    select: courseSelect,
  });
}
