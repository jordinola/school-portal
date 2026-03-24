import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { hashPassword } from '../utils/hash';
import { generateStudentNumber } from './studentNumber.service';
import { calculateGradeLevel } from '../utils/gradeLevel';
import { generateTempPassword } from '../utils/tempPassword';
import { CreateStudentInput } from '../validators/student.validator';

// Narrow update type for the existing PATCH/PUT endpoint (legacy flat fields)
export interface UpdateStudentInput {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  dateOfBirth?: string;
  currentGradeLevel?: string;
  section?: string;
  bloodGroup?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelationship?: string;
  medicalConditions?: string;
  allergies?: string;
}

export interface StudentAssignmentItem {
  assignmentId: number;
  title: string;
  assignmentType: string | null;
  dueDate: string | null;
  courseName: string;
  score: string | null;
  classId: number;
  classSessionId: number | null;
}

export interface StudentCourseItem {
  courseId: number;
  classId: number;
  courseName: string;
  teacherName: string;
  currentGrade: string | null;
}

export interface StudentScheduleResult {
  slots: Array<{
    scheduleSlotId: number;
    classId: number;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    roomNumber: string | null;
    class: {
      classId: number;
      course: { courseId: number; courseName: string };
      teacher: { teacherId: number; user: { firstName: string; lastName: string } };
    };
  }>;
  recessStartTime: string | null;
  recessEndTime: string | null;
  recess2StartTime: string | null;
  recess2EndTime: string | null;
}

export interface StudentFilters {
  search?: string;
  status?: 'Active' | 'Inactive' | 'Graduated' | 'Transferred' | 'Dropped' | 'Suspended';
  gradeLevel?: string;
  page?: number;
  limit?: number;
}

// List students with pagination and search
export async function findAll(filters: StudentFilters = {}) {
  const { search, status, gradeLevel, page = 1, limit = 20 } = filters;
  const skip = (page - 1) * limit;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {};
  if (status) where.status = status;
  if (search) {
    where.user = {
      OR: [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ],
    };
  }

  const [data, total] = await Promise.all([
    prisma.student.findMany({
      where,
      skip,
      take: limit,
      orderBy: { user: { lastName: 'asc' } },
      include: {
        user: {
          select: {
            userId: true,
            username: true,
            email: true,
            firstName: true,
            lastName: true,
            phoneNumber: true,
            profilePictureUrl: true,
            status: true,
          },
        },
      },
    }),
    prisma.student.count({ where }),
  ]);

  return { data, total, page, limit, hasMore: skip + data.length < total };
}

// Get single student with full profile
export async function findById(studentId: number) {
  const student = await prisma.student.findUnique({
    where: { studentId },
    include: {
      user: {
        select: {
          userId: true,
          username: true,
          email: true,
          firstName: true,
          lastName: true,
          phoneNumber: true,
          dateOfBirth: true,
          gender: true,
          address: true,
          city: true,
          state: true,
          postalCode: true,
          country: true,
          profilePictureUrl: true,
          status: true,
          createdAt: true,
        },
      },
      parents: {
        include: {
          parent: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  email: true,
                  phoneNumber: true,
                },
              },
            },
          },
        },
      },
      enrollments: {
        where: { status: 'Enrolled' },
        include: { class: { include: { course: true, academicYear: true } } },
        take: 5,
      },
    },
  });
  if (!student) throw new Error('Student not found');
  return student;
}

