import { prisma } from '../lib/prisma';

function makeError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode: number };
  err.statusCode = statusCode;
  return err;
}

export interface CreateClassInput {
  courseId: number;
  academicYearId: number;
  teacherId: number;
  className: string;
  sectionId: number;
  maxCapacity?: number;
}

export interface UpdateClassInput {
  courseId?: number;
  academicYearId?: number;
  teacherId?: number;
  className?: string;
  sectionId?: number;
  maxCapacity?: number;
}

export interface ClassFilters {
  academicYearId?: number;
  teacherId?: number;
  courseId?: number;
  sectionId?: number;
}

const classInclude = {
  course: true,
  academicYear: true,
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
  scheduleSlots: true,
  _count: { select: { enrollments: true } },
} as const;

export async function findAll(filters?: ClassFilters) {
  const where: {
    academicYearId?: number;
    teacherId?: number;
    courseId?: number;
    sectionId?: number;
  } = {};

  if (filters?.academicYearId) where.academicYearId = filters.academicYearId;
  if (filters?.teacherId) where.teacherId = filters.teacherId;
  if (filters?.courseId) where.courseId = filters.courseId;
  if (filters?.sectionId) where.sectionId = filters.sectionId;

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
      academicYear: true,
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
      academicYearId: data.academicYearId,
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
      academicYearId: data.academicYearId,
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
      `Cannot delete class: ${enrollmentCount} enrollment record(s) exist.`,
      422
    );
  }

  return prisma.class.delete({ where: { classId: id } });
}
