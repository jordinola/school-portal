import { prisma } from '../lib/prisma';

function conflict(message: string): Error & { status: number } {
  const err = new Error(message) as Error & { status: number };
  err.status = 409;
  return err;
}

export async function listByCourse(courseId: number) {
  return prisma.courseGradeLevel.findMany({
    where: { courseId },
    include: {
      gradeLevel: {
        include: { schoolLevel: true },
      },
    },
    orderBy: [
      { gradeLevel: { schoolLevel: { schoolLevelId: 'asc' } } },
      { gradeLevel: { levelNumber: 'asc' } },
    ],
  });
}

export async function assign(courseId: number, gradeLevelId: number) {
  const gradeLevel = await prisma.gradeLevel.findUnique({
    where: { gradeLevelId },
    select: { schoolLevelId: true },
  });

  if (gradeLevel) {
    const membership = await prisma.courseSchoolLevel.findFirst({
      where: { courseId, schoolLevelId: gradeLevel.schoolLevelId },
    });
    if (!membership) {
      const err = new Error("Grade level's school level is not in this course's school levels") as Error & { status: number };
      err.status = 422;
      throw err;
    }
  }

  try {
    return await prisma.courseGradeLevel.create({
      data: { courseId, gradeLevelId },
      include: {
        gradeLevel: { include: { schoolLevel: true } },
      },
    });
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: string }).code === 'P2002') {
      throw conflict('Grade level is already assigned to this course');
    }
    throw err;
  }
}

export async function unassign(courseId: number, gradeLevelId: number) {
  await prisma.courseGradeLevel.deleteMany({
    where: { courseId, gradeLevelId },
  });
}

export async function listByGradeLevel(gradeLevelId: number) {
  return prisma.courseGradeLevel.findMany({
    where: { gradeLevelId },
    include: {
      course: {
        select: {
          courseId: true,
          courseCode: true,
          courseName: true,
          status: true,
          credits: true,
          isMandatory: true,
          department: { select: { departmentId: true, departmentName: true } },
        },
      },
    },
    orderBy: { course: { courseName: 'asc' } },
  });
}
