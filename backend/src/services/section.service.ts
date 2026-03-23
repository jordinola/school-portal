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

const studentHistoryInclude = {
  student: {
    select: {
      studentId: true,
      studentNumber: true,
      status: true,
      user: { select: { firstName: true, lastName: true } },
    },
  },
} as const;

function makeError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode: number };
  err.statusCode = statusCode;
  return err;
}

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
  if (data.tutorId) {
    const conflict = await prisma.section.findFirst({
      where: { tutorId: data.tutorId, academicYearId: data.academicYearId },
    });
    if (conflict) {
      throw makeError('Teacher is already assigned as tutor to another section in this academic year', 409);
    }
  }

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
  if (data.tutorId !== undefined && data.tutorId !== null) {
    const existing = await prisma.section.findUnique({
      where: { sectionId: id },
      select: { academicYearId: true },
    });
    if (!existing) throw makeError('Section not found', 404);

    const conflict = await prisma.section.findFirst({
      where: {
        tutorId: data.tutorId,
        academicYearId: existing.academicYearId,
        NOT: { sectionId: id },
      },
    });
    if (conflict) {
      throw makeError('Teacher is already assigned as tutor to another section in this academic year', 409);
    }
  }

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
  const assignedCount = await prisma.studentGradeLevelHistory.count({ where: { sectionId: id } });
  if (assignedCount > 0) {
    throw makeError('Section has students assigned and cannot be deleted', 409);
  }
  return prisma.section.delete({ where: { sectionId: id } });
}

export async function findStudents(sectionId: number) {
  return prisma.studentGradeLevelHistory.findMany({
    where: { sectionId },
    include: studentHistoryInclude,
    orderBy: [{ student: { user: { lastName: 'asc' } } }, { student: { user: { firstName: 'asc' } } }],
  });
}

export async function assignStudent(sectionId: number, studentId: number) {
  const section = await prisma.section.findUnique({ where: { sectionId } });
  if (!section) throw makeError('Section not found', 404);

  const existing = await prisma.studentGradeLevelHistory.findFirst({
    where: { studentId, academicYearId: section.academicYearId },
  });

  if (!existing) {
    throw makeError(
      'Student is not enrolled for this academic year. Enroll them first via the student detail page.',
      400,
    );
  }

  if (existing.sectionId === sectionId) {
    throw makeError('Student is already assigned to this section', 409);
  }

  return prisma.studentGradeLevelHistory.update({
    where: { historyId: existing.historyId },
    data: { sectionId },
    include: studentHistoryInclude,
  });
}

export async function reassignStudent(fromSectionId: number, studentId: number, toSectionId: number) {
  const existing = await prisma.studentGradeLevelHistory.findFirst({
    where: { studentId, sectionId: fromSectionId },
  });
  if (!existing) throw makeError('Student assignment not found', 404);

  return prisma.studentGradeLevelHistory.update({
    where: { historyId: existing.historyId },
    data: { sectionId: toSectionId },
    include: studentHistoryInclude,
  });
}

export async function unassignStudent(sectionId: number, studentId: number) {
  const existing = await prisma.studentGradeLevelHistory.findFirst({
    where: { studentId, sectionId },
  });
  if (!existing) throw makeError('Student assignment not found', 404);

  return prisma.studentGradeLevelHistory.delete({ where: { historyId: existing.historyId } });
}

export async function syncEnrollments(sectionId: number) {
  // Section has a direct academicYearId column — no need to join the relation
  const section = await prisma.section.findUnique({
    where: { sectionId },
    include: { classes: { select: { classId: true } } },
  });
  if (!section) throw makeError('Section not found', 404);

  const histories = await prisma.studentGradeLevelHistory.findMany({
    where: { sectionId, academicYearId: section.academicYearId },
  });

  const today = new Date();
  const affected = new Set<number>();

  await prisma.$transaction(async (tx) => {
    for (const history of histories) {
      for (const cls of section.classes) {
        if (history.status === 'InProgress') {
          await tx.enrollment.upsert({
            where: { studentId_classId: { studentId: history.studentId, classId: cls.classId } },
            create: { studentId: history.studentId, classId: cls.classId, enrollmentDate: today, status: 'Enrolled' },
            update: { status: 'Enrolled' },
          });
        } else {
          await tx.enrollment.updateMany({
            where: { studentId: history.studentId, classId: cls.classId, status: 'Enrolled' },
            data: { status: 'Dropped' },
          });
        }
        affected.add(cls.classId);
      }
    }

    for (const classId of affected) {
      const count = await tx.enrollment.count({ where: { classId, status: 'Enrolled' } });
      await tx.class.update({ where: { classId }, data: { currentEnrollment: count } });
    }
  });

  return { synced: histories.length, classesUpdated: affected.size };
}
