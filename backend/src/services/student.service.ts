import { prisma } from '../lib/prisma';
import { hashPassword } from '../utils/hash';

export interface CreateStudentInput {
  // User fields
  username: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  dateOfBirth?: string; // ISO date string
  gender?: 'Male' | 'Female' | 'Other';
  // Student fields
  studentNumber: string;
  enrollmentDate: string; // ISO date string
  currentGradeLevel?: string;
  section?: string;
  bloodGroup?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelationship?: string;
  medicalConditions?: string;
  allergies?: string;
}

export interface StudentFilters {
  search?: string;
  status?: 'Active' | 'Graduated' | 'Transferred' | 'Dropped';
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
  if (gradeLevel) where.currentGradeLevel = gradeLevel;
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
        include: { class: { include: { course: true, term: true } } },
        take: 5,
      },
    },
  });
  if (!student) throw new Error('Student not found');
  return student;
}

// Create student (creates user account + student record atomically)
export async function create(input: CreateStudentInput) {
  // Check for existing student number
  const existing = await prisma.student.findUnique({
    where: { studentNumber: input.studentNumber },
  });
  if (existing) throw new Error(`Student number ${input.studentNumber} already exists`);

  // Check for existing username/email
  const existingUser = await prisma.user.findFirst({
    where: { OR: [{ username: input.username }, { email: input.email }] },
  });
  if (existingUser) throw new Error('Username or email already exists');

  const studentRole = await prisma.role.findUnique({ where: { roleName: 'Student' } });
  if (!studentRole) throw new Error('Student role not found');

  const passwordHash = await hashPassword(input.password);

  return await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        username: input.username,
        email: input.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        phoneNumber: input.phoneNumber,
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        gender: input.gender as any,
        roles: { create: [{ roleId: studentRole.roleId }] },
      },
    });

    const student = await tx.student.create({
      data: {
        userId: user.userId,
        studentNumber: input.studentNumber,
        enrollmentDate: new Date(input.enrollmentDate),
        currentGradeLevel: input.currentGradeLevel,
        section: input.section,
        bloodGroup: input.bloodGroup,
        emergencyContactName: input.emergencyContactName,
        emergencyContactPhone: input.emergencyContactPhone,
        emergencyContactRelationship: input.emergencyContactRelationship,
        medicalConditions: input.medicalConditions,
        allergies: input.allergies,
      },
      include: { user: true },
    });

    return student;
  });
}

// Update student info
export async function update(studentId: number, data: Partial<CreateStudentInput>) {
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
        currentGradeLevel: data.currentGradeLevel,
        section: data.section,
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
          term: true,
          teacher: {
            include: {
              user: { select: { firstName: true, lastName: true } },
            },
          },
        },
      },
    },
    orderBy: { enrollmentDate: 'desc' },
  });
}

// Report card: grades summary per enrollment
export async function getReportCard(studentId: number) {
  const enrollments = await prisma.enrollment.findMany({
    where: { studentId, status: { in: ['Enrolled', 'Completed'] } },
    include: {
      class: { include: { course: true, term: true } },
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
    let totalWeighted = 0;
    let totalWeight = 0;
    for (const g of grades) {
      if (g.pointsEarned !== null) {
        const w = Number(g.assignment.weightPercentage ?? 0);
        const pct = (Number(g.pointsEarned) / Number(g.assignment.totalPoints)) * 100;
        totalWeighted += pct * w;
        totalWeight += w;
      }
    }
    const finalPct =
      totalWeight > 0 ? Math.round((totalWeighted / totalWeight) * 100) / 100 : null;
    const letterGrade =
      finalPct === null
        ? null
        : finalPct >= 90
          ? 'A'
          : finalPct >= 80
            ? 'B'
            : finalPct >= 70
              ? 'C'
              : finalPct >= 60
                ? 'D'
                : 'F';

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
