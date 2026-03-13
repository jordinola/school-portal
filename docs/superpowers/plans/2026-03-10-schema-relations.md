# Schema Relations Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement full structural schema redesign to support Peru's three-stage school system (Initial/Primary/Secondary) with proper entity relations, grade level/section tracking, student grade history with retention support, and period-based grading.

**Architecture:** New models (`SchoolLevel`, `GradeLevel`, `Section`, `StudentGradeLevelHistory`, `PeriodGrade`) are added; existing models (`Course`, `Teacher`, `Department`, `Class`, `Student`, `Attendance`) are updated to use proper FKs. Backend CRUD APIs are created for each new model following the existing service → controller → route pattern. Frontend forms and pages are updated to use the new FK fields.

**Tech Stack:** PostgreSQL, Prisma 7, Express 5, TypeScript (strict), Jest + ts-jest, Next.js 16 App Router, Zod (backend validation), react-hook-form + yup (frontend forms), Tailwind CSS v4

**Spec:** `docs/superpowers/specs/2026-03-10-schema-relations-design.md`

---

## Chunk 1: Database Schema & Migration

### Task 1: Update Prisma schema — new enums and models

**Files:**
- Modify: `backend/prisma/schema.prisma`

- [ ] **Step 1: Add new enums after the existing enums block**

Add these two enums after the `SubmissionStatus` enum:

```prisma
enum SchoolLevelType {
  Initial
  Primary
  Secondary
}

enum GradeLevelHistoryStatus {
  InProgress
  Promoted
  Retained
  Transferred
  Graduated
}
```

- [ ] **Step 2: Add new models after the `AcademicYear` model**

```prisma
model SchoolLevel {
  schoolLevelId Int             @id @default(autoincrement()) @map("school_level_id")
  type          SchoolLevelType @unique @map("type")
  name          String          @map("name") @db.VarChar(100)
  description   String?         @map("description") @db.Text

  departments Department[]
  gradeLevels GradeLevel[]
  teachers    Teacher[]
  courses     Course[]

  @@map("school_levels")
}

model GradeLevel {
  gradeLevelId  Int    @id @default(autoincrement()) @map("grade_level_id")
  schoolLevelId Int    @map("school_level_id")
  levelNumber   Int    @map("level_number")
  levelName     String @map("level_name") @db.VarChar(50)

  schoolLevel SchoolLevel @relation(fields: [schoolLevelId], references: [schoolLevelId], onDelete: Cascade)
  sections    Section[]

  @@unique([schoolLevelId, levelNumber])
  @@map("grade_levels")
}

model Section {
  sectionId      Int      @id @default(autoincrement()) @map("section_id")
  gradeLevelId   Int      @map("grade_level_id")
  academicYearId Int      @map("academic_year_id")
  sectionName    String   @map("section_name") @db.VarChar(50)
  tutorId        Int?     @map("tutor_id")
  createdAt      DateTime @default(now()) @map("created_at")

  gradeLevel   GradeLevel   @relation(fields: [gradeLevelId], references: [gradeLevelId], onDelete: Cascade)
  academicYear AcademicYear @relation(fields: [academicYearId], references: [academicYearId], onDelete: Cascade)
  tutor        Teacher?     @relation("SectionTutor", fields: [tutorId], references: [teacherId], onDelete: SetNull)
  classes      Class[]
  studentHistories StudentGradeLevelHistory[]

  @@unique([gradeLevelId, academicYearId, sectionName])
  @@map("sections")
}

model StudentGradeLevelHistory {
  historyId      Int                     @id @default(autoincrement()) @map("history_id")
  studentId      Int                     @map("student_id")
  sectionId      Int                     @map("section_id")
  academicYearId Int                     @map("academic_year_id")
  status         GradeLevelHistoryStatus @default(InProgress) @map("status")
  promotionDate  DateTime?               @map("promotion_date") @db.Date
  createdAt      DateTime                @default(now()) @map("created_at")
  updatedAt      DateTime                @updatedAt @map("updated_at")

  student      Student      @relation(fields: [studentId], references: [studentId], onDelete: Cascade)
  section      Section      @relation(fields: [sectionId], references: [sectionId], onDelete: Cascade)
  academicYear AcademicYear @relation(fields: [academicYearId], references: [academicYearId], onDelete: Cascade)

  @@unique([studentId, academicYearId])
  @@map("student_grade_level_history")
}

model PeriodGrade {
  periodGradeId Int       @id @default(autoincrement()) @map("period_grade_id")
  enrollmentId  Int       @map("enrollment_id")
  termId        Int       @map("term_id")
  numericGrade  Decimal   @map("numeric_grade") @db.Decimal(5, 2)
  letterGrade   String?   @map("letter_grade") @db.VarChar(5)
  notes         String?   @map("notes") @db.Text
  gradedBy      Int?      @map("graded_by")
  createdAt     DateTime  @default(now()) @map("created_at")
  updatedAt     DateTime  @updatedAt @map("updated_at")

  enrollment Enrollment @relation(fields: [enrollmentId], references: [enrollmentId], onDelete: Cascade)
  term       Term       @relation(fields: [termId], references: [termId], onDelete: Cascade)
  grader     Teacher?   @relation("PeriodGradeGrader", fields: [gradedBy], references: [teacherId], onDelete: SetNull)

  @@unique([enrollmentId, termId])
  @@map("period_grades")
}
```

- [ ] **Step 3: Update the `Department` model — add `schoolLevelId`**

Add after the `budget` field:

```prisma
  schoolLevelId Int? @map("school_level_id")
```

Add to the relations section:

```prisma
  schoolLevel SchoolLevel? @relation(fields: [schoolLevelId], references: [schoolLevelId], onDelete: SetNull)
```

- [ ] **Step 4: Update the `Teacher` model**

Remove `department String?` field.

Add after `employmentType`:

```prisma
  schoolLevelId Int? @map("school_level_id")
  departmentId  Int? @map("department_id")
```

Replace the existing teacher relations block with:

```prisma
  user              User         @relation(fields: [userId], references: [userId], onDelete: Cascade)
  schoolLevel       SchoolLevel? @relation(fields: [schoolLevelId], references: [schoolLevelId], onDelete: SetNull)
  department        Department?  @relation("TeacherDepartment", fields: [departmentId], references: [departmentId], onDelete: SetNull)
  classes           Class[]
  gradedGrades      Grade[]      @relation("GradeGrader")
  headOfDepartments Department[] @relation("DepartmentHead")
  tutoredSections   Section[]    @relation("SectionTutor")
  gradedPeriods     PeriodGrade[] @relation("PeriodGradeGrader")
```