// Generates username as firstName.lastName (lowercased, diacritics stripped).
// If taken, appends an incrementing suffix: john.doe2, john.doe3, etc.
// Must run inside a transaction to prevent races.
async function generateUsername(
  tx: Prisma.TransactionClient,
  firstName: string,
  lastName: string,
): Promise<string> {
  const base = `${firstName}.${lastName}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9.]/g, '');

  const existing = await tx.user.findMany({
    where: { username: { startsWith: base } },
    select: { username: true },
  });

  if (existing.length === 0) return base;

  const taken = new Set(existing.map((u) => u.username));
  if (!taken.has(base)) return base;

  let suffix = 2;
  while (taken.has(`${base}${suffix}`)) suffix++;
  return `${base}${suffix}`;
}

// Create student (creates user account + student record atomically)
// Returns the created student, user summary, and a one-time plaintext temp password.
export async function create(input: CreateStudentInput, createdByUserId: number) {
  // 1. Auto-generate student number if not provided
  const studentNumber = input.studentNumber ?? (await generateStudentNumber());

  // 2. Auto-calculate grade level if not provided
  const gradeLevel =
    input.currentGradeLevel ??
    (input.dateOfBirth
      ? (calculateGradeLevel(new Date(input.dateOfBirth)) ?? undefined)
      : undefined);

  // 3. Uniqueness checks
  const existingStudentNumber = await prisma.student.findUnique({ where: { studentNumber } });
  if (existingStudentNumber) throw new Error(`Student number ${studentNumber} already exists`);

  const existingUser = await prisma.user.findFirst({ where: { email: input.email } });
  if (existingUser) throw new Error('Email already exists');

  // 4. Role lookup
  const studentRole = await prisma.role.findUnique({ where: { roleName: 'Student' } });
  if (!studentRole) throw new Error('Student role not configured');

  // 5. Generate temporary password
  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);

  return await prisma.$transaction(async (tx) => {
    // 6. Generate username: firstName.lastName with conflict resolution
    const username = await generateUsername(tx, input.firstName, input.lastName);

    // Create User
    const user = await tx.user.create({
      data: {
        username,
        email: input.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        phoneNumber: input.phoneNumber || null,
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        gender: input.gender as any,
        address: input.address || null,
        city: input.city || null,
        state: input.state || null,
        postalCode: input.postalCode || null,
        country: input.country || null,
        nationality: input.nationality || null,
        profilePictureUrl: input.profilePictureUrl || null,
        roles: { create: [{ roleId: studentRole.roleId }] },
      },
    });

    // Create Student
    const student = await tx.student.create({
      data: {
        userId: user.userId,
        studentNumber,
        enrollmentDate: new Date(input.enrollmentDate),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        status: input.status as any,
        createdBy: createdByUserId,
        // Legacy flat columns — kept for backwards compat with existing GET endpoints
        emergencyContactName: input.emergencyContacts[0]?.fullName ?? null,
        emergencyContactPhone: input.emergencyContacts[0]?.phone ?? null,
        emergencyContactRelationship: input.emergencyContacts[0]?.relationship ?? null,
        medicalConditions: input.medicalConditions || null,
        allergies: input.allergies || null,
        bloodGroup: input.bloodType || null,
      },
    });

    // Create EmergencyContact rows
    await tx.emergencyContact.createMany({
      data: input.emergencyContacts.map((c, i) => ({
        studentId: student.studentId,
        fullName: c.fullName,
        relationship: c.relationship,
        phone: c.phone,
        email: c.email || null,
        address: c.address || null,
        isPrimary: c.isPrimary ?? i === 0,
      })),
    });

    // Create StudentHealth row only if any health field is provided
    const hasHealthData =
      input.bloodType ||
      input.allergies ||
      input.medicalConditions ||
      (input.medications && input.medications.length > 0) ||
      input.doctorName ||
      input.insuranceProvider ||
      input.activityRestrictions;

    if (hasHealthData) {
      await tx.studentHealth.create({
        data: {
          studentId: student.studentId,
          bloodType: input.bloodType || null,
          allergies: input.allergies || null,
          medicalConditions: input.medicalConditions || null,
          medications:
            input.medications && input.medications.length > 0 ? input.medications : undefined,
          doctorName: input.doctorName || null,
          doctorPhone: input.doctorPhone || null,
          insuranceProvider: input.insuranceProvider || null,
          insurancePolicyNumber: input.insurancePolicyNumber || null,
          activityRestrictions: input.activityRestrictions || null,
        },
      });
    }

    return {
      student,
      user: {
        userId: user.userId,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
      tempPassword, // plaintext — returned once, never stored again
    };
  });
}

// Update student info
export async function update(studentId: number, data: UpdateStudentInput) {
  const student = await prisma.student.findUnique({ where: { studentId } });
  if (!student) throw new Error('Student not found');

  return await prisma.$transaction(async (tx) => {
    if (data.firstName || data.lastName || data.phoneNumber) {
      await tx.user.update({
        where: { userId: student.userId },
        data: {
          firstName: data.firstName,
          lastName: data.lastName,
          phoneNumber: data.phoneNumber,
          dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
        },
      });
    }

    return tx.student.update({
      where: { studentId },
      data: {
        bloodGroup: data.bloodGroup,
        emergencyContactName: data.emergencyContactName,
        emergencyContactPhone: data.emergencyContactPhone,
        emergencyContactRelationship: data.emergencyContactRelationship,
        medicalConditions: data.medicalConditions,
        allergies: data.allergies,
      },
      include: { user: true },
    });
  });
}

// Soft delete (set status = Dropped)
export async function remove(studentId: number) {
  const student = await prisma.student.findUnique({ where: { studentId } });
  if (!student) throw new Error('Student not found');
  await prisma.student.update({
    where: { studentId },
    data: { status: 'Dropped' },
  });
}

// Reset a student's password with a new temporary password
export async function resetPassword(studentId: number): Promise<{ tempPassword: string }> {
  const student = await prisma.student.findUnique({
    where: { studentId },
    select: { userId: true },
  });
  if (!student) throw new Error('Student not found');

  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);
  await prisma.user.update({ where: { userId: student.userId }, data: { passwordHash } });
  return { tempPassword };
}

// Get student's enrollment status for a given academic year
export async function getEnrollmentStatus(studentId: number, academicYearId: number) {
  const record = await prisma.studentGradeLevelHistory.findFirst({
    where: { studentId, academicYearId },
    include: {
      section: {
        include: {
          gradeLevel: { include: { schoolLevel: true } },
        },
      },
    },
  });
  if (!record) return null;
  return {
    historyId: record.historyId,
    gradeLevel: `${record.section.gradeLevel.levelName} — ${record.section.gradeLevel.schoolLevel?.name ?? ''}`.trim(),
    section: record.section.sectionName,
    status: record.status,
    paymentProofUrl: record.paymentProofUrl ?? null,
  };
}

// Search students by name/number/email
export async function search(q: string) {
  return prisma.student.findMany({
    where: {
      OR: [
        { studentNumber: { contains: q, mode: 'insensitive' } },
        { user: { firstName: { contains: q, mode: 'insensitive' } } },
        { user: { lastName: { contains: q, mode: 'insensitive' } } },
        { user: { email: { contains: q, mode: 'insensitive' } } },
      ],
    },
    take: 10,
    include: {
      user: { select: { firstName: true, lastName: true, email: true } },
    },
  });
}

// Get student's enrollments
export async function getEnrollments(studentId: number) {
  return prisma.enrollment.findMany({
    where: { studentId },
    include: {
      class: {
        include: {
          course: true,
          academicYear: true,
          teacher: {
            include: {
              user: { select: { firstName: true, lastName: true } },
            },
          },
          scheduleSlots: true,
        },
      },
    },
    orderBy: { enrollmentDate: 'desc' },
  });
}

/**
 * Returns assignments for all classes the student is currently enrolled in.
 * status='pending': no score recorded AND (dueDate >= today OR dueDate is null)
 * status='past':    has a score OR dueDate < today
 */
export async function getStudentAssignments(
  userId: number,
  status: 'pending' | 'past'
): Promise<StudentAssignmentItem[]> {
  const student = await prisma.student.findFirst({ where: { userId } });
  if (!student) throw new Error('Student not found');

  const enrollments = await prisma.enrollment.findMany({
    where: { studentId: student.studentId, status: 'Enrolled' },
    select: { enrollmentId: true, class: { select: { classId: true, course: { select: { courseName: true } } } } },
  });

  const enrollmentIds = enrollments.map((e) => e.enrollmentId);
  const classIds = enrollments.map((e) => e.class.classId);

  // Build a map: enrollmentId -> courseName
  const enrollmentCourseMap = new Map<number, string>(
    enrollments.map((e) => [e.enrollmentId, e.class.course.courseName])
  );

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Fetch all assignments for those classes
  const assignments = await prisma.assignment.findMany({
    where: { classId: { in: classIds } },
    select: {
      assignmentId: true,
      title: true,
      assignmentType: true,
      dueDate: true,
      classId: true,
      classSessionId: true,
    },
  });

  // Fetch grades for this student across all enrollments
  const grades = await prisma.grade.findMany({
    where: {
      enrollmentId: { in: enrollmentIds },
      score: { not: null },
    },
    select: { assignmentId: true, score: true },
  });

  const gradeMap = new Map<number, string | null>(
    grades.map((g) => [g.assignmentId, g.score])
  );

  // Map classId -> enrollmentId for course name lookup
  const classEnrollmentMap = new Map<number, number>(
    enrollments.map((e) => [e.class.classId, e.enrollmentId])
  );

  const result: StudentAssignmentItem[] = [];

  for (const a of assignments) {
    const hasScore = gradeMap.has(a.assignmentId);
    const score = gradeMap.get(a.assignmentId) ?? null;
    const dueDate = a.dueDate ? new Date(a.dueDate) : null;
    const isPastDue = dueDate !== null && dueDate < today;

    const isPending = !hasScore && (!isPastDue);
    const isPast = hasScore || isPastDue;

    const matches = status === 'pending' ? isPending : isPast;
    if (!matches) continue;

    const enrollmentId = classEnrollmentMap.get(a.classId);
    const courseName = enrollmentId ? (enrollmentCourseMap.get(enrollmentId) ?? '') : '';

    result.push({
      assignmentId: a.assignmentId,
      title: a.title,
      assignmentType: a.assignmentType ?? null,
      dueDate: a.dueDate ? a.dueDate.toISOString() : null,
      courseName,
      score,
      classId: a.classId,
      classSessionId: a.classSessionId ?? null,
    });
  }

  return result;
}

/**
 * Returns schedule slots for all classes the student is currently enrolled in,
 * plus the recess band times from the student's school level.
 */
export async function getStudentSchedule(userId: number): Promise<StudentScheduleResult> {
  const student = await prisma.student.findFirst({ where: { userId } });
  if (!student) throw new Error('Student not found');

  const enrollments = await prisma.enrollment.findMany({
    where: { studentId: student.studentId, status: 'Enrolled' },
    select: { class: { select: { classId: true } } },
  });

  const classIds = enrollments.map((e) => e.class.classId);

  const slots = await prisma.scheduleSlot.findMany({
    where: { classId: { in: classIds } },
    select: {
      scheduleSlotId: true,
      classId: true,
      dayOfWeek: true,
      startTime: true,
      endTime: true,
      roomNumber: true,
      class: {
        select: {
          classId: true,
          course: { select: { courseId: true, courseName: true } },
          teacher: {
            select: {
              teacherId: true,
              user: { select: { firstName: true, lastName: true } },
            },
          },
        },
      },
    },
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  });

  // Resolve school level from the student's current grade level history
  const history = await prisma.studentGradeLevelHistory.findFirst({
    where: { studentId: student.studentId },
    orderBy: { historyId: 'desc' },
    include: {
      section: {
        include: {
          gradeLevel: {
            include: { schoolLevel: true },
          },
        },
      },
    },
  });

  const schoolLevel = history?.section?.gradeLevel?.schoolLevel ?? null;

  return {
    slots,
    recessStartTime: schoolLevel?.recessStartTime ?? null,
    recessEndTime: schoolLevel?.recessEndTime ?? null,
    recess2StartTime: schoolLevel?.recess2StartTime ?? null,
    recess2EndTime: schoolLevel?.recess2EndTime ?? null,
  };
}

/**
 * Returns course summary cards for all active enrollments.
 */
export async function getStudentCourses(userId: number): Promise<StudentCourseItem[]> {
  const student = await prisma.student.findFirst({ where: { userId } });
  if (!student) throw new Error('Student not found');

  const enrollments = await prisma.enrollment.findMany({
    where: { studentId: student.studentId, status: 'Enrolled' },
    select: {
      finalGrade: true,
      class: {
        select: {
          classId: true,
          course: { select: { courseId: true, courseName: true } },
          teacher: {
            select: {
              user: { select: { firstName: true, lastName: true } },
            },
          },
        },
      },
    },
  });

  return enrollments.map((e) => ({
    courseId: e.class.course.courseId,
    classId: e.class.classId,
    courseName: e.class.course.courseName,
    teacherName: `${e.class.teacher.user.firstName} ${e.class.teacher.user.lastName}`,
    currentGrade: e.finalGrade ?? null,
  }));
}

// Returns all active-enrolled classes for the authenticated student.
export async function getStudentClasses(userId: number) {
  const student = await prisma.student.findUnique({
    where: { userId },
    select: { studentId: true },
  });
  if (!student) throw new Error('Student not found');

  const enrollments = await prisma.enrollment.findMany({
    where: { studentId: student.studentId, status: 'Enrolled' },
    include: {
      class: {
        include: {
          course: { select: { courseId: true, courseName: true, courseCode: true } },
          teacher: {
            include: {
              user: { select: { firstName: true, lastName: true } },
            },
          },
          section: {
            include: {
              gradeLevel: { select: { gradeLevelId: true, levelName: true } },
            },
          },
          academicYear: { select: { academicYearId: true, yearName: true } },
          scheduleSlots: {
            select: {
              scheduleSlotId: true,
              dayOfWeek: true,
              startTime: true,
              endTime: true,
              roomNumber: true,
            },
          },
        },
      },
    },
    orderBy: { enrollmentDate: 'desc' },
  });

  return enrollments.map((e) => ({
    enrollmentId: e.enrollmentId,
    classId: e.class.classId,
    className: e.class.className,
    course: e.class.course,
    teacher: e.class.teacher,
    section: e.class.section,
    academicYear: e.class.academicYear,
    scheduleSlots: e.class.scheduleSlots,
    currentEnrollment: e.class.currentEnrollment,
  }));
}

// Returns the attendance status for the authenticated student at a specific session.
export async function getStudentSessionAttendance(
  userId: number,
  sessionId: number,
): Promise<{ status: 'Present' | 'Absent' | 'Late' | 'Excused' | null }> {
  const student = await prisma.student.findUnique({
    where: { userId },
    select: { studentId: true },
  });
  if (!student) throw new Error('Student not found');

  const session = await prisma.classSession.findUnique({
    where: { classSessionId: sessionId },
    select: { scheduleSlotId: true, date: true, scheduleSlot: { select: { classId: true } } },
  });
  if (!session) return { status: null };

  const enrollment = await prisma.enrollment.findFirst({
    where: {
      studentId: student.studentId,
      classId: session.scheduleSlot.classId,
      status: 'Enrolled',
    },
    select: { enrollmentId: true },
  });
  if (!enrollment) return { status: null };

  const record = await prisma.attendance.findFirst({
    where: {
      enrollmentId: enrollment.enrollmentId,
      attendanceDate: session.date,
    },
    select: { status: true },
  });

  return { status: (record?.status as 'Present' | 'Absent' | 'Late' | 'Excused') ?? null };
}

// Report card: grades summary per enrollment
export async function getReportCard(studentId: number) {
  const enrollments = await prisma.enrollment.findMany({
    where: { studentId, status: { in: ['Enrolled', 'Completed'] } },
    include: {
      class: { include: { course: true, academicYear: true } },
      grades: {
        include: {
          assignment: {
            select: { totalPoints: true, weightPercentage: true, title: true },
          },
        },
      },
    },
  });

  return enrollments.map((e) => {
    const grades = e.grades;
    // TODO(score-migration): weight-based arithmetic deferred
    // pointsEarned has been replaced by score (String). Final grade calculation
    // will be reimplemented once the scoring strategy is defined.
    const finalPct: number | null = null;
    const letterGrade: string | null = null;

    return {
      enrollmentId: e.enrollmentId,
      class: e.class,
      status: e.status,
      finalPercentage: finalPct,
      letterGrade,
      gradeCount: grades.length,
    };
  });
}
