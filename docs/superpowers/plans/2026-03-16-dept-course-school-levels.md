# Dept & Course Multi-School-Level Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the single `schoolLevelId` FK on `Department` and `Course` with many-to-many junction tables, update all backend services/tests, and update all frontend components.

**Architecture:** One Prisma migration adds `DepartmentSchoolLevel` and `CourseSchoolLevel` junction tables while seeding from existing FK columns before dropping them. Backend services use `schoolLevelIds: number[]` arrays and manage junction rows via `deleteMany` + `createMany`. Frontend forms switch from single `<select>` to checkbox groups; the department filter switches from a tab strip to toggle pills; the course form derives available school levels from the selected department.

**Tech Stack:** Express 5 + Prisma 7 + TypeScript strict (backend); Next.js 16 App Router + react-hook-form + yup + Tailwind CSS v4 (frontend).

---

## Important notes before starting

- **Backend:** `req.params['id']` (bracket notation), controllers return `Promise<void>`, `const router: IRouter = Router()`
- **Prisma mock:** New Prisma models used in services must be added to `backend/src/__tests__/setup.ts` before tests run
- **Yup + react-hook-form:** Always cast: `yupResolver(schema) as unknown as Resolver<FormType>`
- **Prisma migrate:** Run from `backend/` dir: `cd backend && pnpm prisma migrate dev --name <name>`
- **Migration order:** CREATE junction tables → seed from old FKs → DROP old FK columns (seeding must happen before drop)
- **Dedup check before migration:** Run `SELECT department_name, COUNT(*) FROM departments GROUP BY department_name HAVING COUNT(*) > 1;` to check for duplicate names. If any exist, handle manually before migrating.

---

## Chunk 1: Database

### Task 1: Update Prisma schema

**Files:**
- Modify: `backend/prisma/schema.prisma`

- [ ] **Step 1: Check for duplicate department names (pre-migration diagnostic)**

Run against your dev database:
```sql
SELECT department_name, COUNT(*) FROM departments GROUP BY department_name HAVING COUNT(*) > 1;
```
Expected: 0 rows.

**If duplicates are found:** For each duplicate pair, pick one `department_id` to keep and run:
```sql
-- Merge junction data: point all school_level_id rows to the keeper
INSERT INTO department_school_levels (department_id, school_level_id)
SELECT <keeper_id>, school_level_id FROM departments WHERE department_name = '<dup_name>' AND department_id != <keeper_id>
ON CONFLICT DO NOTHING;

-- Reassign courses
UPDATE courses SET department_id = <keeper_id> WHERE department_id = <dup_id>;

-- Delete duplicate
DELETE FROM departments WHERE department_id = <dup_id>;
```
Only then continue to Step 2.

- [ ] **Step 2: Add `DepartmentSchoolLevel` model**

Add after the `Department` model block (before `Course`):

```prisma
model DepartmentSchoolLevel {
  id            Int @id @default(autoincrement())
  departmentId  Int @map("department_id")
  schoolLevelId Int @map("school_level_id")

  department  Department  @relation(fields: [departmentId], references: [departmentId], onDelete: Cascade)
  schoolLevel SchoolLevel @relation(fields: [schoolLevelId], references: [schoolLevelId], onDelete: Cascade)

  @@unique([departmentId, schoolLevelId])
  @@map("department_school_levels")
}
```

- [ ] **Step 3: Add `CourseSchoolLevel` model**

Add after the `Course` model block:

```prisma
model CourseSchoolLevel {
  id            Int @id @default(autoincrement())
  courseId      Int @map("course_id")
  schoolLevelId Int @map("school_level_id")

  course      Course      @relation(fields: [courseId], references: [courseId], onDelete: Cascade)
  schoolLevel SchoolLevel @relation(fields: [schoolLevelId], references: [schoolLevelId], onDelete: Cascade)

  @@unique([courseId, schoolLevelId])
  @@map("course_school_levels")
}
```

- [ ] **Step 4: Update `Department` model**

Replace the current `Department` model with:

```prisma
model Department {
  departmentId   Int      @id @default(autoincrement()) @map("department_id")
  departmentName String   @map("department_name") @db.VarChar(100)
  departmentHead Int?     @map("department_head")
  description    String?  @map("description") @db.Text
  budget         Decimal? @map("budget") @db.Decimal(12, 2)

  head         Teacher?               @relation("DepartmentHead", fields: [departmentHead], references: [teacherId], onDelete: SetNull)
  schoolLevels DepartmentSchoolLevel[]
  teachers     Teacher[]              @relation("TeacherDepartment")
  courses      Course[]               @relation("CourseDepartment")

  @@unique([departmentName])
  @@map("departments")
}
```

Key changes: remove `schoolLevelId` field and `schoolLevel` relation; remove `@@unique([departmentName, schoolLevelId])`; add `schoolLevels DepartmentSchoolLevel[]`; add `@@unique([departmentName])`.

- [ ] **Step 5: Update `Course` model**

Replace the current `Course` model with:

```prisma
model Course {
  courseId    Int          @id @default(autoincrement()) @map("course_id")
  courseCode  String       @unique @map("course_code") @db.VarChar(20)
  courseName  String       @map("course_name") @db.VarChar(100)
  description String?      @map("description") @db.Text
  credits     Int?         @map("credits")
  isMandatory Boolean      @default(false) @map("is_mandatory")
  status      CourseStatus @default(Active) @map("status")
  createdAt   DateTime     @default(now()) @map("created_at")
  updatedAt   DateTime     @updatedAt @map("updated_at")
  departmentId Int?        @map("department_id")

  classes      Class[]
  schoolLevels CourseSchoolLevel[]
  department   Department?         @relation("CourseDepartment", fields: [departmentId], references: [departmentId], onDelete: SetNull)
  gradeLevels  CourseGradeLevel[]

  @@map("courses")
}
```

Key changes: remove `schoolLevelId` field and `schoolLevel` relation; add `schoolLevels CourseSchoolLevel[]`.

- [ ] **Step 6: Update `SchoolLevel` model**

Replace the current `SchoolLevel` model with:

```prisma
model SchoolLevel {
  schoolLevelId Int             @id @default(autoincrement()) @map("school_level_id")
  type          SchoolLevelType @unique @map("type")
  name          String          @map("name") @db.VarChar(100)
  description   String?         @map("description") @db.Text

  departmentLevels DepartmentSchoolLevel[]
  courseLevels     CourseSchoolLevel[]
  gradeLevels      GradeLevel[]
  teachers         Teacher[]

  @@map("school_levels")
}
```

Key changes: remove `departments Department[]` and `courses Course[]`; add `departmentLevels DepartmentSchoolLevel[]` and `courseLevels CourseSchoolLevel[]`.

- [ ] **Step 7: Verify schema compiles**

```bash
cd backend && pnpm prisma validate
```

Expected: No errors. Fix any relation mismatches if they appear.

- [ ] **Step 8: Commit schema-only change**

```bash
git add backend/prisma/schema.prisma
git commit -m "feat(db): add DepartmentSchoolLevel and CourseSchoolLevel many-to-many models"
```

---

### Task 2: Create and apply migration

**Files:**
- Create: `backend/prisma/migrations/<timestamp>_multi_school_levels/migration.sql`

- [ ] **Step 1: Generate migration without applying**

```bash
cd backend && pnpm prisma migrate dev --create-only --name multi_school_levels
```

Expected: Creates `backend/prisma/migrations/<timestamp>_multi_school_levels/migration.sql`. Do NOT apply yet.

- [ ] **Step 2: Edit the migration file to insert seeding SQL**

Open the generated `migration.sql`. After the two `CREATE TABLE` blocks and before the `ALTER TABLE ... DROP COLUMN` blocks, insert the seeding INSERT statements.

The final migration file should read (order matters — CREATE TABLE → seed data → DROP old columns → new unique constraint):