- [ ] **Step 5: Update the `Course` model**

Remove `gradeLevel String?` and `department String?` fields.

Add after `credits`:

```prisma
  schoolLevelId Int? @map("school_level_id")
  departmentId  Int? @map("department_id")
```

Add to relations:

```prisma
  schoolLevel SchoolLevel? @relation(fields: [schoolLevelId], references: [schoolLevelId], onDelete: SetNull)
  department  Department?  @relation("CourseDepartment", fields: [departmentId], references: [departmentId], onDelete: SetNull)
```

- [ ] **Step 6: Update the `Class` model — add `sectionId`**

Add after `teacherId`:

```prisma
  sectionId Int? @map("section_id")
```

Add to relations:

```prisma
  section Section? @relation(fields: [sectionId], references: [sectionId], onDelete: SetNull)
```

- [ ] **Step 7: Update the `Student` model**

Remove these three fields:
- `currentGradeLevel String?`
- `section String?`
- `academicYearId Int?`

Remove the `academicYear AcademicYear?` relation.

Add `StudentGradeLevelHistory` relation:

```prisma
  gradeLevelHistories StudentGradeLevelHistory[]
```

- [ ] **Step 8: Update the `Attendance` model — remove `classId`**

Remove the field:
```prisma
  classId Int @map("class_id")
```

Remove the relation:
```prisma
  class Class @relation(fields: [classId], references: [classId], onDelete: Cascade)
```

Update the unique constraint from:
```prisma
  @@unique([enrollmentId, classId, attendanceDate])
```
to:
```prisma
  @@unique([enrollmentId, attendanceDate])
```

- [ ] **Step 9: Update `AcademicYear` — remove Student relation, add Section and History relations**

In `AcademicYear` model, remove:
```prisma
  students Student[]
```

Add:
```prisma
  sections  Section[]
  studentHistories StudentGradeLevelHistory[]
```

- [ ] **Step 10: Update `Department` — add Teacher and Course back-relations**

Add to Department relations:
```prisma
  teachers Teacher[] @relation("TeacherDepartment")
  courses  Course[]  @relation("CourseDepartment")
```

- [ ] **Step 11: Update `Enrollment` — add PeriodGrade back-relation**

Add to Enrollment relations:
```prisma
  periodGrades PeriodGrade[]
```

- [ ] **Step 12: Update `Term` — add PeriodGrade back-relation**

Add to Term relations:
```prisma
  periodGrades PeriodGrade[]
```

- [ ] **Step 13: Verify schema compiles**

```bash
cd backend && pnpm prisma validate
```

Expected: No errors.

- [ ] **Step 14: Commit schema changes**

```bash
git add backend/prisma/schema.prisma
git commit -m "feat: update prisma schema for school level, grade level, section, history, period grades"
```

---

### Task 2: Create Prisma migration

**Files:**
- Auto-generated: `backend/prisma/migrations/<timestamp>_schema_relations/`

- [ ] **Step 1: Run migration**

```bash
cd backend && pnpm prisma migrate dev --name schema_relations
```

Expected: Migration created and applied successfully. New tables visible in DB.

- [ ] **Step 2: Regenerate Prisma client**

```bash
cd backend && pnpm prisma generate
```

Expected: Client regenerated with new types.

- [ ] **Step 3: Commit migration**

```bash
git add backend/prisma/migrations/
git commit -m "feat: add migration for schema relations redesign"
```

---

### Task 3: Update seed file

**Files:**
- Modify: `backend/prisma/seed.ts`

- [ ] **Step 1: Add SchoolLevel and GradeLevel seed data after the roles seed block**

```typescript
  // Seed school levels
  const schoolLevelsData = [
    { type: 'Initial' as const, name: 'Initial Education', description: 'Kinder - ages 3 to 5' },
    { type: 'Primary' as const, name: 'Primary Education', description: 'Grades 1 to 6' },
    { type: 'Secondary' as const, name: 'Secondary Education', description: 'Grades 1 to 5' },
  ];

  const schoolLevels: Record<string, { schoolLevelId: number }> = {};
  for (const sl of schoolLevelsData) {
    const record = await prisma.schoolLevel.upsert({
      where: { type: sl.type },
      update: { name: sl.name, description: sl.description },
      create: sl,
    });
    schoolLevels[sl.type] = record;
  }
  console.log('School levels seeded');

  // Seed grade levels
  const gradeLevelsData = [
    // Initial: 3 levels (3 años, 4 años, 5 años)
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
    const schoolLevel = schoolLevels[gl.schoolLevelType];
    if (!schoolLevel) continue;
    await prisma.gradeLevel.upsert({
      where: {
        schoolLevelId_levelNumber: {
          schoolLevelId: schoolLevel.schoolLevelId,
          levelNumber: gl.levelNumber,
        },
      },
      update: { levelName: gl.levelName },
      create: {
        schoolLevelId: schoolLevel.schoolLevelId,
        levelNumber: gl.levelNumber,
        levelName: gl.levelName,
      },
    });
  }
  console.log('Grade levels seeded');
```

- [ ] **Step 2: Run seed to verify**

```bash
cd backend && pnpm prisma db seed
```

Expected: "School levels seeded" and "Grade levels seeded" printed without errors.

- [ ] **Step 3: Commit seed update**

```bash
git add backend/prisma/seed.ts
git commit -m "feat: seed school levels and grade levels reference data"
```

---

### Task 4: Update Jest mock setup

**Files:**
- Modify: `backend/src/__tests__/setup.ts`

- [ ] **Step 1: Add new model mocks to the prisma mock object**

Add after the `grade` mock block:

```typescript
    schoolLevel: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    gradeLevel: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    section: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    studentGradeLevelHistory: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      upsert: jest.fn(),
    },
    periodGrade: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      upsert: jest.fn(),
    },
```

- [ ] **Step 2: Run existing tests to confirm they still pass**

```bash
cd backend && pnpm test
```

Expected: All existing tests pass.

- [ ] **Step 3: Commit**

```bash
git add backend/src/__tests__/setup.ts
git commit -m "test: add new model mocks to jest setup"
```

---

