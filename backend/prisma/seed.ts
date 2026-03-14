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

  // Seed school levels
  const schoolLevelsData = [
    { type: 'Initial' as const, name: 'Initial Education', description: 'Kinder - ages 3 to 5' },
    { type: 'Primary' as const, name: 'Primary Education', description: 'Grades 1 to 6' },
    { type: 'Secondary' as const, name: 'Secondary Education', description: 'Grades 1 to 5' },
  ];

  const schoolLevelMap: Record<string, number> = {};
  for (const sl of schoolLevelsData) {
    const record = await prisma.schoolLevel.upsert({
      where: { type: sl.type },
      update: { name: sl.name, description: sl.description },
      create: sl,
    });
    schoolLevelMap[sl.type] = record.schoolLevelId;
  }
  console.log('School levels seeded');

  // Seed grade levels
  const gradeLevelsData = [
    // Initial: 3 levels (3 years, 4 years, 5 years)
    { schoolLevelType: 'Initial', levelNumber: 1, levelName: '3 Years' },
    { schoolLevelType: 'Initial', levelNumber: 2, levelName: '4 Years' },
    { schoolLevelType: 'Initial', levelNumber: 3, levelName: '5 Years' },
    // Primary: 6 levels
    { schoolLevelType: 'Primary', levelNumber: 1, levelName: '1st Grade' },
    { schoolLevelType: 'Primary', levelNumber: 2, levelName: '2nd Grade' },
    { schoolLevelType: 'Primary', levelNumber: 3, levelName: '3rd Grade' },
    { schoolLevelType: 'Primary', levelNumber: 4, levelName: '4th Grade' },
    { schoolLevelType: 'Primary', levelNumber: 5, levelName: '5th Grade' },
    { schoolLevelType: 'Primary', levelNumber: 6, levelName: '6th Grade' },
    // Secondary: 5 levels
    { schoolLevelType: 'Secondary', levelNumber: 1, levelName: '1st Year' },
    { schoolLevelType: 'Secondary', levelNumber: 2, levelName: '2nd Year' },
    { schoolLevelType: 'Secondary', levelNumber: 3, levelName: '3rd Year' },
    { schoolLevelType: 'Secondary', levelNumber: 4, levelName: '4th Year' },
    { schoolLevelType: 'Secondary', levelNumber: 5, levelName: '5th Year' },
  ];

  for (const gl of gradeLevelsData) {
    const schoolLevelId = schoolLevelMap[gl.schoolLevelType];
    if (!schoolLevelId) continue;
    await prisma.gradeLevel.upsert({
      where: {
        schoolLevelId_levelNumber: {
          schoolLevelId,
          levelNumber: gl.levelNumber,
        },
      },
      update: { levelName: gl.levelName },
      create: {
        schoolLevelId,
        levelNumber: gl.levelNumber,
        levelName: gl.levelName,
      },
    });
  }
  console.log('Grade levels seeded');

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
  const department = await prisma.department.upsert({
    where: { departmentName_schoolLevelId: { departmentName: 'Mathematics', schoolLevelId: schoolLevelMap['Secondary'] } },
    update: {},
    create: {
      departmentName: 'Mathematics',
      description: 'Mathematics Department',
      schoolLevelId: schoolLevelMap['Secondary'],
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
      isMandatory: true,
      status: 'Active',
      schoolLevelId: schoolLevelMap['Secondary'],
      departmentId: department.departmentId,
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
