import { prisma } from '../lib/prisma';

function makeError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode: number };
  err.statusCode = statusCode;
  return err;
}

export interface CreateClassInput {
  courseId: number;
  termId: number;
  teacherId: number;
  className: string;
  sectionId: number;
  section?: string;
  maxCapacity?: number;
}

export interface UpdateClassInput {
  courseId?: number;
  termId?: number;
  teacherId?: number;
  className?: string;
  sectionId?: number;
  section?: string;
  maxCapacity?: number;
}

export interface ClassFilters {
  termId?: number;
  teacherId?: number;
  courseId?: number;
}

const classInclude = {
  course: true,
  term: { include: { academicYear: true } },
  teacher: {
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
  section: {
    include: { gradeLevel: { include: { schoolLevel: true } } },
  },
  _count: { select: { enrollments: true } },
} as const;

export async function findAll(filters?: ClassFilters) {
  const where: { termId?: number; teacherId?: number; courseId?: number } = {};

  if (filters?.termId) where.termId = filters.termId;
  if (filters?.teacherId) where.teacherId = filters.teacherId;
  if (filters?.courseId) where.courseId = filters.courseId;

  return prisma.class.findMany({ where, include: classInclude });
}

export async function findById(id: number) {
  return prisma.class.findUnique({
    where: { classId: id },
    include: classInclude,
  });
}

export async function findByTeacher(teacherId: number) {
  return prisma.class.findMany({
    where: { teacherId },
    include: {
      course: true,
      term: true,
    },
  });
}

export async function getStudents(classId: number) {
  return prisma.enrollment.findMany({
    where: { classId, status: 'Enrolled' },
    include: {
      student: {
        include: {
          user: {
            select: {
              userId: true,
              firstName: true,
              lastName: true,
              email: true,
              phoneNumber: true,
              profilePictureUrl: true,
            },
          },
        },
      },
    },
  });
}

export async function create(data: CreateClassInput) {
  return prisma.class.create({
    data: {
      courseId: data.courseId,
      termId: data.termId,
      teacherId: data.teacherId,
      className: data.className,
      sectionId: data.sectionId,
      maxCapacity: data.maxCapacity,
      currentEnrollment: 0,
    },
    include: classInclude,
  });
}

export async function update(id: number, data: UpdateClassInput) {
  return prisma.class.update({
    where: { classId: id },
    data: {
      courseId: data.courseId,
      termId: data.termId,
      teacherId: data.teacherId,
      className: data.className,
      sectionId: data.sectionId,
      maxCapacity: data.maxCapacity,
    },
    include: classInclude,
  });
}

export async function remove(id: number) {
  const cls = await prisma.class.findUnique({ where: { classId: id } });
  if (!cls) throw makeError('Class not found', 404);

  const enrollmentCount = await prisma.enrollment.count({ where: { classId: id } });
  if (enrollmentCount > 0) {
    throw makeError(
      `Cannot delete class: ${enrollmentCount} enrollment record(s) exist. Contact support to archive this class.`,
      422
    );
  }

  return prisma.class.delete({ where: { classId: id } });
}