```sql
-- CreateTable
CREATE TABLE "department_school_levels" (
    "id" SERIAL NOT NULL,
    "department_id" INTEGER NOT NULL,
    "school_level_id" INTEGER NOT NULL,

    CONSTRAINT "department_school_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_school_levels" (
    "id" SERIAL NOT NULL,
    "course_id" INTEGER NOT NULL,
    "school_level_id" INTEGER NOT NULL,

    CONSTRAINT "course_school_levels_pkey" PRIMARY KEY ("id")
);

-- Seed: migrate existing department school level FK data
INSERT INTO "department_school_levels" ("department_id", "school_level_id")
SELECT "department_id", "school_level_id"
FROM "departments"
WHERE "school_level_id" IS NOT NULL;

-- Seed: migrate existing course school level FK data
INSERT INTO "course_school_levels" ("course_id", "school_level_id")
SELECT "course_id", "school_level_id"
FROM "courses"
WHERE "school_level_id" IS NOT NULL;

-- DropForeignKey
ALTER TABLE "departments" DROP CONSTRAINT "departments_school_level_id_fkey";

-- DropForeignKey
ALTER TABLE "courses" DROP CONSTRAINT "courses_school_level_id_fkey";

-- DropIndex (old compound unique on departments)
DROP INDEX "departments_department_name_school_level_id_key";

-- AlterTable: drop old FK column from departments
ALTER TABLE "departments" DROP COLUMN "school_level_id";

-- AlterTable: drop old FK column from courses
ALTER TABLE "courses" DROP COLUMN "school_level_id";

-- CreateIndex: new global unique on department name
CREATE UNIQUE INDEX "departments_department_name_key" ON "departments"("department_name");

-- CreateIndex
CREATE UNIQUE INDEX "department_school_levels_department_id_school_level_id_key" ON "department_school_levels"("department_id", "school_level_id");

-- CreateIndex
CREATE UNIQUE INDEX "course_school_levels_course_id_school_level_id_key" ON "course_school_levels"("course_id", "school_level_id");

-- AddForeignKey
ALTER TABLE "department_school_levels" ADD CONSTRAINT "department_school_levels_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("department_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "department_school_levels" ADD CONSTRAINT "department_school_levels_school_level_id_fkey" FOREIGN KEY ("school_level_id") REFERENCES "school_levels"("school_level_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_school_levels" ADD CONSTRAINT "course_school_levels_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("course_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_school_levels" ADD CONSTRAINT "course_school_levels_school_level_id_fkey" FOREIGN KEY ("school_level_id") REFERENCES "school_levels"("school_level_id") ON DELETE CASCADE ON UPDATE CASCADE;
```

> **Note:** The Prisma-generated file may have slightly different constraint names. Adjust to match the generated file's DROP CONSTRAINT and DROP INDEX names exactly — they must match what actually exists in your DB. The seeding INSERT statements are the only additions; everything else comes from Prisma.

- [ ] **Step 3: Apply the migration**

```bash
cd backend && pnpm prisma migrate dev
```

Expected: Migration applied successfully. No errors.

- [ ] **Step 4: Regenerate Prisma client**

```bash
cd backend && pnpm prisma generate
```

Expected: Client generated without errors.

- [ ] **Step 5: Commit migration**

```bash
git add backend/prisma/migrations/
git commit -m "feat(db): migrate dept/course school levels to many-to-many junction tables"
```

---

## Chunk 2: Backend Services & Tests

### Task 3: Update `setup.ts` with new Prisma mock models

**Files:**
- Modify: `backend/src/__tests__/setup.ts`

- [ ] **Step 1: Add `departmentSchoolLevel` and `courseSchoolLevel` mocks**

Inside the `prisma` mock object in `setup.ts`, add after the `department` mock block:

```ts
departmentSchoolLevel: {
  findMany: jest.fn(),
  findFirst: jest.fn(),
  create: jest.fn(),
  createMany: jest.fn(),
  deleteMany: jest.fn(),
},
courseSchoolLevel: {
  findMany: jest.fn(),
  findFirst: jest.fn(),
  create: jest.fn(),
  createMany: jest.fn(),
  deleteMany: jest.fn(),
},
```

Also add `gradeLevel.findUnique` if not already present — check the `gradeLevel` mock block currently has `findUnique: jest.fn()` (it does). No change needed there.

- [ ] **Step 2: Run all existing tests to verify nothing is broken**

```bash
cd backend && pnpm test
```

Expected: All tests pass. (No service code changed yet — mocks are additions only.)

- [ ] **Step 3: Commit**

```bash
git add backend/src/__tests__/setup.ts
git commit -m "test(setup): add departmentSchoolLevel and courseSchoolLevel Prisma mocks"
```

---

### Task 4: Update `department.service.ts`

**Files:**
- Modify: `backend/src/services/department.service.ts`

- [ ] **Step 1: Write failing tests for new department service behavior**

The existing `department.test.ts` tests reference `schoolLevel: null` in mock data (singular). These need updating. Also add a new test for create with `schoolLevelIds`.

Open `backend/src/__tests__/department.test.ts` and replace the file content with:

```ts
import { prisma } from '../lib/prisma';
import * as departmentService from '../services/department.service';

describe('Department Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findAll', () => {
    it('should return departments with courseCount and schoolLevels array', async () => {
      const mock = [{
        departmentId: 1,
        departmentName: 'Mathematics',
        _count: { courses: 4 },
        head: null,
        schoolLevels: [],
      }];
      (prisma.department.findMany as jest.Mock).mockResolvedValue(mock);

      const result = await departmentService.findAll();

      expect(result).toEqual(mock);
      expect(prisma.department.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            _count: { select: { courses: true } },
            schoolLevels: expect.objectContaining({}),
          }),
        })
      );
    });
  });

  describe('findById', () => {
    it('should return department with courses array and schoolLevels', async () => {
      const mock = {
        departmentId: 1,
        departmentName: 'Mathematics',
        courses: [{ courseId: 1, courseName: 'Math 1', courseCode: 'MTH-001', status: 'Active' }],
        head: null,
        schoolLevels: [{ schoolLevel: { schoolLevelId: 1, name: 'Primary', type: 'Primary' } }],
      };
      (prisma.department.findUnique as jest.Mock).mockResolvedValue(mock);

      const result = await departmentService.findById(1);

      expect(result).toEqual(mock);
      expect(prisma.department.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { departmentId: 1 },
          include: expect.objectContaining({ courses: expect.objectContaining({}) }),
        })
      );
    });

    it('should return null when not found', async () => {
      (prisma.department.findUnique as jest.Mock).mockResolvedValue(null);
      const result = await departmentService.findById(99);
      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create a department without school levels', async () => {
      const mock = { departmentId: 1, departmentName: 'Science', description: null, departmentHead: null, schoolLevels: [] };
      (prisma.department.create as jest.Mock).mockResolvedValue(mock);

      const result = await departmentService.create({ departmentName: 'Science' });

      expect(result.departmentName).toBe('Science');
      expect(prisma.department.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.not.objectContaining({ schoolLevelId: expect.anything() }),
        })
      );
    });

    it('should create a department with schoolLevelIds', async () => {
      const mock = {
        departmentId: 1,
        departmentName: 'Mathematics',
        schoolLevels: [{ schoolLevel: { schoolLevelId: 1, name: 'Primary', type: 'Primary' } }],
      };
      (prisma.department.create as jest.Mock).mockResolvedValue(mock);

      await departmentService.create({ departmentName: 'Mathematics', schoolLevelIds: [1] });

      expect(prisma.department.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            schoolLevels: { create: [{ schoolLevelId: 1 }] },
          }),
        })
      );
    });
  });

  describe('remove', () => {
    it('should throw 409 when department has courses', async () => {
      (prisma.course.count as jest.Mock).mockResolvedValue(3);

      await expect(departmentService.remove(1)).rejects.toMatchObject({
        status: 409,
        message: expect.stringContaining('courses'),
      });
    });

    it('should delete when no courses exist', async () => {
      (prisma.course.count as jest.Mock).mockResolvedValue(0);
      (prisma.department.delete as jest.Mock).mockResolvedValue({ departmentId: 1 });

      await departmentService.remove(1);

      expect(prisma.department.delete).toHaveBeenCalledWith({ where: { departmentId: 1 } });
    });
  });
});
```

- [ ] **Step 2: Run tests — expect failures**

```bash
cd backend && pnpm test department.test.ts
```

Expected: FAIL — `schoolLevels` include not found, `schoolLevelId` still present in create call, etc.

- [ ] **Step 3: Rewrite `department.service.ts`**

Replace the entire file:

```ts
import { prisma } from '../lib/prisma';

export interface CreateDepartmentInput {
  departmentName: string;
  departmentHead?: number;
  description?: string;
  budget?: number;
  schoolLevelIds?: number[];
}

export interface UpdateDepartmentInput {
  departmentName?: string;
  departmentHead?: number;
  description?: string;
  budget?: number;
  schoolLevelIds?: number[];
}

const departmentInclude = {
  head: {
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
  schoolLevels: { include: { schoolLevel: true } },
} as const;

export async function findAll() {
  return prisma.department.findMany({
    include: {
      ...departmentInclude,
      _count: { select: { courses: true } },
    },
  });
}

export async function findById(id: number) {
  return prisma.department.findUnique({
    where: { departmentId: id },
    include: {
      ...departmentInclude,
      courses: {
        select: {
          courseId: true,
          courseCode: true,
          courseName: true,
          status: true,
          credits: true,
          isMandatory: true,
        },
        orderBy: { courseName: 'asc' },
      },
    },
  });
}

export async function create(data: CreateDepartmentInput) {
  return prisma.department.create({
    data: {
      departmentName: data.departmentName,
      departmentHead: data.departmentHead,
      description: data.description,
      budget: data.budget,
      schoolLevels: data.schoolLevelIds?.length
        ? { create: data.schoolLevelIds.map((schoolLevelId) => ({ schoolLevelId })) }
        : undefined,
    },
    include: departmentInclude,
  });
}

export async function update(id: number, data: UpdateDepartmentInput) {
  return prisma.$transaction(async (tx) => {
    if (data.schoolLevelIds !== undefined) {
      await tx.departmentSchoolLevel.deleteMany({ where: { departmentId: id } });
      if (data.schoolLevelIds.length > 0) {
        await tx.departmentSchoolLevel.createMany({
          data: data.schoolLevelIds.map((schoolLevelId) => ({ departmentId: id, schoolLevelId })),
        });
      }
    }
    return tx.department.update({
      where: { departmentId: id },
      data: {
        departmentName: data.departmentName,
        departmentHead: data.departmentHead,
        description: data.description,
        budget: data.budget,
      },
      include: departmentInclude,
    });
  });
}

export async function remove(id: number) {
  const courseCount = await prisma.course.count({
    where: { departmentId: id },
  });
  if (courseCount > 0) {
    const err = new Error('Cannot delete — courses exist for this department') as Error & { status: number };
    err.status = 409;
    throw err;
  }
  return prisma.department.delete({ where: { departmentId: id } });
}
```