## Chunk 2: SchoolLevel & GradeLevel APIs

### Task 5: SchoolLevel service and tests

**Files:**
- Create: `backend/src/services/schoolLevel.service.ts`
- Create: `backend/src/__tests__/schoolLevel.test.ts`

- [ ] **Step 1: Write the failing test**

Create `backend/src/__tests__/schoolLevel.test.ts`:

```typescript
import { prisma } from '../lib/prisma';
import * as schoolLevelService from '../services/schoolLevel.service';

describe('SchoolLevel Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findAll', () => {
    it('should return all school levels ordered by type', async () => {
      const mockLevels = [
        { schoolLevelId: 1, type: 'Initial', name: 'Initial Education', description: null },
        { schoolLevelId: 2, type: 'Primary', name: 'Primary Education', description: null },
      ];
      (prisma.schoolLevel.findMany as jest.Mock).mockResolvedValue(mockLevels);

      const result = await schoolLevelService.findAll();

      expect(result).toEqual(mockLevels);
      expect(prisma.schoolLevel.findMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('findById', () => {
    it('should return the school level when found', async () => {
      const mockLevel = { schoolLevelId: 1, type: 'Initial', name: 'Initial Education', description: null };
      (prisma.schoolLevel.findUnique as jest.Mock).mockResolvedValue(mockLevel);

      const result = await schoolLevelService.findById(1);

      expect(result).toEqual(mockLevel);
      expect(prisma.schoolLevel.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { schoolLevelId: 1 } })
      );
    });

    it('should return null when not found', async () => {
      (prisma.schoolLevel.findUnique as jest.Mock).mockResolvedValue(null);
      const result = await schoolLevelService.findById(99);
      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('should update name and description', async () => {
      const updated = { schoolLevelId: 1, type: 'Initial', name: 'Updated', description: 'Updated desc' };
      (prisma.schoolLevel.update as jest.Mock).mockResolvedValue(updated);

      const result = await schoolLevelService.update(1, { name: 'Updated', description: 'Updated desc' });

      expect(result).toEqual(updated);
      expect(prisma.schoolLevel.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { schoolLevelId: 1 } })
      );
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd backend && pnpm test --testPathPattern=schoolLevel
```

Expected: FAIL — "Cannot find module '../services/schoolLevel.service'"

- [ ] **Step 3: Implement the service**

Create `backend/src/services/schoolLevel.service.ts`:

```typescript
import { prisma } from '../lib/prisma';

export interface UpdateSchoolLevelInput {
  name?: string;
  description?: string;
}

const schoolLevelInclude = {
  _count: { select: { gradeLevels: true, teachers: true, courses: true } },
} as const;

export async function findAll() {
  return prisma.schoolLevel.findMany({
    include: schoolLevelInclude,
    orderBy: { schoolLevelId: 'asc' },
  });
}

export async function findById(id: number) {
  return prisma.schoolLevel.findUnique({
    where: { schoolLevelId: id },
    include: {
      ...schoolLevelInclude,
      gradeLevels: { orderBy: { levelNumber: 'asc' } },
    },
  });
}

// SchoolLevels are seeded — no create/delete. Only name/description are updatable.
export async function update(id: number, data: UpdateSchoolLevelInput) {
  return prisma.schoolLevel.update({
    where: { schoolLevelId: id },
    data: { name: data.name, description: data.description },
    include: schoolLevelInclude,
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd backend && pnpm test --testPathPattern=schoolLevel
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/schoolLevel.service.ts backend/src/__tests__/schoolLevel.test.ts
git commit -m "feat: add school level service with tests"
```

---

### Task 6: SchoolLevel controller and routes

**Files:**
- Create: `backend/src/controllers/schoolLevel.controller.ts`
- Create: `backend/src/routes/schoolLevel.routes.ts`
- Modify: `backend/src/app.ts`

- [ ] **Step 1: Create the controller**

Create `backend/src/controllers/schoolLevel.controller.ts`:

```typescript
import { Request, Response, NextFunction } from 'express';
import * as schoolLevelService from '../services/schoolLevel.service';

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await schoolLevelService.findAll();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await schoolLevelService.findById(id);
    if (!data) { res.status(404).json({ message: 'School level not found' }); return; }
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateSchoolLevel(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await schoolLevelService.update(id, req.body as { name?: string; description?: string });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 2: Create the routes file**

Create `backend/src/routes/schoolLevel.routes.ts`:

```typescript
import { Router, IRouter } from 'express';
import * as schoolLevelController from '../controllers/schoolLevel.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/', authenticate, schoolLevelController.getAll);
router.get('/:id', authenticate, schoolLevelController.getById);
router.put('/:id', authenticate, authorize('Administrator'), schoolLevelController.updateSchoolLevel);

export default router;
```

- [ ] **Step 3: Register route in `app.ts`**

Add the import after the existing route imports:

```typescript
import schoolLevelRouter from './routes/schoolLevel.routes';
```

Add after the existing route registrations:

```typescript
app.use('/api/school-levels', schoolLevelRouter);
```

- [ ] **Step 4: Verify server starts**

```bash
cd backend && pnpm dev &
sleep 3 && curl -s http://localhost:3000/api/health | head -c 100
kill %1
```

Expected: Health check responds.

- [ ] **Step 5: Commit**

```bash
git add backend/src/controllers/schoolLevel.controller.ts backend/src/routes/schoolLevel.routes.ts backend/src/app.ts
git commit -m "feat: add school level controller and routes"
```

---

### Task 7: GradeLevel service, controller, and routes

**Files:**
- Create: `backend/src/services/gradeLevel.service.ts`
- Create: `backend/src/controllers/gradeLevel.controller.ts`
- Create: `backend/src/routes/gradeLevel.routes.ts`
- Create: `backend/src/__tests__/gradeLevel.test.ts`
- Modify: `backend/src/app.ts`

- [ ] **Step 1: Write the failing test**

Create `backend/src/__tests__/gradeLevel.test.ts`:

```typescript
import { prisma } from '../lib/prisma';
import * as gradeLevelService from '../services/gradeLevel.service';

