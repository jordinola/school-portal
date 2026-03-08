import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as dotenv from 'dotenv';
import path from 'path';

// Load .env for local development
dotenv.config({ path: path.join(__dirname, '..', '.env') });

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is not set');
  }
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

const prisma = createClient();

async function main() {
  // Seed roles
  const roles = ['Administrator', 'Teacher', 'Student', 'Parent', 'Staff'];
  const roleDescriptions: Record<string, string> = {
    Administrator: 'Full system access and management',
    Teacher: 'Can manage classes, assignments, and grades',
    Student: 'Can view classes, submit assignments, and view grades',
    Parent: 'Can view child information and academic progress',
    Staff: 'Administrative and support staff',
  };
  for (const roleName of roles) {
    await prisma.role.upsert({
      where: { roleName },
      update: {},
      create: { roleName, description: roleDescriptions[roleName] },
    });
  }
  console.log('Roles seeded');

  // Seed academic year
  const academicYear = await prisma.academicYear.upsert({
    where: { yearName: '2024-2025' },
    update: {},
    create: {
      yearName: '2024-2025',
      startDate: new Date('2024-09-01'),
      endDate: new Date('2025-06-30'),
      isCurrent: true,
      status: 'Active',
    },
  });
  console.log('Academic year seeded');

  // Seed terms
  await prisma.term.upsert({
    where: { termId: 1 },
    update: {},
    create: {
      academicYearId: academicYear.academicYearId,
      termName: 'Fall 2024',
      startDate: new Date('2024-09-01'),
      endDate: new Date('2024-12-20'),
      isCurrent: true,
    },
  });
  await prisma.term.upsert({
    where: { termId: 2 },
    update: {},
    create: {
      academicYearId: academicYear.academicYearId,
      termName: 'Spring 2025',
      startDate: new Date('2025-01-15'),
      endDate: new Date('2025-06-30'),
      isCurrent: false,
    },
  });
  console.log('Terms seeded');

  // Seed department
  await prisma.department.upsert({
    where: { departmentName: 'Mathematics' },
    update: {},
    create: {
      departmentName: 'Mathematics',
      description: 'Mathematics Department',
    },
  });
  console.log('Department seeded');

  // Seed course
  await prisma.course.upsert({
    where: { courseCode: 'MATH101' },
    update: {},
    create: {
      courseCode: 'MATH101',
      courseName: 'Algebra I',
      description: 'Introduction to Algebra',
      credits: 3,
      gradeLevel: '9',
      department: 'Mathematics',
      isMandatory: true,
      status: 'Active',
    },
  });
  console.log('Course seeded');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