- [ ] **Step 4: Run tests — expect pass**

```bash
cd backend && pnpm test department.test.ts
```

Expected: All tests pass. Fix any remaining issues.

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/department.service.ts backend/src/__tests__/department.test.ts
git commit -m "feat(backend): update department service to use schoolLevelIds array (many-to-many)"
```

---

### Task 5: Update `course.service.ts`

**Files:**
- Create: `backend/src/__tests__/course.test.ts`
- Modify: `backend/src/services/course.service.ts`

- [ ] **Step 1: Write failing tests for course service**

Create `backend/src/__tests__/course.test.ts`:

```ts
import { prisma } from '../lib/prisma';
import * as courseService from '../services/course.service';

describe('Course Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findAll', () => {
    it('should filter by schoolLevelId via junction table', async () => {
      (prisma.course.findMany as jest.Mock).mockResolvedValue([]);

      await courseService.findAll({ schoolLevelId: 1 });

      expect(prisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            schoolLevels: { some: { schoolLevelId: 1 } },
          }),
        })
      );
    });

    it('should not include flat schoolLevelId filter in where clause', async () => {
      (prisma.course.findMany as jest.Mock).mockResolvedValue([]);

      await courseService.findAll({ schoolLevelId: 1 });

      expect(prisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.not.objectContaining({ schoolLevelId: expect.anything() }),
        })
      );
    });
  });

  describe('create', () => {
    it('should create a course without school levels', async () => {
      const mock = { courseId: 1, courseCode: 'MTH-001', courseName: 'Math 1', schoolLevels: [] };
      (prisma.course.create as jest.Mock).mockResolvedValue(mock);

      await courseService.create({ courseCode: 'MTH-001', courseName: 'Math 1' });

      expect(prisma.course.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.not.objectContaining({ schoolLevelId: expect.anything() }),
        })
      );
    });

    it('should create course with schoolLevelIds', async () => {
      const mock = { courseId: 1, courseCode: 'MTH-001', courseName: 'Math 1', schoolLevels: [] };
      (prisma.department.findUnique as jest.Mock).mockResolvedValue({
        departmentId: 1,
        schoolLevels: [{ schoolLevelId: 1 }, { schoolLevelId: 2 }],
      });
      (prisma.course.create as jest.Mock).mockResolvedValue(mock);

      await courseService.create({ courseCode: 'MTH-001', courseName: 'Math 1', departmentId: 1, schoolLevelIds: [1] });

      expect(prisma.course.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            schoolLevels: { create: [{ schoolLevelId: 1 }] },
          }),
        })
      );
    });

    it('should throw 422 when schoolLevelId not in department school levels', async () => {
      (prisma.department.findUnique as jest.Mock).mockResolvedValue({
        departmentId: 1,
        schoolLevels: [{ schoolLevelId: 1 }], // only Primary
      });

      await expect(
        courseService.create({ courseCode: 'MTH-001', courseName: 'Math 1', departmentId: 1, schoolLevelIds: [2] }) // Secondary not allowed
      ).rejects.toMatchObject({ status: 422 });
    });
  });
});
```

- [ ] **Step 2: Run tests — expect failures**

```bash
cd backend && pnpm test course.test.ts
```

Expected: FAIL — `schoolLevels` filter not used, `schoolLevelId` still in create, no 422 validation yet.

- [ ] **Step 3: Write the new service**

Replace the entire `backend/src/services/course.service.ts`:

```ts
import { prisma } from '../lib/prisma';
import { CourseStatus } from '@prisma/client';

export interface CreateCourseInput {
  courseCode: string;
  courseName: string;
  description?: string;
  credits?: number;
  schoolLevelIds?: number[];
  departmentId?: number;
  isMandatory?: boolean;
  status?: CourseStatus;
}

export interface UpdateCourseInput {
  courseCode?: string;
  courseName?: string;
  description?: string;
  credits?: number;
  schoolLevelIds?: number[];
  departmentId?: number;
  isMandatory?: boolean;
  status?: CourseStatus;
}

export interface CourseFilters {
  status?: string;
  schoolLevelId?: number;
  departmentId?: number;
  gradeLevelId?: number;
}

const courseSelect = {
  courseId: true,
  courseCode: true,
  courseName: true,
  description: true,
  credits: true,
  departmentId: true,
  isMandatory: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  schoolLevels: { include: { schoolLevel: true } },
  department: true,
  _count: { select: { classes: true } },
} as const;

async function validateSchoolLevelSubset(departmentId: number, schoolLevelIds: number[]) {
  const dept = await prisma.department.findUnique({
    where: { departmentId },
    include: { schoolLevels: true },
  });
  if (!dept) return; // FK constraint handles missing dept
  const allowedIds = dept.schoolLevels.map((sl) => sl.schoolLevelId);
  const invalid = schoolLevelIds.filter((id) => !allowedIds.includes(id));
  if (invalid.length > 0) {
    const err = new Error('One or more school levels are not served by this department') as Error & { status: number };
    err.status = 422;
    throw err;
  }
}

export async function findAll(filters?: CourseFilters) {
  const where: {
    status?: CourseStatus;
    schoolLevels?: { some: { schoolLevelId: number } };
    departmentId?: number;
    gradeLevels?: { some: { gradeLevelId: number } };
  } = {};

  if (filters?.status) where.status = filters.status as CourseStatus;
  if (filters?.schoolLevelId) where.schoolLevels = { some: { schoolLevelId: filters.schoolLevelId } };
  if (filters?.departmentId) where.departmentId = filters.departmentId;
  if (filters?.gradeLevelId) where.gradeLevels = { some: { gradeLevelId: filters.gradeLevelId } };

  return prisma.course.findMany({ where, select: courseSelect });
}

export async function findById(id: number) {
  return prisma.course.findUnique({
    where: { courseId: id },
    select: {
      ...courseSelect,
      gradeLevels: {
        include: {
          gradeLevel: { include: { schoolLevel: true } },
        },
        orderBy: [
          { gradeLevel: { schoolLevel: { schoolLevelId: 'asc' } } },
          { gradeLevel: { levelNumber: 'asc' } },
        ],
      },
    },
  });
}

export async function create(data: CreateCourseInput) {
  if (data.departmentId && data.schoolLevelIds?.length) {
    await validateSchoolLevelSubset(data.departmentId, data.schoolLevelIds);
  }
  return prisma.course.create({
    data: {
      courseCode: data.courseCode,
      courseName: data.courseName,
      description: data.description,
      credits: data.credits,
      departmentId: data.departmentId ?? null,
      isMandatory: data.isMandatory,
      status: data.status,
      schoolLevels: data.schoolLevelIds?.length
        ? { create: data.schoolLevelIds.map((schoolLevelId) => ({ schoolLevelId })) }
        : undefined,
    },
    select: courseSelect,
  });
}

export async function update(id: number, data: UpdateCourseInput) {
  if (data.departmentId && data.schoolLevelIds?.length) {
    await validateSchoolLevelSubset(data.departmentId, data.schoolLevelIds);
  }
  return prisma.$transaction(async (tx) => {
    if (data.schoolLevelIds !== undefined) {
      await tx.courseSchoolLevel.deleteMany({ where: { courseId: id } });
      if (data.schoolLevelIds.length > 0) {
        await tx.courseSchoolLevel.createMany({
          data: data.schoolLevelIds.map((schoolLevelId) => ({ courseId: id, schoolLevelId })),
        });
      }
    }
    return tx.course.update({
      where: { courseId: id },
      data: {
        courseCode: data.courseCode,
        courseName: data.courseName,
        description: data.description,
        credits: data.credits,
        departmentId: data.departmentId ?? null,
        isMandatory: data.isMandatory,
        status: data.status,
      },
      select: courseSelect,
    });
  });
}

