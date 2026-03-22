import { prisma } from '../lib/prisma';

// Enroll a student in a class (capacity-safe transaction)
export async function enrollStudent(studentId: number, classId: number) {
  // Check if already enrolled
  const existing = await prisma.enrollment.findUnique({
    where: { studentId_classId: { studentId, classId } },
  });
  if (existing && existing.status === 'Enrolled') {
    throw new Error('Student is already enrolled in this class');
  }

  return await prisma.$transaction(async (tx) => {
    const cls = await tx.class.findUnique({
      where: { classId },
      select: { maxCapacity: true, currentEnrollment: true, className: true },
    });
    if (!cls) throw new Error('Class not found');
    if (cls.maxCapacity !== null && cls.currentEnrollment >= cls.maxCapacity) {
      throw new Error(`Class "${cls.className}" is full (${cls.currentEnrollment}/${cls.maxCapacity})`);
    }

    // Upsert: re-enroll if previously dropped
    let enrollment;
    if (existing) {
      enrollment = await tx.enrollment.update({
        where: { studentId_classId: { studentId, classId } },
        data: { status: 'Enrolled', enrollmentDate: new Date() },
      });
    } else {
      enrollment = await tx.enrollment.create({
        data: { studentId, classId, enrollmentDate: new Date(), status: 'Enrolled' },
      });
      // Only increment if it's a brand new enrollment
      await tx.class.update({
        where: { classId },
        data: { currentEnrollment: { increment: 1 } },
      });
    }

    return enrollment;
  });
}

// Get all enrollments for a student
export async function getStudentEnrollments(studentId: number) {
  return prisma.enrollment.findMany({
    where: { studentId },
    include: {
      class: {
        include: {
          course: { select: { courseCode: true, courseName: true, credits: true } },
          academicYear: { select: { academicYearId: true, yearName: true } },
          teacher: {
            include: { user: { select: { firstName: true, lastName: true } } },
          },
        },
      },
    },
    orderBy: { enrollmentDate: 'desc' },
  });
}

// Get the roster for a class
export async function getClassRoster(classId: number) {
  return prisma.enrollment.findMany({
    where: { classId, status: 'Enrolled' },
    include: {
      student: {
        include: {
          user: {
            select: {
              userId: true, email: true, firstName: true,
              lastName: true, phoneNumber: true, profilePictureUrl: true,
            },
          },
        },
      },
    },
    orderBy: { student: { user: { lastName: 'asc' } } },
  });
}

// Drop a student from a class
export async function dropEnrollment(enrollmentId: number) {
  const enrollment = await prisma.enrollment.findUnique({
    where: { enrollmentId },
    include: { class: true },
  });
  if (!enrollment) throw new Error('Enrollment not found');
  if (enrollment.status !== 'Enrolled') throw new Error('Cannot drop — enrollment is not active');

  return await prisma.$transaction(async (tx) => {
    const updated = await tx.enrollment.update({
      where: { enrollmentId },
      data: { status: 'Dropped' },
    });

    // Decrement class enrollment count
    await tx.class.update({
      where: { classId: enrollment.classId },
      data: { currentEnrollment: { decrement: 1 } },
    });

    return updated;
  });
}

// Get transcript for a student (completed enrollments with final grades)
export async function getTranscript(studentId: number) {
  const enrollments = await prisma.enrollment.findMany({
    where: { studentId, status: { in: ['Completed', 'Enrolled'] } },
    include: {
      class: {
        include: {
          course: { select: { courseCode: true, courseName: true, credits: true } },
          academicYear: { select: { yearName: true } },
        },
      },
      grades: {
        include: {
          assignment: {
            select: { title: true, totalPoints: true, weightPercentage: true, assignmentType: true },
          },
        },
      },
    },
    orderBy: { enrollmentDate: 'asc' },
  });

  return enrollments.map((e) => {
    let totalWeighted = 0, totalWeight = 0;
    for (const g of e.grades) {
      if (g.pointsEarned !== null) {
        const w = Number(g.assignment.weightPercentage ?? 0);
        const pct = (Number(g.pointsEarned) / Number(g.assignment.totalPoints)) * 100;
        totalWeighted += pct * w;
        totalWeight += w;
      }
    }
    const finalPct = totalWeight > 0 ? Math.round((totalWeighted / totalWeight) * 100) / 100 : null;
    const letterGrade = finalPct === null ? null
      : finalPct >= 90 ? 'A' : finalPct >= 80 ? 'B' : finalPct >= 70 ? 'C' : finalPct >= 60 ? 'D' : 'F';

    return {
      enrollmentId: e.enrollmentId,
      status: e.status,
      enrollmentDate: e.enrollmentDate,
      finalPercentage: e.finalPercentage ?? finalPct,
      finalGrade: e.finalGrade ?? letterGrade,
      class: e.class,
      gradeCount: e.grades.length,
    };
  });
}
