import { randomBytes } from 'crypto';
import { Prisma, EmploymentType, TeacherStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { hashPassword } from '../utils/hash';
import { generateTempPassword } from '../utils/tempPassword';

export interface CreateTeacherInput {
  // User fields
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  // Teacher fields
  hireDate: string; // ISO date
  schoolLevelId?: number;
  departmentId?: number;
  specialization?: string;
  qualification?: string;
  yearsOfExperience?: number;
  salary?: number;
  employmentType?: EmploymentType;
}

export interface TeacherFilters {
  search?: string;
  schoolLevelId?: number;
  departmentId?: number;
  employmentType?: EmploymentType;
  status?: TeacherStatus;
  page?: number;
  limit?: number;
}

// Generates a username as firstname.lastname (lowercased, ascii-normalised).
// If that username is taken, appends an incrementing suffix: firstname.lastname2,
// firstname.lastname3, etc. Runs inside the caller's transaction to prevent races.
async function generateUsername(
  tx: Prisma.TransactionClient,
  firstName: string,
  lastName: string,
): Promise<string> {
  const base = `${firstName}.${lastName}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip diacritics
    .replace(/[^a-z0-9.]/g, '');    // keep only alphanumeric + dot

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

// Generates the next employee number for the current year in format TCH-YYYY-NNNN.
// Padding is 4 digits (not 3) so that lexicographic DESC ordering on the varchar column
// correctly identifies the highest sequence even past sequence 999
// (e.g. 'TCH-2026-1000' sorts after 'TCH-2026-0999'). All records use consistent padding.
async function generateEmployeeNumber(
  tx: Prisma.TransactionClient,
): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `TCH-${year}-`;

  const last = await tx.teacher.findFirst({
    where: { employeeNumber: { startsWith: prefix } },
    orderBy: { employeeNumber: 'desc' },
  });

  let seq = 1;
  if (last) {
    const lastSeq = parseInt(last.employeeNumber.slice(prefix.length), 10);
    if (!isNaN(lastSeq)) seq = lastSeq + 1;
  }

  return `${prefix}${String(seq).padStart(4, '0')}`;
}

// List all teachers with user info
export async function findAll(filters: TeacherFilters = {}) {
  const { search, schoolLevelId, departmentId, page = 1, limit = 20 } = filters;
  const skip = (page - 1) * limit;

  const where: Prisma.TeacherWhereInput = {};
  if (schoolLevelId) where.schoolLevelId = schoolLevelId;
  if (departmentId) where.departmentId = departmentId;
  if (filters.employmentType) where.employmentType = filters.employmentType as EmploymentType;
  if (filters.status) where.status = filters.status as TeacherStatus;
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
    prisma.teacher.findMany({
      where,
      skip,
      take: limit,
      orderBy: { user: { lastName: 'asc' } },
      include: {
        user: {
          select: {
            userId: true,
            email: true,
            firstName: true,
            lastName: true,
            phoneNumber: true,
            profilePictureUrl: true,
            status: true,
          },
        },
        schoolLevel: true,
        department: true,
      },
    }),
    prisma.teacher.count({ where }),
  ]);

  return { data, total, page, limit, hasMore: skip + data.length < total };
}

// Full teacher profile
export async function findById(teacherId: number) {
  const teacher = await prisma.teacher.findUnique({
    where: { teacherId },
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
      schoolLevel: true,
      department: true,
      classes: {
        include: { course: true, academicYear: true },
        orderBy: { classId: 'desc' },
        take: 10,
      },
      tutoredSections: {
        include: {
          gradeLevel: {
            select: { gradeLevelId: true, levelName: true },
          },
          academicYear: {
            select: { academicYearId: true, yearName: true },
          },
        },
      },
    },
  });
  if (!teacher) throw new Error('Teacher not found');
  return teacher;
}

// Create user + teacher atomically
export async function create(input: CreateTeacherInput) {
  const existingEmail = await prisma.user.findFirst({ where: { email: input.email } });
  if (existingEmail) throw new Error('Email already exists');

  const teacherRole = await prisma.role.findUnique({ where: { roleName: 'Teacher' } });
  if (!teacherRole) throw new Error('Teacher role not found');

  // Generate a secure temporary password — returned to the caller so the admin can share it
  const tempPassword = randomBytes(6).toString('base64url'); // 8 URL-safe chars
  const passwordHash = await hashPassword(tempPassword);

  const teacher = await prisma.$transaction(async (tx) => {
    const [employeeNumber, username] = await Promise.all([
      generateEmployeeNumber(tx),
      generateUsername(tx, input.firstName, input.lastName),
    ]);

    const user = await tx.user.create({
      data: {
        username,
        email: input.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        phoneNumber: input.phoneNumber,
        roles: { create: [{ roleId: teacherRole.roleId }] },
      },
    });

    return tx.teacher.create({
      data: {
        userId: user.userId,
        employeeNumber,
        hireDate: new Date(input.hireDate),
        schoolLevelId: input.schoolLevelId ?? null,
        departmentId: input.departmentId ?? null,
        specialization: input.specialization,
        qualification: input.qualification,
        yearsOfExperience: input.yearsOfExperience,
        salary: input.salary,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        employmentType: input.employmentType as any,
      },
      include: { user: true },
    });
  }, { isolationLevel: 'Serializable' });

  return { teacher, tempPassword };
}

// Update teacher + user fields
export async function update(teacherId: number, data: Partial<CreateTeacherInput>) {
  const teacher = await prisma.teacher.findUnique({ where: { teacherId } });
  if (!teacher) throw new Error('Teacher not found');

  return await prisma.$transaction(async (tx) => {
    if ('firstName' in data || 'lastName' in data || 'phoneNumber' in data) {
      await tx.user.update({
        where: { userId: teacher.userId },
        data: {
          firstName: data.firstName,
          lastName: data.lastName,
          phoneNumber: data.phoneNumber,
        },
      });
    }

    return tx.teacher.update({
      where: { teacherId },
      data: {
        schoolLevelId: data.schoolLevelId ?? null,
        departmentId: data.departmentId ?? null,
        specialization: data.specialization,
        qualification: data.qualification,
        yearsOfExperience: data.yearsOfExperience,
        salary: data.salary,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        employmentType: data.employmentType as any,
      },
      include: { user: true },
    });
  });
}

// Soft delete — set status = Resigned
export async function remove(teacherId: number) {
  const teacher = await prisma.teacher.findUnique({ where: { teacherId } });
  if (!teacher) throw new Error('Teacher not found');
  await prisma.teacher.update({
    where: { teacherId },
    data: { status: 'Resigned' },
  });
}

// Reset a teacher's password with a new temporary password
export async function resetPassword(teacherId: number): Promise<{ tempPassword: string }> {
  const teacher = await prisma.teacher.findUnique({
    where: { teacherId },
    select: { userId: true },
  });
  if (!teacher) throw new Error('Teacher not found');

  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);
  await prisma.user.update({ where: { userId: teacher.userId }, data: { passwordHash } });
  return { tempPassword };
}

// Get all classes taught by teacher
export async function getClasses(teacherId: number) {
  return prisma.class.findMany({
    where: { teacherId },
    include: {
      course: true,
      academicYear: true,
      section: {
        select: {
          sectionName: true,
          gradeLevel: { select: { levelName: true } },
        },
      },
    },
    orderBy: { classId: 'desc' },
  });
}

// Get teacher's schedule for the current academic year — one record per slot
export async function getSchedule(teacherId: number) {
  return prisma.scheduleSlot.findMany({
    where: {
      class: {
        teacherId,
        academicYear: { isCurrent: true },
      },
    },
    include: {
      class: {
        select: {
          classId: true,
          className: true,
          course: { select: { courseId: true, courseName: true, courseCode: true } },
          teacher: { select: { teacherId: true, user: { select: { firstName: true, lastName: true } } } },
          section: {
            select: {
              sectionName: true,
              gradeLevel: { select: { levelName: true } },
            },
          },
        },
      },
    },
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  });
}