export async function remove(id: number) {
  return prisma.course.delete({ where: { courseId: id } });
}
```

- [ ] **Step 4: Run course tests — expect pass**

```bash
cd backend && pnpm test course.test.ts
```

Expected: All tests pass.

- [ ] **Step 5: Run full test suite**

```bash
cd backend && pnpm test
```

Expected: All tests pass.

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/course.service.ts backend/src/__tests__/course.test.ts
git commit -m "feat(backend): update course service to use schoolLevelIds array (many-to-many)"
```

---

### Task 6: Update `courseGradeLevel.service.ts`

**Files:**
- Modify: `backend/src/services/courseGradeLevel.service.ts`
- Modify: `backend/src/__tests__/courseGradeLevel.test.ts`

- [ ] **Step 1: Write failing tests for the new 422 validation in `assign`**

Add to `backend/src/__tests__/courseGradeLevel.test.ts` inside the `describe('assign', ...)` block:

```ts
it('should throw 422 when grade level school level not in course school levels', async () => {
  (prisma.gradeLevel.findUnique as jest.Mock).mockResolvedValue({ schoolLevelId: 2 });
  (prisma.courseSchoolLevel.findFirst as jest.Mock).mockResolvedValue(null);

  await expect(cglService.assign(1, 2)).rejects.toMatchObject({ status: 422 });
});
```

Also update the existing `'should create a CourseGradeLevel record'` test to mock the new prerequisite calls:

```ts
it('should create a CourseGradeLevel record', async () => {
  const mock = { id: 1, courseId: 1, gradeLevelId: 2 };
  (prisma.gradeLevel.findUnique as jest.Mock).mockResolvedValue({ schoolLevelId: 1 });
  (prisma.courseSchoolLevel.findFirst as jest.Mock).mockResolvedValue({ id: 1 }); // membership exists
  (prisma.courseGradeLevel.create as jest.Mock).mockResolvedValue(mock);

  const result = await cglService.assign(1, 2);

  expect(result).toEqual(mock);
  expect(prisma.courseGradeLevel.create).toHaveBeenCalledWith(
    expect.objectContaining({ data: { courseId: 1, gradeLevelId: 2 } })
  );
});
```

Also update the `'should throw 409 when already assigned'` test:

```ts
it('should throw 409 when already assigned', async () => {
  (prisma.gradeLevel.findUnique as jest.Mock).mockResolvedValue({ schoolLevelId: 1 });
  (prisma.courseSchoolLevel.findFirst as jest.Mock).mockResolvedValue({ id: 1 });
  const prismaError = Object.assign(new Error('Unique constraint'), { code: 'P2002' });
  (prisma.courseGradeLevel.create as jest.Mock).mockRejectedValue(prismaError);

  await expect(cglService.assign(1, 2)).rejects.toMatchObject({ status: 409 });
});
```

- [ ] **Step 2: Run tests — expect failures**

```bash
cd backend && pnpm test courseGradeLevel.test.ts
```

Expected: FAIL — `assign` doesn't call `gradeLevel.findUnique` or `courseSchoolLevel.findFirst` yet.

- [ ] **Step 3: Update `courseGradeLevel.service.ts`**

Replace the `assign` function:

```ts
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
```

The rest of the file (imports, `conflict` helper, `listByCourse`, `unassign`, `listByGradeLevel`) remains unchanged.

- [ ] **Step 4: Run tests — expect pass**

```bash
cd backend && pnpm test courseGradeLevel.test.ts
```

Expected: All 5 tests pass (4 original + 1 new 422 test).

- [ ] **Step 5: Run full test suite**

```bash
cd backend && pnpm test
```

Expected: All tests pass.

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/courseGradeLevel.service.ts backend/src/__tests__/courseGradeLevel.test.ts
git commit -m "feat(backend): validate grade level school level membership before assignment (422)"
```

---

## Chunk 3: Frontend Types & Department UI

### Task 7: Update frontend types

**Files:**
- Modify: `frontend/src/types/department.ts`
- Modify: `frontend/src/types/course.ts`

- [ ] **Step 1: Update `department.ts`**

Replace the entire file:

```ts
export interface Department {
  departmentId: number;
  departmentName: string;
  description?: string;
  schoolLevels: { schoolLevelId: number; name: string; type: string }[];
  head?: { teacherId: number; user: { firstName: string; lastName: string } };
  _count?: { courses: number };
}

export interface DepartmentDetail extends Omit<Department, '_count'> {
  courses: DepartmentCourse[];
}

export interface DepartmentCourse {
  courseId: number;
  courseCode: string;
  courseName: string;
  status: 'Active' | 'Inactive';
  credits?: number;
  isMandatory: boolean;
}
```

Key changes: `schoolLevel?` (singular, optional) → `schoolLevels` (array, required). `DepartmentDetail` changed from `extends Department` to `extends Omit<Department, '_count'>` per spec.

- [ ] **Step 2: Update `course.ts`**

Replace the `Course` interface (keep `GradeLevelSummary`, `Teacher`, `Term`, `ClassSection` unchanged):

```ts
export interface GradeLevelSummary {
  gradeLevelId: number;
  levelName: string;
  levelNumber: number;
  schoolLevel: { schoolLevelId: number; name: string; type: string };
}

export interface Course {
  courseId: number;
  courseCode: string;
  courseName: string;
  description?: string;
  credits?: number;
  isMandatory: boolean;
  status: 'Active' | 'Inactive';
  schoolLevels: { schoolLevelId: number; name: string; type: string }[];
  departmentId?: number;
  department?: string | { departmentId: number; departmentName: string };
  gradeLevels?: GradeLevelSummary[];
}

export interface Teacher {
  teacherId: number;
  firstName: string;
  lastName: string;
  email?: string;
}

export interface Term {
  termId: number;
  termName: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export interface ClassSection {
  classId: number;
  className: string;
  section?: string;
  roomNumber?: string;
  scheduleDays?: string;
  startTime?: string;
  endTime?: string;
  maxCapacity?: number;
  currentEnrollment?: number;
  course: Course;
  term: Term;
  teacher: Teacher;
}
```

Key changes: remove `schoolLevelId?`, `schoolLevel?`, deprecated `gradeLevel?`; add `schoolLevels: {...}[]`.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/types/department.ts frontend/src/types/course.ts
git commit -m "feat(frontend): update Department and Course types for many-to-many school levels"
```

---

### Task 8: Update `DepartmentCard.tsx`

**Files:**
- Modify: `frontend/src/app/(dashboard)/departments/DepartmentCard.tsx`

- [ ] **Step 1: Update the card to render multiple school level badges**

Replace the school level rendering section. Current code renders a single badge:
```tsx
{department.schoolLevel && (
  <span className={`...`}>{department.schoolLevel.name}</span>
)}
```

Replace with:
```tsx
{department.schoolLevels.length > 0 && (
  <div className="flex flex-wrap gap-1 mt-1">
    {department.schoolLevels.map((sl) => (
      <span
        key={sl.schoolLevelId}
        className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${schoolLevelVariant[sl.type] ?? 'bg-gray-100 text-gray-600'}`}
      >
        {sl.name}
      </span>
    ))}
  </div>
)}
```

Also remove the `const levelType = department.schoolLevel?.type ?? '';` line since it's no longer needed.

The full updated `DepartmentCard.tsx`:

```tsx
'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import type { Department } from '@/types/department';

interface Props {
  department: Department;
  isAdmin: boolean;
  onEdit: (d: Department) => void;
  onDelete: (d: Department) => void;
}

const schoolLevelVariant: Record<string, string> = {
  Initial: 'bg-purple-100 text-purple-700',
  Primary: 'bg-green-100 text-green-700',
  Secondary: 'bg-blue-100 text-blue-700',
};