describe('GradeLevel Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findAll', () => {
    it('should return grade levels, optionally filtered by schoolLevelId', async () => {
      const mockLevels = [
        { gradeLevelId: 1, schoolLevelId: 2, levelNumber: 1, levelName: '1st Grade' },
      ];
      (prisma.gradeLevel.findMany as jest.Mock).mockResolvedValue(mockLevels);

      const result = await gradeLevelService.findAll({ schoolLevelId: 2 });

      expect(result).toEqual(mockLevels);
      expect(prisma.gradeLevel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { schoolLevelId: 2 } })
      );
    });

    it('should return all grade levels when no filter is provided', async () => {
      (prisma.gradeLevel.findMany as jest.Mock).mockResolvedValue([]);
      await gradeLevelService.findAll();
      expect(prisma.gradeLevel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} })
      );
    });
  });

  describe('findById', () => {
    it('should return grade level with its sections when found', async () => {
      const mock = { gradeLevelId: 1, schoolLevelId: 2, levelNumber: 1, levelName: '1st Grade', sections: [] };
      (prisma.gradeLevel.findUnique as jest.Mock).mockResolvedValue(mock);

      const result = await gradeLevelService.findById(1);
      expect(result).toEqual(mock);
    });

    it('should return null when not found', async () => {
      (prisma.gradeLevel.findUnique as jest.Mock).mockResolvedValue(null);
      const result = await gradeLevelService.findById(99);
      expect(result).toBeNull();
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd backend && pnpm test --testPathPattern=gradeLevel
```

Expected: FAIL — "Cannot find module"

- [ ] **Step 3: Implement the service**

Create `backend/src/services/gradeLevel.service.ts`:

```typescript
import { prisma } from '../lib/prisma';

export interface GradeLevelFilters {
  schoolLevelId?: number;
}

export async function findAll(filters: GradeLevelFilters = {}) {
  const where: { schoolLevelId?: number } = {};
  if (filters.schoolLevelId) where.schoolLevelId = filters.schoolLevelId;

  return prisma.gradeLevel.findMany({
    where,
    include: { schoolLevel: true },
    orderBy: [{ schoolLevelId: 'asc' }, { levelNumber: 'asc' }],
  });
}

export async function findById(id: number) {
  return prisma.gradeLevel.findUnique({
    where: { gradeLevelId: id },
    include: { schoolLevel: true, sections: { orderBy: { sectionName: 'asc' } } },
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd backend && pnpm test --testPathPattern=gradeLevel
```

Expected: PASS

- [ ] **Step 5: Create controller**

Create `backend/src/controllers/gradeLevel.controller.ts`:

```typescript
import { Request, Response, NextFunction } from 'express';
import * as gradeLevelService from '../services/gradeLevel.service';

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const schoolLevelId = req.query['schoolLevelId'] ? parseInt(req.query['schoolLevelId'] as string, 10) : undefined;
    const data = await gradeLevelService.findAll({ schoolLevelId });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await gradeLevelService.findById(id);
    if (!data) { res.status(404).json({ message: 'Grade level not found' }); return; }
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 6: Create routes file**

Create `backend/src/routes/gradeLevel.routes.ts`:

```typescript
import { Router, IRouter } from 'express';
import * as gradeLevelController from '../controllers/gradeLevel.controller';
import { authenticate } from '../middleware/authenticate';

const router: IRouter = Router();

router.get('/', authenticate, gradeLevelController.getAll);
router.get('/:id', authenticate, gradeLevelController.getById);

export default router;
```

- [ ] **Step 7: Register in `app.ts`**

Add import:
```typescript
import gradeLevelRouter from './routes/gradeLevel.routes';
```

Add route:
```typescript
app.use('/api/grade-levels', gradeLevelRouter);
```

- [ ] **Step 8: Commit**

```bash
git add backend/src/services/gradeLevel.service.ts backend/src/controllers/gradeLevel.controller.ts backend/src/routes/gradeLevel.routes.ts backend/src/__tests__/gradeLevel.test.ts backend/src/app.ts
git commit -m "feat: add grade level service, controller, and routes"
```

---

## Chunk 3: Section & Student Grade History APIs

### Task 8: Section service and tests

**Files:**
- Create: `backend/src/services/section.service.ts`
- Create: `backend/src/__tests__/section.test.ts`

- [ ] **Step 1: Write the failing test**

Create `backend/src/__tests__/section.test.ts`:

```typescript
import { prisma } from '../lib/prisma';
import * as sectionService from '../services/section.service';

describe('Section Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findAll', () => {
    it('should filter by academicYearId', async () => {
      (prisma.section.findMany as jest.Mock).mockResolvedValue([]);
      await sectionService.findAll({ academicYearId: 1 });
      expect(prisma.section.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ academicYearId: 1 }) })
      );
    });

    it('should filter by gradeLevelId', async () => {
      (prisma.section.findMany as jest.Mock).mockResolvedValue([]);
      await sectionService.findAll({ gradeLevelId: 2 });
      expect(prisma.section.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ gradeLevelId: 2 }) })
      );
    });
  });

  describe('create', () => {
    it('should create a section with required fields', async () => {
      const mockSection = { sectionId: 1, gradeLevelId: 1, academicYearId: 1, sectionName: 'A', tutorId: null };
      (prisma.section.create as jest.Mock).mockResolvedValue(mockSection);

      const result = await sectionService.create({ gradeLevelId: 1, academicYearId: 1, sectionName: 'A' });

      expect(result).toEqual(mockSection);
      expect(prisma.section.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ gradeLevelId: 1, academicYearId: 1, sectionName: 'A' }),
        })
      );
    });
  });

  describe('update', () => {
    it('should update tutorId to assign a tutor', async () => {
      const updated = { sectionId: 1, gradeLevelId: 1, academicYearId: 1, sectionName: 'A', tutorId: 5 };
      (prisma.section.update as jest.Mock).mockResolvedValue(updated);

      const result = await sectionService.update(1, { tutorId: 5 });

      expect(result.tutorId).toBe(5);
    });
  });

  describe('remove', () => {
    it('should delete the section', async () => {
      (prisma.section.delete as jest.Mock).mockResolvedValue({ sectionId: 1 });
      await sectionService.remove(1);
      expect(prisma.section.delete).toHaveBeenCalledWith({ where: { sectionId: 1 } });
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd backend && pnpm test --testPathPattern=section.test
```

Expected: FAIL — "Cannot find module"

- [ ] **Step 3: Implement the service**

Create `backend/src/services/section.service.ts`:

```typescript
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
  return prisma.section.delete({ where: { sectionId: id } });
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd backend && pnpm test --testPathPattern=section.test
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/section.service.ts backend/src/__tests__/section.test.ts
git commit -m "feat: add section service with tests"
```

---

### Task 9: Section controller and routes

**Files:**
- Create: `backend/src/controllers/section.controller.ts`
- Create: `backend/src/routes/section.routes.ts`
- Modify: `backend/src/app.ts`

- [ ] **Step 1: Create the controller**

Create `backend/src/controllers/section.controller.ts`:

```typescript
import { Request, Response, NextFunction } from 'express';
import * as sectionService from '../services/section.service';

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const gradeLevelId = req.query['gradeLevelId'] ? parseInt(req.query['gradeLevelId'] as string, 10) : undefined;
    const academicYearId = req.query['academicYearId'] ? parseInt(req.query['academicYearId'] as string, 10) : undefined;
    const data = await sectionService.findAll({ gradeLevelId, academicYearId });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await sectionService.findById(id);
    if (!data) { res.status(404).json({ message: 'Section not found' }); return; }
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function createSection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await sectionService.create(req.body as sectionService.CreateSectionInput);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateSection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await sectionService.update(id, req.body as sectionService.UpdateSectionInput);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function deleteSection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    await sectionService.remove(id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 2: Create the routes file**

Create `backend/src/routes/section.routes.ts`:

```typescript
import { Router, IRouter } from 'express';
import * as sectionController from '../controllers/section.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/', authenticate, sectionController.getAll);
router.get('/:id', authenticate, sectionController.getById);
router.post('/', authenticate, authorize('Administrator'), sectionController.createSection);
router.put('/:id', authenticate, authorize('Administrator'), sectionController.updateSection);
router.delete('/:id', authenticate, authorize('Administrator'), sectionController.deleteSection);

export default router;
```

- [ ] **Step 3: Register in `app.ts`**

Add import:
```typescript
import sectionRouter from './routes/section.routes';
```

Add route:
```typescript
app.use('/api/sections', sectionRouter);
```

- [ ] **Step 4: Commit**

```bash
git add backend/src/controllers/section.controller.ts backend/src/routes/section.routes.ts backend/src/app.ts
git commit -m "feat: add section controller and routes"
```

---

### Task 10: StudentGradeLevelHistory service, controller, and routes

**Files:**
- Create: `backend/src/services/studentGradeHistory.service.ts`
- Create: `backend/src/controllers/studentGradeHistory.controller.ts`
- Create: `backend/src/routes/studentGradeHistory.routes.ts`
- Create: `backend/src/__tests__/studentGradeHistory.test.ts`
- Modify: `backend/src/app.ts`

- [ ] **Step 1: Write the failing test**

Create `backend/src/__tests__/studentGradeHistory.test.ts`:

```typescript
import { prisma } from '../lib/prisma';
import * as historyService from '../services/studentGradeHistory.service';

describe('StudentGradeLevelHistory Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findByStudent', () => {
    it('should return all history records for a student ordered by academicYear descending', async () => {
      const mock = [
        { historyId: 2, studentId: 1, academicYearId: 2, status: 'InProgress' },
        { historyId: 1, studentId: 1, academicYearId: 1, status: 'Promoted' },
      ];
      (prisma.studentGradeLevelHistory.findMany as jest.Mock).mockResolvedValue(mock);

      const result = await historyService.findByStudent(1);

      expect(result).toEqual(mock);
      expect(prisma.studentGradeLevelHistory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { studentId: 1 } })
      );
    });
  });

  describe('findCurrent', () => {
    it('should return the InProgress record for a student', async () => {
      const mock = { historyId: 1, studentId: 1, status: 'InProgress' };
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(mock);

      const result = await historyService.findCurrent(1);

      expect(result).toEqual(mock);
      expect(prisma.studentGradeLevelHistory.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ studentId: 1, status: 'InProgress' }),
        })
      );
    });
  });

  describe('create', () => {
    it('should create a history record with InProgress status', async () => {
      const mock = { historyId: 1, studentId: 1, sectionId: 1, academicYearId: 1, status: 'InProgress' };
      (prisma.studentGradeLevelHistory.create as jest.Mock).mockResolvedValue(mock);

      const result = await historyService.create({ studentId: 1, sectionId: 1, academicYearId: 1 });

      expect(result.status).toBe('InProgress');
      expect(prisma.studentGradeLevelHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ studentId: 1, sectionId: 1, status: 'InProgress' }),
        })
      );
    });
  });

  describe('updateStatus', () => {
    it('should update status to Promoted and set promotionDate', async () => {
      const updated = { historyId: 1, studentId: 1, status: 'Promoted', promotionDate: new Date() };
      (prisma.studentGradeLevelHistory.update as jest.Mock).mockResolvedValue(updated);

      const result = await historyService.updateStatus(1, 'Promoted');

      expect(result.status).toBe('Promoted');
      expect(prisma.studentGradeLevelHistory.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { historyId: 1 },
          data: expect.objectContaining({ status: 'Promoted', promotionDate: expect.any(Date) }),
        })
      );
    });

    it('should not set promotionDate when status is InProgress', async () => {
      const updated = { historyId: 1, studentId: 1, status: 'InProgress', promotionDate: null };
      (prisma.studentGradeLevelHistory.update as jest.Mock).mockResolvedValue(updated);

      await historyService.updateStatus(1, 'InProgress');

      expect(prisma.studentGradeLevelHistory.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'InProgress', promotionDate: null }),
        })
      );
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd backend && pnpm test --testPathPattern=studentGradeHistory
```

Expected: FAIL — "Cannot find module"

- [ ] **Step 3: Implement the service**

Create `backend/src/services/studentGradeHistory.service.ts`:

```typescript
import { prisma } from '../lib/prisma';
import { GradeLevelHistoryStatus } from '@prisma/client';