export default function DepartmentCard({ department, isAdmin, onEdit, onDelete }: Props) {
  const { t } = useTranslation('departments');

  const headName = department.head
    ? `${department.head.user.firstName} ${department.head.user.lastName}`
    : t('noHead');

  const courseCount = department._count?.courses ?? 0;

  return (
    <div className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <Link
            href={`/departments/${department.departmentId}`}
            className="text-base font-semibold text-text-primary hover:text-primary-text transition-colors"
          >
            {department.departmentName}
          </Link>
          {department.schoolLevels.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {department.schoolLevels.map((sl) => (
                <span
                  key={sl.schoolLevelId}
                  className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${schoolLevelVariant[sl.type] ?? 'bg-gray-100 text-gray-600'}`}
                >
                  {sl.name}
                </span>
              ))}
            </div>
          )}
        </div>
        {isAdmin && (
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(department)}
              className="text-xs text-text-secondary hover:text-primary-text transition-colors"
              aria-label="Edit"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(department)}
              className="text-xs text-red-500 hover:text-red-700 transition-colors"
              aria-label="Delete"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {department.description && (
        <p className="text-sm text-text-secondary line-clamp-2">{department.description}</p>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-border-subtle text-sm text-text-muted">
        <span>
          {t('head')}: <span className="text-text-secondary">{headName}</span>
        </span>
        <span>
          <Link
            href={`/departments/${department.departmentId}`}
            className="font-semibold text-text-primary hover:text-primary-text transition-colors"
          >
            {courseCount}
          </Link>{' '}{t('courses')}
        </span>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/app/(dashboard)/departments/DepartmentCard.tsx
git commit -m "feat(frontend): update DepartmentCard to render multiple school level badges"
```

---

### Task 9: Update `DepartmentForm.tsx`

**Files:**
- Modify: `frontend/src/app/(dashboard)/departments/DepartmentForm.tsx`

- [ ] **Step 1: Rewrite the form**

Replace the entire file. Key changes:
- `FormValues.schoolLevelId?: number` → `schoolLevelIds: number[]`
- Single `<select>` → checkbox group using `watch` + `setValue`
- Pre-populate from `department.schoolLevels.map(sl => sl.schoolLevelId)`
- Submit sends `schoolLevelIds: number[]`

```tsx
'use client';

import { useForm, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import type { Department } from '@/types/department';

export interface SchoolLevel { schoolLevelId: number; name: string; type: string }
export interface Teacher { teacherId: number; user: { firstName: string; lastName: string } }

interface FormValues {
  departmentName: string;
  description?: string;
  schoolLevelIds: number[];
  departmentHead?: number;
}

const schema = yup.object({
  departmentName: yup.string().required('Department name is required'),
  description: yup.string().optional(),
  schoolLevelIds: yup.array().of(yup.number().required()).default([]),
  departmentHead: yup.number().optional(),
});

interface Props {
  department?: Department;
  schoolLevels: SchoolLevel[];
  teachers: Teacher[];
  onSuccess: () => void;
  onClose: () => void;
}

export default function DepartmentForm({ department, schoolLevels, teachers, onSuccess, onClose }: Props) {
  const { t } = useTranslation('departments');
  const isEdit = !!department;
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      departmentName: department?.departmentName ?? '',
      description: department?.description ?? '',
      schoolLevelIds: department?.schoolLevels.map((sl) => sl.schoolLevelId) ?? [],
      departmentHead: department?.head?.teacherId,
    },
  });

  const selectedIds = watch('schoolLevelIds');

  const toggleSchoolLevel = (id: number) => {
    if (selectedIds.includes(id)) {
      setValue('schoolLevelIds', selectedIds.filter((v) => v !== id));
    } else {
      setValue('schoolLevelIds', [...selectedIds, id]);
    }
  };

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    try {
      if (isEdit) {
        await apiClient.put(`/api/departments/${department!.departmentId}`, values);
      } else {
        await apiClient.post('/api/departments', values);
      }
      onSuccess();
    } catch {
      setSubmitError(t('saveError'));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-bg-surface rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">
            {isEdit ? t('editDepartment') : t('addDepartment')}
          </h2>
          <button type="button" onClick={onClose} className="text-text-secondary hover:text-text-primary">✕</button>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="px-6 py-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">{t('departmentName')}</label>
            <input
              {...register('departmentName')}
              className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {errors.departmentName && <p className="mt-1 text-xs text-red-500">{errors.departmentName.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">{t('description')}</label>
            <textarea
              {...register('description')}
              rows={3}
              className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-2">{t('schoolLevel')}</label>
            <div className="flex flex-wrap gap-2">
              {schoolLevels.map((sl) => {
                const checked = selectedIds.includes(sl.schoolLevelId);
                return (
                  <label
                    key={sl.schoolLevelId}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer transition-colors ${
                      checked
                        ? 'border-primary bg-primary/5'
                        : 'border-border-subtle bg-bg-subtle'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSchoolLevel(sl.schoolLevelId)}
                      className="accent-primary"
                    />
                    <span className="text-sm text-text-primary">{sl.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">{t('head')}</label>
            <select
              {...register('departmentHead', { setValueAs: (v) => v === '' ? undefined : Number(v) })}
              defaultValue={department?.head?.teacherId ?? ''}
              className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">— {t('noHead')} —</option>
              {teachers.map((tc) => (
                <option key={tc.teacherId} value={tc.teacherId}>
                  {tc.user.firstName} {tc.user.lastName}
                </option>
              ))}
            </select>
          </div>

          {submitError && <p className="text-sm text-red-500">{submitError}</p>}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-bg-subtle transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50 transition-colors"
            >
              {isEdit ? t('saveChanges') : t('addDepartment')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

> Note: The `departmentHead` select uses `register` instead of `Controller` since the type coercion is handled via `setValueAs`. This avoids uncontrolled/controlled conflicts.

- [ ] **Step 2: Commit**

```bash
git add frontend/src/app/(dashboard)/departments/DepartmentForm.tsx
git commit -m "feat(frontend): replace single school level select with checkbox group in DepartmentForm"
```

---

### Task 10: Update `departments/page.tsx`

**Files:**
- Modify: `frontend/src/app/(dashboard)/departments/page.tsx`

- [ ] **Step 1: Replace tab strip filter with toggle-pill multi-select**

Replace the entire file:

```tsx
'use client';

import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import DepartmentCard from './DepartmentCard';
import DepartmentForm, { type SchoolLevel, type Teacher } from './DepartmentForm';
import DeleteDepartmentModal from './DeleteDepartmentModal';
import type { Department } from '@/types/department';

export default function DepartmentsPage() {
  const { t } = useTranslation('departments');
  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;

  const [departments, setDepartments] = useState<Department[]>([]);
  const [schoolLevels, setSchoolLevels] = useState<SchoolLevel[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeFilters, setActiveFilters] = useState<string[]>([]);

  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Department | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Department | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: Department[] }>('/api/departments');
      setDepartments(res.data.data);
    } catch {
      setError(t('loadError'));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    apiClient.get<{ data: SchoolLevel[] }>('/api/school-levels')
      .then((res) => setSchoolLevels(res.data.data))
      .catch(() => {});
    apiClient.get<{ data: Teacher[] }>('/api/teachers?status=Active')
      .then((res) => setTeachers(res.data.data))
      .catch(() => {});
  }, []);

  const toggleFilter = (type: string) => {
    setActiveFilters((prev) =>
      prev.includes(type) ? prev.filter((f) => f !== type) : [...prev, type]
    );
  };

  const filtered = activeFilters.length === 0
    ? departments
    : departments.filter((d) => d.schoolLevels.some((sl) => activeFilters.includes(sl.type)));

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>
          <p className="text-sm text-text-muted mt-0.5">{t('subtitle')}</p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => { setEditTarget(null); setShowForm(true); }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
          >
            + {t('addDepartment')}
          </button>
        )}
      </div>

      {/* School level toggle-pill filters */}
      {schoolLevels.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {schoolLevels.map((sl) => {
            const active = activeFilters.includes(sl.type);
            return (
              <button
                key={sl.schoolLevelId}
                type="button"
                onClick={() => toggleFilter(sl.type)}
                className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-primary text-white'
                    : 'bg-bg-subtle border border-border-subtle text-text-secondary hover:text-text-primary'
                }`}
              >
                {sl.name}{active ? ' ✓' : ''}
              </button>
            );
          })}
        </div>
      )}

      {error && <p className="text-sm text-red-500">{error}</p>}

      {isLoading ? (
        <div className="flex justify-center py-20"><p className="text-text-muted">Loading...</p></div>
      ) : filtered.length === 0 ? (
        <div className="bg-bg-surface rounded-xl border border-border-subtle p-12 text-center">
          <p className="text-text-muted">{t('noDepartments')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((d) => (
            <DepartmentCard
              key={d.departmentId}
              department={d}
              isAdmin={isAdmin}
              onEdit={(dep) => { setEditTarget(dep); setShowForm(true); }}
              onDelete={(dep) => setDeleteTarget(dep)}
            />
          ))}
        </div>
      )}

      {showForm && (
        <DepartmentForm
          department={editTarget ?? undefined}
          schoolLevels={schoolLevels}
          teachers={teachers}
          onSuccess={() => { setShowForm(false); setEditTarget(null); load(); }}
          onClose={() => { setShowForm(false); setEditTarget(null); }}
        />
      )}

      {deleteTarget && (
        <DeleteDepartmentModal
          department={deleteTarget}
          onSuccess={() => { setDeleteTarget(null); load(); }}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/app/(dashboard)/departments/page.tsx
git commit -m "feat(frontend): replace department tab strip filter with toggle-pill multi-select"
```

---

### Task 11: Update `departments/[id]/page.tsx`

**Files:**
- Modify: `frontend/src/app/(dashboard)/departments/[id]/page.tsx`

Changes needed:
1. Remove `SchoolLevel` import from `CourseForm` (it's no longer exported from there after Task 14)
2. Remove `schoolLevels` state and `/api/school-levels` fetch (CourseForm no longer needs it)
3. Remove `schoolLevels={schoolLevels}` prop from `CourseForm` call
4. Update badge rendering from `department.schoolLevel` (singular) to iterate `department.schoolLevels`
5. Keep `deptOptions` state and fetch (still needed for CourseForm's `departments` prop)

- [ ] **Step 1: Rewrite the page**

```tsx
'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import DepartmentCoursesTable from './DepartmentCoursesTable';
import CourseForm, { type Department as DeptOption } from '../../courses/CourseForm';
import DeleteCourseModal from '../../courses/DeleteCourseModal';
import type { DepartmentDetail, DepartmentCourse } from '@/types/department';

interface Props { params: Promise<{ id: string }> }

const schoolLevelColors: Record<string, string> = {
  Secondary: 'bg-blue-100 text-blue-700',
  Primary: 'bg-green-100 text-green-700',
  Initial: 'bg-purple-100 text-purple-700',
};

export default function DepartmentDetailPage({ params }: Props) {
  const { id } = use(params);
  const { t } = useTranslation('departments');
  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;

  const [department, setDepartment] = useState<DepartmentDetail | null>(null);
  const [deptOptions, setDeptOptions] = useState<DeptOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCourseForm, setShowCourseForm] = useState(false);
  const [editCourse, setEditCourse] = useState<DepartmentCourse | null>(null);
  const [deleteCourse, setDeleteCourse] = useState<DepartmentCourse | null>(null);

  const load = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: DepartmentDetail }>(`/api/departments/${id}`);
      setDepartment(res.data.data);
    } catch {
      setError(t('loadError'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    apiClient.get<{ data: DeptOption[] }>('/api/departments').then((r) => setDeptOptions(r.data.data)).catch(() => {});
  }, []);

  if (isLoading) return <div className="flex justify-center py-24"><p className="text-text-muted">Loading...</p></div>;
  if (error || !department) return (
    <div className="max-w-4xl mx-auto space-y-4">
      <p className="text-sm text-red-500">{error ?? t('notFound')}</p>
      <Link href="/departments" className="text-sm text-primary-text">&larr; {t('back')}</Link>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <Link href="/departments" className="text-sm text-primary-text hover:underline">&larr; {t('back')}</Link>

      <div className="rounded-xl border border-border-subtle bg-bg-surface p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">{department.departmentName}</h1>
            <div className="flex flex-wrap gap-2 mt-2">
              {department.schoolLevels.map((sl) => (
                <span
                  key={sl.schoolLevelId}
                  className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${schoolLevelColors[sl.type] ?? 'bg-gray-100 text-gray-600'}`}
                >
                  {sl.name}
                </span>
              ))}
              {department.head && (
                <span className="text-sm text-text-muted">
                  Head: <span className="text-text-secondary">{department.head.user.firstName} {department.head.user.lastName}</span>
                </span>
              )}
            </div>
          </div>
        </div>
        {department.description && (
          <p className="mt-4 text-sm text-text-secondary">{department.description}</p>
        )}
      </div>

      <DepartmentCoursesTable
        courses={department.courses}
        isAdmin={isAdmin}
        onAddCourse={() => { setEditCourse(null); setShowCourseForm(true); }}
        onEditCourse={(c) => { setEditCourse(c); setShowCourseForm(true); }}
        onDeleteCourse={(c) => setDeleteCourse(c)}
      />

      {showCourseForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => { setShowCourseForm(false); setEditCourse(null); }} />
          <div className="relative z-10 w-full max-w-lg max-h-[90vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
              <h2 className="text-lg font-semibold text-text-primary">{editCourse ? 'Edit Course' : 'Add Course'}</h2>
              <button type="button" onClick={() => { setShowCourseForm(false); setEditCourse(null); }} className="text-text-secondary hover:text-text-primary">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <CourseForm
                course={editCourse ? {
                  courseId: editCourse.courseId,
                  courseCode: editCourse.courseCode,
                  courseName: editCourse.courseName,
                  status: editCourse.status,
                  credits: editCourse.credits,
                  isMandatory: editCourse.isMandatory,
                  schoolLevels: [],
                  departmentId: department.departmentId,
                } : undefined}
                defaultDepartmentId={department.departmentId}
                departments={deptOptions}
                onSuccess={() => { setShowCourseForm(false); setEditCourse(null); load(); }}
                onCancel={() => { setShowCourseForm(false); setEditCourse(null); }}
              />
            </div>
          </div>
        </div>
      )}

      {deleteCourse && (
        <DeleteCourseModal
          course={deleteCourse}
          onSuccess={() => { setDeleteCourse(null); load(); }}
          onClose={() => setDeleteCourse(null)}
        />
      )}
    </div>
  );
}
```

> Note: `course` prop for `CourseForm` now uses `schoolLevels: []` instead of `schoolLevelId: undefined`. The `DeptOption` interface must include `schoolLevels` (handled in Task 12). Because `DepartmentCourse` (from the department detail API) does not include `schoolLevels`, the edit form will not pre-populate school level checkboxes when editing a course from the department page — the user must re-select them. This is expected behavior for this context.

- [ ] **Step 2: Commit**

```bash
git add frontend/src/app/(dashboard)/departments/[id]/page.tsx
git commit -m "feat(frontend): update dept detail page — multi school level badges, remove schoolLevels fetch"
```

---

## Chunk 4: Frontend Course UI

### Task 12: Update `CourseForm.tsx`

**Files:**
- Modify: `frontend/src/app/(dashboard)/courses/CourseForm.tsx`

Changes:
- Remove `SchoolLevel` export and `schoolLevels` prop
- Widen `Department` export to include `schoolLevels`
- `FormValues.schoolLevelId?: number` → `schoolLevelIds: number[]`
- Department selection drives available school levels
- School levels section disabled placeholder when no dept selected
- When department changes: clear school level selections

- [ ] **Step 1: Rewrite the form**

```tsx
'use client';

import { useForm, Controller, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import type { Course } from '@/types/course';

export interface Department {
  departmentId: number;
  departmentName: string;
  schoolLevels: { schoolLevelId: number; name: string; type: string }[];
}

interface FormValues {
  courseCode: string;
  courseName: string;
  description?: string;
  credits?: number;
  isMandatory: boolean;
  status: 'Active' | 'Inactive';
  schoolLevelIds: number[];
  departmentId?: number;
}

const schema = yup.object({
  courseCode: yup.string().required('Course code is required'),
  courseName: yup.string().required('Course name is required'),
  description: yup.string().optional(),
  credits: yup.number().min(0).optional(),
  isMandatory: yup.boolean().required(),
  status: yup.string().oneOf(['Active', 'Inactive']).required(),
  schoolLevelIds: yup.array().of(yup.number().required()).default([]),
  departmentId: yup.number().optional(),
});

interface Props {
  course?: Pick<Course, 'courseId' | 'courseCode' | 'courseName' | 'description' | 'credits' | 'isMandatory' | 'status' | 'schoolLevels' | 'departmentId'>;
  defaultDepartmentId?: number;
  departments: Department[];
  onSuccess: () => void;
  onCancel: () => void;
}

export default function CourseForm({ course, defaultDepartmentId, departments, onSuccess, onCancel }: Props) {
  const { t } = useTranslation('courses');
  const isEdit = !!course;
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { register, handleSubmit, control, watch, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      courseCode: course?.courseCode ?? '',
      courseName: course?.courseName ?? '',
      description: course?.description ?? '',
      credits: course?.credits,
      isMandatory: course?.isMandatory ?? false,
      status: course?.status ?? 'Active',
      schoolLevelIds: course?.schoolLevels.map((sl) => sl.schoolLevelId) ?? [],
      departmentId: course?.departmentId ?? defaultDepartmentId,
    },
  });

  const selectedDeptId = watch('departmentId');
  const selectedSchoolLevelIds = watch('schoolLevelIds');

  const selectedDept = departments.find((d) => d.departmentId === selectedDeptId);
  const availableSchoolLevels = selectedDept?.schoolLevels ?? [];

  const toggleSchoolLevel = (id: number) => {
    if (selectedSchoolLevelIds.includes(id)) {
      setValue('schoolLevelIds', selectedSchoolLevelIds.filter((v) => v !== id));
    } else {
      setValue('schoolLevelIds', [...selectedSchoolLevelIds, id]);
    }
  };

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    try {
      if (isEdit) {
        await apiClient.put(`/api/courses/${course!.courseId}`, values);
      } else {
        await apiClient.post('/api/courses', values);
      }
      onSuccess();
    } catch {
      setSubmitError(t('saveError'));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">{t('courseCode')}</label>
          <input {...register('courseCode')} className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
          {errors.courseCode && <p className="mt-1 text-xs text-red-500">{errors.courseCode.message}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">{t('courseName')}</label>
          <input {...register('courseName')} className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
          {errors.courseName && <p className="mt-1 text-xs text-red-500">{errors.courseName.message}</p>}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">{t('description')}</label>
        <textarea {...register('description')} rows={3} className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none" />
      </div>

      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">{t('department')}</label>
        <Controller
          name="departmentId"
          control={control}
          render={({ field }) => (
            <select
              value={field.value ?? ''}
              onChange={(e) => {
                field.onChange(e.target.value === '' ? undefined : Number(e.target.value));
                setValue('schoolLevelIds', []); // clear school levels on dept change
              }}
              className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">— None —</option>
              {departments.map((d) => (
                <option key={d.departmentId} value={d.departmentId}>{d.departmentName}</option>
              ))}
            </select>
          )}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-text-primary mb-2">{t('schoolLevel')}</label>
        {!selectedDeptId ? (
          <div className="rounded-lg border border-border-subtle bg-bg-subtle px-3 py-3 text-sm text-text-muted text-center opacity-60">
            Select a department first
          </div>
        ) : availableSchoolLevels.length === 0 ? (
          <div className="rounded-lg border border-border-subtle bg-bg-subtle px-3 py-3 text-sm text-text-muted text-center">
            No school levels assigned to this department
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {availableSchoolLevels.map((sl) => {
              const checked = selectedSchoolLevelIds.includes(sl.schoolLevelId);
              return (
                <label
                  key={sl.schoolLevelId}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer transition-colors ${
                    checked
                      ? 'border-primary bg-primary/5'
                      : 'border-border-subtle bg-bg-subtle'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSchoolLevel(sl.schoolLevelId)}
                    className="accent-primary"
                  />
                  <span className="text-sm text-text-primary">{sl.name}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">{t('credits')}</label>
          <input
            {...register('credits', { setValueAs: (v) => v === '' ? undefined : Number(v) })}
            type="number" min="0"
            className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">{t('status')}</label>
          <select {...register('status')} className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input {...register('isMandatory')} type="checkbox" id="isMandatory" className="rounded" />
        <label htmlFor="isMandatory" className="text-sm text-text-primary">{t('mandatory')}</label>
      </div>

      {submitError && <p className="text-sm text-red-500">{submitError}</p>}

      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onCancel} className="rounded-lg border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-bg-subtle transition-colors">
          {t('cancel')}
        </button>
        <button type="submit" disabled={isSubmitting} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50 transition-colors">
          {isEdit ? t('saveChanges') : t('addCourse')}
        </button>
      </div>
    </form>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/app/(dashboard)/courses/CourseForm.tsx
git commit -m "feat(frontend): update CourseForm — dept-gated school level checkboxes, remove schoolLevels prop"
```

---

### Task 13: Update `courses/page.tsx`

**Files:**
- Modify: `frontend/src/app/(dashboard)/courses/page.tsx`

Changes:
- Remove `SchoolLevel` import from `CourseForm` (no longer exported); define `SchoolLevel` inline
- Add `schoolLevelFilter` state
- Add school level `<select>` filter to the filter row
- Pass `schoolLevelId` to the API `params` when set
- Remove `schoolLevels` prop from `CourseForm` call
- Update `departments` state type to `Department` from `CourseForm` (which now includes `schoolLevels`)

- [ ] **Step 1: Rewrite the page**

Replace the entire `courses/page.tsx`:

```tsx
'use client';

import { useEffect, useMemo, useState, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'next/navigation';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import CourseForm, { type Department } from './CourseForm';
import DeleteCourseModal from './DeleteCourseModal';
import type { Course } from '@/types/course';

interface SchoolLevel { schoolLevelId: number; name: string; type: string }

function CoursesPageContent() {
  const { t } = useTranslation('courses');
  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;
  const searchParams = useSearchParams();

  const [courses, setCourses] = useState<Course[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [schoolLevels, setSchoolLevels] = useState<SchoolLevel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [schoolLevelFilter, setSchoolLevelFilter] = useState('');
  const [gradeLevelFilter, setGradeLevelFilter] = useState(searchParams.get('gradeLevelId') ?? '');

  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Course | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {};
      if (deptFilter) params.departmentId = deptFilter;
      if (statusFilter) params.status = statusFilter;
      if (schoolLevelFilter) params.schoolLevelId = schoolLevelFilter;
      if (gradeLevelFilter) params.gradeLevelId = gradeLevelFilter;

      const [coursesRes, deptRes, slRes] = await Promise.all([
        apiClient.get<{ data: Course[] }>('/api/courses', { params }),
        apiClient.get<{ data: Department[] }>('/api/departments'),
        apiClient.get<{ data: SchoolLevel[] }>('/api/school-levels'),
      ]);
      setCourses(coursesRes.data.data);
      setDepartments(deptRes.data.data);
      setSchoolLevels(slRes.data.data);
    } catch {
      setError(t('loadError'));
    } finally {
      setIsLoading(false);
    }
  }, [deptFilter, statusFilter, schoolLevelFilter, gradeLevelFilter, t]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return courses;
    return courses.filter(
      (c) => c.courseName.toLowerCase().includes(term) || c.courseCode.toLowerCase().includes(term)
    );
  }, [courses, search]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => { setEditTarget(null); setShowForm(true); }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
          >
            + {t('addCourse')}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search courses..."
          className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary w-64"
        />
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.departmentId} value={d.departmentId}>{d.departmentName}</option>
          ))}
        </select>
        <select
          value={schoolLevelFilter}
          onChange={(e) => setSchoolLevelFilter(e.target.value)}
          className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="">All School Levels</option>
          {schoolLevels.map((sl) => (
            <option key={sl.schoolLevelId} value={sl.schoolLevelId}>{sl.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {isLoading ? (
        <div className="flex justify-center py-20"><p className="text-text-muted">Loading...</p></div>
      ) : filtered.length === 0 ? (
        <div className="bg-bg-surface rounded-xl border border-border-subtle p-12 text-center">
          <p className="text-text-muted">{t('noCourses')}</p>
        </div>
      ) : (
        <div className="rounded-xl border border-border-subtle bg-bg-surface shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border-subtle">
              <thead className="bg-bg-subtle">
                <tr>
                  {['Code', 'Course', 'Department', 'Credits', 'Status', ''].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-text-muted">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle bg-bg-surface">
                {filtered.map((course) => {
                  const deptName = typeof course.department === 'object' && course.department !== null
                    ? course.department.departmentName
                    : (course.department as string | undefined) ?? '—';
                  return (
                    <tr key={course.courseId} className="hover:bg-bg-subtle transition-colors">
                      <td className="px-4 py-3 text-sm font-mono text-text-muted">{course.courseCode}</td>
                      <td className="px-4 py-3 text-sm font-medium text-text-primary">
                        <Link href={`/courses/${course.courseId}`} className="hover:text-primary-text transition-colors">
                          {course.courseName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-sm text-text-secondary">{deptName}</td>
                      <td className="px-4 py-3 text-sm text-text-secondary">{course.credits ?? '—'}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${course.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                          {course.status}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => { setEditTarget(course); setShowForm(true); }}
                            className="text-xs text-text-secondary hover:text-primary-text mr-3 transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(course)}
                            className="text-xs text-red-500 hover:text-red-700 transition-colors"
                          >
                            Delete
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => { setShowForm(false); setEditTarget(null); }} />
          <div className="relative z-10 w-full max-w-lg max-h-[90vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
              <h2 className="text-lg font-semibold text-text-primary">{editTarget ? 'Edit Course' : t('addCourse')}</h2>
              <button type="button" onClick={() => { setShowForm(false); setEditTarget(null); }} className="text-text-secondary hover:text-text-primary">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <CourseForm
                course={editTarget ?? undefined}
                departments={departments}
                onSuccess={() => { setShowForm(false); setEditTarget(null); load(); }}
                onCancel={() => { setShowForm(false); setEditTarget(null); }}
              />
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <DeleteCourseModal
          course={deleteTarget}
          onSuccess={() => { setDeleteTarget(null); load(); }}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

export default function CoursesPage() {
  return <Suspense><CoursesPageContent /></Suspense>;
}
```

> Note: `CourseForm` no longer receives `schoolLevels` prop. The `editTarget` (type `Course`) now has `schoolLevels` array — this will resolve after the types are updated in Task 7.

- [ ] **Step 2: Commit**

```bash
git add frontend/src/app/(dashboard)/courses/page.tsx
git commit -m "feat(frontend): add school level filter to courses list, update CourseForm call"
```

---

### Task 14: Update `courses/[id]/page.tsx`

**Files:**
- Modify: `frontend/src/app/(dashboard)/courses/[id]/page.tsx`

Changes:
- Add school level badges to the header (iterate `course.schoolLevels`)
- Pass `courseSchoolLevelIds={course.schoolLevels.map(sl => sl.schoolLevelId)}` to `CourseGradeLevelsTab`

- [ ] **Step 1: Add school level badges to header**

In the header section, after the existing status/department/credits badges, add school level badges:

```tsx
{course.schoolLevels.map((sl) => (
  <span
    key={sl.schoolLevelId}
    className="inline-block rounded px-2.5 py-0.5 text-xs font-medium bg-purple-100 text-purple-700"
  >
    {sl.name}
  </span>
))}
```

The updated header badges block should be:
```tsx
<div className="flex flex-wrap gap-2 mt-2">
  <span className={`inline-block rounded px-2.5 py-0.5 text-xs font-medium ${course.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
    {course.status}
  </span>
  {deptName && (
    <span className="inline-block rounded px-2.5 py-0.5 text-xs font-medium bg-blue-100 text-blue-700">
      {deptName}
    </span>
  )}
  {course.credits !== undefined && (
    <span className="inline-block rounded px-2.5 py-0.5 text-xs font-medium bg-bg-subtle text-text-secondary">
      {course.credits} credits
    </span>
  )}
  {course.schoolLevels.map((sl) => (
    <span
      key={sl.schoolLevelId}
      className="inline-block rounded px-2.5 py-0.5 text-xs font-medium bg-purple-100 text-purple-700"
    >
      {sl.name}
    </span>
  ))}
</div>
```

- [ ] **Step 2: Update the CourseGradeLevelsTab call**

Change:
```tsx
{activeTab === 'gradeLevels' && (
  <CourseGradeLevelsTab
    courseId={course.courseId}
    gradeLevels={course.gradeLevels ?? []}
    isAdmin={isAdmin}
    onRefresh={load}
  />
)}
```

To:
```tsx
{activeTab === 'gradeLevels' && (
  <CourseGradeLevelsTab
    courseId={course.courseId}
    gradeLevels={course.gradeLevels ?? []}
    courseSchoolLevelIds={course.schoolLevels.map((sl) => sl.schoolLevelId)}
    isAdmin={isAdmin}
    onRefresh={load}
  />
)}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/(dashboard)/courses/[id]/page.tsx
git commit -m "feat(frontend): add school level header badges to course detail; pass courseSchoolLevelIds to tab"
```

---

### Task 15: Update `CourseOverviewTab.tsx`

**Files:**
- Modify: `frontend/src/app/(dashboard)/courses/[id]/CourseOverviewTab.tsx`

Changes:
- Replace `"School Level"` info tile (single value) with `"School Levels"` tile showing comma-joined list or `"—"` if empty

- [ ] **Step 1: Update the school level tile**

Change:
```tsx
<InfoTile label="School Level" value={course.schoolLevel?.name ?? (course.schoolLevelId !== undefined ? String(course.schoolLevelId) : '—')} />
```

To:
```tsx
<InfoTile
  label="School Levels"
  value={course.schoolLevels.length > 0 ? course.schoolLevels.map((sl) => sl.name).join(', ') : '—'}
/>
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/app/(dashboard)/courses/[id]/CourseOverviewTab.tsx
git commit -m "feat(frontend): update CourseOverviewTab to show multiple school levels"
```

---

### Task 16: Update `CourseGradeLevelsTab.tsx`

**Files:**
- Modify: `frontend/src/app/(dashboard)/courses/[id]/CourseGradeLevelsTab.tsx`

Changes:
- Add `courseSchoolLevelIds: number[]` to Props
- Forward it to `AssignGradeLevelModal`

- [ ] **Step 1: Update the component**

Update `Props` interface:
```ts
interface Props {
  courseId: number;
  gradeLevels: GradeLevelSummary[];
  courseSchoolLevelIds: number[];
  isAdmin: boolean;
  onRefresh: () => void;
}
```

Update function signature:
```ts
export default function CourseGradeLevelsTab({ courseId, gradeLevels, courseSchoolLevelIds, isAdmin, onRefresh }: Props) {
```

Update `AssignGradeLevelModal` call:
```tsx
{showAssign && (
  <AssignGradeLevelModal
    courseId={courseId}
    assignedIds={assignedIds}
    courseSchoolLevelIds={courseSchoolLevelIds}
    onSuccess={() => { setShowAssign(false); onRefresh(); }}
    onClose={() => setShowAssign(false)}
  />
)}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/app/(dashboard)/courses/[id]/CourseGradeLevelsTab.tsx
git commit -m "feat(frontend): pass courseSchoolLevelIds through CourseGradeLevelsTab to modal"
```

---

### Task 17: Update `AssignGradeLevelModal.tsx`

**Files:**
- Modify: `frontend/src/app/(dashboard)/courses/[id]/AssignGradeLevelModal.tsx`

Changes:
- Add `courseSchoolLevelIds: number[]` to Props
- Show empty state if `courseSchoolLevelIds` is empty
- Filter grade levels to only those matching `courseSchoolLevelIds`

- [ ] **Step 1: Rewrite the modal**

```tsx
'use client';

import { useEffect, useState } from 'react';
import apiClient from '@/lib/axios';

interface GradeLevelOption {
  gradeLevelId: number;
  levelName: string;
  levelNumber: number;
  schoolLevel: { schoolLevelId: number; name: string; type: string };
}

interface Props {
  courseId: number;
  assignedIds: number[];
  courseSchoolLevelIds: number[];
  onSuccess: () => void;
  onClose: () => void;
}

export default function AssignGradeLevelModal({ courseId, assignedIds, courseSchoolLevelIds, onSuccess, onClose }: Props) {
  const [gradeLevels, setGradeLevels] = useState<GradeLevelOption[]>([]);
  const [selectedId, setSelectedId] = useState<number | ''>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (courseSchoolLevelIds.length === 0) {
      setIsLoading(false);
      return;
    }
    apiClient.get<{ data: GradeLevelOption[] }>('/api/grade-levels')
      .then((res) => {
        const available = res.data.data.filter(
          (gl) =>
            !assignedIds.includes(gl.gradeLevelId) &&
            courseSchoolLevelIds.includes(gl.schoolLevel.schoolLevelId)
        );
        setGradeLevels(available);
      })
      .catch(() => setError('Failed to load grade levels.'))
      .finally(() => setIsLoading(false));
  }, [assignedIds, courseSchoolLevelIds]);

  // Group by school level
  const grouped = gradeLevels.reduce((acc, gl) => {
    const key = gl.schoolLevel.name;
    if (!acc[key]) acc[key] = [];
    acc[key].push(gl);
    return acc;
  }, {} as Record<string, GradeLevelOption[]>);

  const handleAssign = async () => {
    if (!selectedId) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await apiClient.post(`/api/courses/${courseId}/grade-levels`, { gradeLevelId: selectedId });
      onSuccess();
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 409) setError('Already assigned.');
      else if (status === 422) setError("Grade level's school level is not in this course's school levels.");
      else setError('Failed to assign grade level.');
      setIsSubmitting(false);
    }
  };

  const noSchoolLevels = courseSchoolLevelIds.length === 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Assign Grade Level</h2>

        {isLoading ? (
          <p className="text-sm text-text-muted">Loading...</p>
        ) : noSchoolLevels ? (
          <p className="text-sm text-text-muted">Assign school levels to this course before assigning grade levels.</p>
        ) : gradeLevels.length === 0 ? (
          <p className="text-sm text-text-muted">All eligible grade levels are already assigned.</p>
        ) : (
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Grade Level</label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value === '' ? '' : Number(e.target.value))}
              className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">— Select —</option>
              {Object.entries(grouped).map(([schoolLevel, levels]) => (
                <optgroup key={schoolLevel} label={schoolLevel}>
                  {levels.map((gl) => (
                    <option key={gl.gradeLevelId} value={gl.gradeLevelId}>
                      {gl.levelName}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        )}

        {error && <p className="text-sm text-red-500">{error}</p>}

        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-bg-subtle transition-colors">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleAssign}
            disabled={!selectedId || isSubmitting || noSchoolLevels}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {isSubmitting ? '...' : 'Assign'}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/app/(dashboard)/courses/[id]/AssignGradeLevelModal.tsx
git commit -m "feat(frontend): filter grade level modal by course school levels, add empty state"
```

---

### Final: TypeScript build verification

- [ ] **Step 1: Run frontend type check**

```bash
cd frontend && pnpm tsc --noEmit
```

Expected: No errors. Fix any remaining type errors — common sources:
- `course.schoolLevelId` references (now removed from Course type) — replace with `course.schoolLevels`
- `department.schoolLevel` references (now removed from Department type) — replace with `department.schoolLevels[0]` or iteration
- `CourseForm` receiving `schoolLevels` prop — remove it from callers

- [ ] **Step 2: Run backend type check**

```bash
cd backend && pnpm tsc --noEmit
```

Expected: No errors. Fix any remaining issues with `schoolLevelId` references in services.

- [ ] **Step 3: Run full backend test suite**

```bash
cd backend && pnpm test
```

Expected: All tests pass.

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "fix: resolve any remaining TypeScript errors after multi-school-level migration"
```