export interface CreateHistoryInput {
  studentId: number;
  sectionId: number;
  academicYearId: number;
}

const historyInclude = {
  section: {
    include: {
      gradeLevel: { include: { schoolLevel: true } },
      academicYear: true,
      tutor: { include: { user: { select: { firstName: true, lastName: true } } } },
    },
  },
  academicYear: true,
} as const;

export async function findByStudent(studentId: number) {
  return prisma.studentGradeLevelHistory.findMany({
    where: { studentId },
    include: historyInclude,
    orderBy: { academicYear: { startDate: 'desc' } },
  });
}

export async function findCurrent(studentId: number) {
  return prisma.studentGradeLevelHistory.findFirst({
    where: { studentId, status: 'InProgress' },
    include: historyInclude,
  });
}

export async function create(data: CreateHistoryInput) {
  return prisma.studentGradeLevelHistory.create({
    data: {
      studentId: data.studentId,
      sectionId: data.sectionId,
      academicYearId: data.academicYearId,
      status: 'InProgress',
    },
    include: historyInclude,
  });
}

export async function updateStatus(historyId: number, status: GradeLevelHistoryStatus) {
  const isTerminal = status !== 'InProgress';
  return prisma.studentGradeLevelHistory.update({
    where: { historyId },
    data: {
      status,
      promotionDate: isTerminal ? new Date() : null,
    },
    include: historyInclude,
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd backend && pnpm test --testPathPattern=studentGradeHistory
```

Expected: PASS

- [ ] **Step 5: Create controller**

Create `backend/src/controllers/studentGradeHistory.controller.ts`:

```typescript
import { Request, Response, NextFunction } from 'express';
import { GradeLevelHistoryStatus } from '@prisma/client';
import * as historyService from '../services/studentGradeHistory.service';

export async function getByStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = parseInt(req.params['studentId'] as string, 10);
    const data = await historyService.findByStudent(studentId);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getCurrentForStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = parseInt(req.params['studentId'] as string, 10);
    const data = await historyService.findCurrent(studentId);
    if (!data) { res.status(404).json({ message: 'No active grade level record found' }); return; }
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function createHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await historyService.create(req.body as historyService.CreateHistoryInput);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateHistoryStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const historyId = parseInt(req.params['id'] as string, 10);
    const { status } = req.body as { status: GradeLevelHistoryStatus };
    const data = await historyService.updateStatus(historyId, status);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 6: Create routes**

Create `backend/src/routes/studentGradeHistory.routes.ts`:

```typescript
import { Router, IRouter } from 'express';
import * as historyController from '../controllers/studentGradeHistory.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

// Nested under /api/students/:studentId/grade-history
router.get('/students/:studentId/grade-history', authenticate, historyController.getByStudent);
router.get('/students/:studentId/grade-history/current', authenticate, historyController.getCurrentForStudent);
router.post('/grade-history', authenticate, authorize('Administrator'), historyController.createHistory);
router.patch('/grade-history/:id/status', authenticate, authorize('Administrator'), historyController.updateHistoryStatus);

export default router;
```

- [ ] **Step 7: Register in `app.ts`**

Add import:
```typescript
import studentGradeHistoryRouter from './routes/studentGradeHistory.routes';
```

Add route:
```typescript
app.use('/api', studentGradeHistoryRouter);
```

- [ ] **Step 8: Commit**

```bash
git add backend/src/services/studentGradeHistory.service.ts backend/src/controllers/studentGradeHistory.controller.ts backend/src/routes/studentGradeHistory.routes.ts backend/src/__tests__/studentGradeHistory.test.ts backend/src/app.ts
git commit -m "feat: add student grade level history service, controller, and routes"
```

---

## Chunk 4: PeriodGrade API & Update Existing Services

### Task 11: PeriodGrade service, controller, and routes

**Files:**
- Create: `backend/src/services/periodGrade.service.ts`
- Create: `backend/src/controllers/periodGrade.controller.ts`
- Create: `backend/src/routes/periodGrade.routes.ts`
- Create: `backend/src/__tests__/periodGrade.test.ts`
- Modify: `backend/src/app.ts`

- [ ] **Step 1: Write the failing test**

Create `backend/src/__tests__/periodGrade.test.ts`:

```typescript
import { prisma } from '../lib/prisma';
import * as periodGradeService from '../services/periodGrade.service';

describe('PeriodGrade Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findByEnrollment', () => {
    it('should return all period grades for an enrollment ordered by term', async () => {
      const mock = [
        { periodGradeId: 1, enrollmentId: 1, termId: 1, numericGrade: '16.00' },
        { periodGradeId: 2, enrollmentId: 1, termId: 2, numericGrade: '14.00' },
      ];
      (prisma.periodGrade.findMany as jest.Mock).mockResolvedValue(mock);

      const result = await periodGradeService.findByEnrollment(1);

      expect(result).toEqual(mock);
      expect(prisma.periodGrade.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { enrollmentId: 1 } })
      );
    });
  });

  describe('upsert', () => {
    it('should create or update a period grade for enrollment + term', async () => {
      const mock = { periodGradeId: 1, enrollmentId: 1, termId: 1, numericGrade: '15.00', letterGrade: null };
      (prisma.periodGrade.upsert as jest.Mock).mockResolvedValue(mock);

      const result = await periodGradeService.upsert({ enrollmentId: 1, termId: 1, numericGrade: 15 });

      expect(result.numericGrade).toBe('15.00');
      expect(prisma.periodGrade.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { enrollmentId_termId: { enrollmentId: 1, termId: 1 } },
        })
      );
    });

    it('should reject numericGrade below 0', async () => {
      await expect(periodGradeService.upsert({ enrollmentId: 1, termId: 1, numericGrade: -1 }))
        .rejects.toThrow('numericGrade must be between 0 and 20');
    });

    it('should reject numericGrade above 20', async () => {
      await expect(periodGradeService.upsert({ enrollmentId: 1, termId: 1, numericGrade: 21 }))
        .rejects.toThrow('numericGrade must be between 0 and 20');
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd backend && pnpm test --testPathPattern=periodGrade
```

Expected: FAIL — "Cannot find module"

- [ ] **Step 3: Implement the service**

Create `backend/src/services/periodGrade.service.ts`:

```typescript
import { prisma } from '../lib/prisma';

export interface UpsertPeriodGradeInput {
  enrollmentId: number;
  termId: number;
  numericGrade: number;
  letterGrade?: string;
  notes?: string;
  gradedBy?: number;
}

const periodGradeInclude = {
  term: true,
  grader: { include: { user: { select: { firstName: true, lastName: true } } } },
} as const;

export async function findByEnrollment(enrollmentId: number) {
  return prisma.periodGrade.findMany({
    where: { enrollmentId },
    include: periodGradeInclude,
    orderBy: { term: { startDate: 'asc' } },
  });
}

export async function upsert(data: UpsertPeriodGradeInput) {
  if (data.numericGrade < 0 || data.numericGrade > 20) {
    throw new Error('numericGrade must be between 0 and 20');
  }

  return prisma.periodGrade.upsert({
    where: { enrollmentId_termId: { enrollmentId: data.enrollmentId, termId: data.termId } },
    create: {
      enrollmentId: data.enrollmentId,
      termId: data.termId,
      numericGrade: data.numericGrade,
      letterGrade: data.letterGrade ?? null,
      notes: data.notes ?? null,
      gradedBy: data.gradedBy ?? null,
    },
    update: {
      numericGrade: data.numericGrade,
      letterGrade: data.letterGrade ?? null,
      notes: data.notes ?? null,
      gradedBy: data.gradedBy ?? null,
    },
    include: periodGradeInclude,
  });
}

export async function remove(periodGradeId: number) {
  return prisma.periodGrade.delete({ where: { periodGradeId } });
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd backend && pnpm test --testPathPattern=periodGrade
```

Expected: PASS

- [ ] **Step 5: Create controller and routes**

Create `backend/src/controllers/periodGrade.controller.ts`:

```typescript
import { Request, Response, NextFunction } from 'express';
import * as periodGradeService from '../services/periodGrade.service';

export async function getByEnrollment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const enrollmentId = parseInt(req.params['enrollmentId'] as string, 10);
    const data = await periodGradeService.findByEnrollment(enrollmentId);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function upsertPeriodGrade(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const enrollmentId = parseInt(req.params['enrollmentId'] as string, 10);
    const body = req.body as Omit<periodGradeService.UpsertPeriodGradeInput, 'enrollmentId'>;
    const data = await periodGradeService.upsert({ ...body, enrollmentId });
    res.status(200).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function deletePeriodGrade(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    await periodGradeService.remove(id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
```

Create `backend/src/routes/periodGrade.routes.ts`:

```typescript
import { Router, IRouter } from 'express';
import * as periodGradeController from '../controllers/periodGrade.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/enrollments/:enrollmentId/period-grades', authenticate, periodGradeController.getByEnrollment);
router.put('/enrollments/:enrollmentId/period-grades', authenticate, authorize('Administrator', 'Teacher'), periodGradeController.upsertPeriodGrade);
router.delete('/period-grades/:id', authenticate, authorize('Administrator'), periodGradeController.deletePeriodGrade);

export default router;
```

- [ ] **Step 6: Register in `app.ts`**

Add import:
```typescript
import periodGradeRouter from './routes/periodGrade.routes';
```

Add route:
```typescript
app.use('/api', periodGradeRouter);
```

- [ ] **Step 7: Commit**

```bash
git add backend/src/services/periodGrade.service.ts backend/src/controllers/periodGrade.controller.ts backend/src/routes/periodGrade.routes.ts backend/src/__tests__/periodGrade.test.ts backend/src/app.ts
git commit -m "feat: add period grade service, controller, and routes"
```

---

### Task 12: Update Course service and controller

**Files:**
- Modify: `backend/src/services/course.service.ts`
- Modify: `backend/src/controllers/course.controller.ts`
- Modify: `backend/src/routes/course.routes.ts`

- [ ] **Step 1: Update `CreateCourseInput` and `UpdateCourseInput` interfaces**

Replace `gradeLevel?: string` and `department?: string` with:

```typescript
  schoolLevelId?: number;
  departmentId?: number;
```

- [ ] **Step 2: Update `courseSelect` to include new FK fields**

Replace `gradeLevel: true` and `department: true` with:

```typescript
  schoolLevelId: true,
  departmentId: true,
  schoolLevel: true,
  department: true,
```

- [ ] **Step 3: Update `findAll` filters**

Replace the `department` string filter with:

```typescript
export interface CourseFilters {
  status?: string;
  schoolLevelId?: number;
  departmentId?: number;
}
```

Update the `where` block:

```typescript
  if (filters?.schoolLevelId) where.schoolLevelId = filters.schoolLevelId;
  if (filters?.departmentId) where.departmentId = filters.departmentId;
```

- [ ] **Step 4: Update `create` and `update` data mappings**

In `create`, replace `gradeLevel` and `department` string fields with:

```typescript
      schoolLevelId: data.schoolLevelId ?? null,
      departmentId: data.departmentId ?? null,
```

Apply same change in `update`.

- [ ] **Step 5: Remove `findByDepartment` function** (now superseded by `findAll` filters)

- [ ] **Step 6: Update `course.routes.ts`**

Remove the `/department/:dept` route. Update query param handling in the controller to use `schoolLevelId` and `departmentId`.

- [ ] **Step 7: Run all tests**

```bash
cd backend && pnpm test
```

Expected: All tests pass.

- [ ] **Step 8: Commit**

```bash
git add backend/src/services/course.service.ts backend/src/controllers/course.controller.ts backend/src/routes/course.routes.ts
git commit -m "feat: update course service to use schoolLevelId and departmentId FKs"
```

---

### Task 13: Update Teacher service

**Files:**
- Modify: `backend/src/services/teacher.service.ts`

- [ ] **Step 1: Update `CreateTeacherInput` and `TeacherFilters`**

Replace `department?: string` with:

```typescript
  schoolLevelId?: number;
  departmentId?: number;
```

Update `TeacherFilters` similarly.

- [ ] **Step 2: Update `findAll` where clause**

Replace `if (department) where.department = ...` with:

```typescript
  if (filters.schoolLevelId) where.schoolLevelId = filters.schoolLevelId;
  if (filters.departmentId) where.departmentId = filters.departmentId;
```

- [ ] **Step 3: Update teacher `include` block to include `schoolLevel` and `department` relations**

In the findAll/findById includes, add:

```typescript
        schoolLevel: true,
        department: true,
```

- [ ] **Step 4: Update `create` and `update` data mappings**

Replace `department: data.department` with:

```typescript
      schoolLevelId: data.schoolLevelId ?? null,
      departmentId: data.departmentId ?? null,
```

- [ ] **Step 5: Run all tests**

```bash
cd backend && pnpm test
```

Expected: All tests pass.

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/teacher.service.ts
git commit -m "feat: update teacher service to use schoolLevelId and departmentId FKs"
```

---

### Task 14: Update Department service

**Files:**
- Modify: `backend/src/services/department.service.ts`

- [ ] **Step 1: Add `schoolLevelId` to create/update interfaces**

```typescript
  schoolLevelId?: number;
```

- [ ] **Step 2: Include `schoolLevel` in department queries**

Add to the include/select blocks:

```typescript
      schoolLevel: true,
```

- [ ] **Step 3: Update data mapping in create/update**

```typescript
      schoolLevelId: data.schoolLevelId ?? null,
```

- [ ] **Step 4: Run all tests**

```bash
cd backend && pnpm test
```

Expected: All tests pass.

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/department.service.ts
git commit -m "feat: update department service to include schoolLevelId"
```

---

### Task 15: Update Attendance service — remove classId

**Files:**
- Modify: `backend/src/services/attendance.service.ts`
- Modify: `backend/src/controllers/attendance.controller.ts`

- [ ] **Step 1: Remove `classId` from `CreateAttendanceInput` and `UpdateAttendanceInput` interfaces**

- [ ] **Step 2: Remove `classId` from all `prisma.attendance.create` and `prisma.attendance.update` data mappings**

- [ ] **Step 3: Remove `classId` from any `where` clauses and unique lookups that include it**

- [ ] **Step 4: Update the analytics service** — find any query that filters `attendance` by `classId` directly and update to go through `enrollment.classId` instead

```bash
cd backend && grep -n "classId" src/services/analytics.service.ts
```

If found, update those queries to use:

```typescript
where: { enrollment: { classId: termId } }
```

- [ ] **Step 5: Run all tests**

```bash
cd backend && pnpm test
```

Expected: All tests pass.

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/attendance.service.ts backend/src/controllers/attendance.controller.ts
git commit -m "feat: remove redundant classId from attendance"
```

---

### Task 16: Update Class service — add sectionId

**Files:**
- Modify: `backend/src/services/class.service.ts`
- Modify: `backend/src/controllers/class.controller.ts`

- [ ] **Step 1: Add `sectionId` to `CreateClassInput` and `UpdateClassInput`**

```typescript
  sectionId?: number;
```

- [ ] **Step 2: Update `create` and `update` data mappings**

```typescript
      sectionId: data.sectionId ?? null,
```

- [ ] **Step 3: Include section in class queries**

```typescript
      section: {
        include: { gradeLevel: { include: { schoolLevel: true } } },
      },
```

- [ ] **Step 4: Run all tests**

```bash
cd backend && pnpm test
```

Expected: All tests pass.

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/class.service.ts backend/src/controllers/class.controller.ts
git commit -m "feat: add sectionId to class service"
```

---

## Chunk 5: Frontend Updates

### Task 17: Update Course and Department forms

**Files:**
- Modify: `frontend/src/app/(dashboard)/courses/` (list/form pages)
- Modify: `frontend/src/app/(dashboard)/settings/` or wherever departments are managed

- [ ] **Step 1: Add `schoolLevelId` and `departmentId` selectors to the course create/edit form**

Replace the plain text `department` input with a `<select>` that fetches from `GET /api/school-levels` (for `schoolLevelId`) and `GET /api/departments` (for `departmentId`, optionally filtered by selected school level).

- [ ] **Step 2: Update the Yup schema for the course form**

Replace:

```typescript
  department: yup.string().optional()
```

With:

```typescript
  schoolLevelId: yup.number().nullable().optional(),
  departmentId: yup.number().nullable().optional(),
```

- [ ] **Step 3: Update the axios POST/PUT call payload** to send `schoolLevelId` and `departmentId` instead of `department` and `gradeLevel`.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/app/\(dashboard\)/courses/
git commit -m "feat: update course form to use schoolLevelId and departmentId selectors"
```

---

### Task 18: Update Teacher form

**Files:**
- Modify: `frontend/src/app/(dashboard)/teachers/` (add/edit form)

- [ ] **Step 1: Replace the plain `department` text input** with a `schoolLevelId` select (from `GET /api/school-levels`) and a `departmentId` select (from `GET /api/departments?schoolLevelId=X`).

- [ ] **Step 2: Update Yup schema** — replace `department: yup.string()` with `schoolLevelId: yup.number()` and `departmentId: yup.number().nullable().optional()`.

- [ ] **Step 3: Update the axios payload** accordingly.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/app/\(dashboard\)/teachers/
git commit -m "feat: update teacher form to use schoolLevelId and departmentId selectors"
```

---

### Task 19: Add Sections management page

**Files:**
- Create: `frontend/src/app/(dashboard)/sections/page.tsx`
- Create: `frontend/src/app/(dashboard)/sections/[id]/page.tsx`

- [ ] **Step 1: Create sections list page**

Display sections in a table grouped by school level and grade level. Each row shows: GradeLevel, Section name, Tutor name, and student count. Fetch from `GET /api/sections?academicYearId=<current>`.

- [ ] **Step 2: Create section detail page**

Show section details, tutor assignment, and list of students (via student grade history). Link to assign/change tutor via `PUT /api/sections/:id`.

- [ ] **Step 3: Add sidebar navigation link**

Add "Sections" to the sidebar navigation under academics.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/app/\(dashboard\)/sections/
git commit -m "feat: add sections management page"
```

---

### Task 20: Add student grade history tab to student detail

**Files:**
- Modify: `frontend/src/app/(dashboard)/students/[id]/page.tsx`

- [ ] **Step 1: Add a "Academic History" tab** to the student detail page.

- [ ] **Step 2: Fetch and display** the student's grade level history from `GET /api/students/:id/grade-history`. Show: Academic year, School level, Grade level, Section, Tutor, and Status (InProgress / Promoted / Retained).

- [ ] **Step 3: Add a "Period Grades" section** within each enrollment. Fetch from `GET /api/enrollments/:id/period-grades`. Display in a table: Term, Numeric grade, Letter grade.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/app/\(dashboard\)/students/
git commit -m "feat: add academic history and period grades to student detail page"
```

---

## Final Verification

- [ ] **Run full backend test suite**

```bash
cd backend && pnpm test
```

Expected: All tests pass.

- [ ] **Run frontend typecheck**

```bash
cd frontend && pnpm build
```

Expected: No TypeScript errors.

- [ ] **Verify seed runs cleanly on a fresh DB**

```bash
cd backend && pnpm prisma migrate reset --force
```

Expected: Migrations applied and seed completes without errors.

- [ ] **Create final commit**

```bash
git add -A
git commit -m "feat: complete schema relations redesign for Peru school system"
```
