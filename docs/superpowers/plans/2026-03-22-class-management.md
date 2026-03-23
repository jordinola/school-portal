# Class Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `Class.termId` with `Class.academicYearId` in the database and build a dedicated `/classes` admin UI for creating and managing class assignments.

**Architecture:** Prisma schema migration swaps the FK on `classes`; three backend services are updated; a new Next.js page + modal handle CRUD. All existing grades, attendance, and enrollment features continue to work unchanged.

**Tech Stack:** Prisma 7, Express 5, TypeScript strict, Next.js 16 App Router, Tailwind CSS v4, react-i18next, Jest (backend tests).

---

## File Map

**Create:**
- `backend/prisma/migrations/<timestamp>_class_academic_year/migration.sql`
- `frontend/src/types/class.ts`
- `frontend/src/app/(dashboard)/classes/page.tsx`
- `frontend/src/app/(dashboard)/classes/ClassModal.tsx`
- `frontend/public/locales/en/classes.json`
- `frontend/public/locales/es/classes.json`
- `frontend/public/locales/fr/classes.json`

**Modify:**
- `backend/prisma/schema.prisma` — Class model, AcademicYear, Term
- `backend/src/services/class.service.ts` — swap termId → academicYearId throughout
- `backend/src/controllers/class.controller.ts` — parse academicYearId query param
- `backend/src/services/attendance.service.ts` — date-range filter in `getStudentAttendanceReport`
- `backend/src/services/analytics.service.ts` — date-range filter in `getAttendanceSummary`
- `backend/src/__tests__/class.test.ts` — update mocks + add create/findAll tests
- `backend/src/__tests__/scheduleSlot.test.ts` — mockClass: termId → academicYearId
- `backend/src/__tests__/analytics.test.ts` — update attendance summary assertion
- `frontend/src/types/course.ts` — ClassSection: term → academicYear
- `frontend/src/components/layout/Sidebar.tsx` — add Classes nav link
- `frontend/public/locales/en/nav.json` — add "classes" key
- `frontend/public/locales/es/nav.json` — add "classes" key
- `frontend/public/locales/fr/nav.json` — add "classes" key

---

### Task 1: Update Prisma schema

**Files:**
- Modify: `backend/prisma/schema.prisma`

- [ ] **Step 1: Update the `Class` model**

In `backend/prisma/schema.prisma`, replace the entire `Class` model (currently around line 502) with:

```prisma
model Class {
  classId           Int    @id @default(autoincrement()) @map("class_id")
  academicYearId    Int    @map("academic_year_id")
  courseId          Int    @map("course_id")
  teacherId         Int    @map("teacher_id")
  className         String @map("class_name") @db.VarChar(100)
  maxCapacity       Int?   @map("max_capacity")
  currentEnrollment Int    @default(0) @map("current_enrollment")
  sectionId         Int    @map("section_id")

  academicYear  AcademicYear   @relation(fields: [academicYearId], references: [academicYearId], onDelete: Restrict)
  course        Course         @relation(fields: [courseId], references: [courseId], onDelete: Cascade)
  teacher       Teacher        @relation(fields: [teacherId], references: [teacherId], onDelete: Cascade)
  enrollments   Enrollment[]
  assignments   Assignment[]
  materials     CourseMaterial[]
  announcements Announcement[]
  section       Section        @relation(fields: [sectionId], references: [sectionId], onDelete: Restrict)
  scheduleSlots ScheduleSlot[]

  @@unique([courseId, sectionId, academicYearId])
  @@map("classes")
}
```

- [ ] **Step 2: Update `AcademicYear` model — add inverse relation**

In the `AcademicYear` model (around line 381), add `classes Class[]` to its relations block:

```prisma
model AcademicYear {
  academicYearId Int                @id @default(autoincrement()) @map("academic_year_id")
  yearName       String             @unique @map("year_name") @db.VarChar(20)
  startDate      DateTime           @map("start_date") @db.Date
  endDate        DateTime           @map("end_date") @db.Date
  isCurrent      Boolean            @default(false) @map("is_current")
  status         AcademicYearStatus @default(Planned) @map("status")

  terms            Term[]
  sections         Section[]
  studentHistories StudentGradeLevelHistory[]
  classes          Class[]

  @@map("academic_years")
}
```

- [ ] **Step 3: Update `Term` model — remove stale inverse relation**

In the `Term` model (around line 396), remove the line `classes Class[]`:

```prisma
model Term {
  termId         Int      @id @default(autoincrement()) @map("term_id")
  academicYearId Int      @map("academic_year_id")
  termName       String   @map("term_name") @db.VarChar(50)
  startDate      DateTime @map("start_date") @db.Date
  endDate        DateTime @map("end_date") @db.Date
  isCurrent      Boolean  @default(false) @map("is_current")

  academicYear AcademicYear @relation(fields: [academicYearId], references: [academicYearId], onDelete: Cascade)
  periodGrades PeriodGrade[]

  @@map("terms")
}
```

- [ ] **Step 4: Generate the migration**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal/backend
pnpm prisma migrate dev --name class_academic_year --create-only
```

Expected: Prisma creates a new file at `prisma/migrations/<timestamp>_class_academic_year/migration.sql`.

- [ ] **Step 5: Edit the generated migration SQL**

Open the generated `migration.sql`. Replace its contents with the safe multi-step migration below (which adds the preflight guard before applying NOT NULL):

```sql
-- Step 1: add nullable column
ALTER TABLE "classes" ADD COLUMN "academic_year_id" INTEGER;

-- Step 2: populate from term → academic year join
UPDATE "classes"
  SET "academic_year_id" = (
    SELECT "academic_year_id" FROM "terms"
    WHERE "terms"."term_id" = "classes"."term_id"
  );

-- Step 3: pre-flight guard — abort if any row could not be mapped
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "classes" WHERE "academic_year_id" IS NULL) THEN
    RAISE EXCEPTION 'Migration aborted: some classes have orphaned term_id with no matching academic_year';
  END IF;
END $$;

-- Step 4: apply NOT NULL
ALTER TABLE "classes" ALTER COLUMN "academic_year_id" SET NOT NULL;

-- Step 5: foreign key constraint
ALTER TABLE "classes"
  ADD CONSTRAINT "classes_academic_year_id_fkey"
  FOREIGN KEY ("academic_year_id")
  REFERENCES "academic_years"("academic_year_id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- Step 6: unique index
CREATE UNIQUE INDEX "classes_course_id_section_id_academic_year_id_key"
  ON "classes"("course_id", "section_id", "academic_year_id");

-- Step 7: drop old FK constraint and column
ALTER TABLE "classes" DROP CONSTRAINT IF EXISTS "classes_term_id_fkey";
ALTER TABLE "classes" DROP COLUMN "term_id";
```

- [ ] **Step 6: Apply the migration**

```bash
pnpm prisma migrate dev
```

Expected: Migration applied. Prisma client regenerated.

- [ ] **Step 7: Verify schema compiles**

```bash
pnpm prisma validate
```

Expected: `The schema at ... is valid`.

- [ ] **Step 8: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add backend/prisma/schema.prisma backend/prisma/migrations/
git commit -m "feat(db): replace Class.termId with academicYearId, add unique(course,section,year)"
```

---

### Task 2: Update class service and controller

**Files:**
- Modify: `backend/src/services/class.service.ts`
- Modify: `backend/src/controllers/class.controller.ts`

- [ ] **Step 1: Write failing tests for the service changes**

In `backend/src/__tests__/class.test.ts`, add tests verifying the new interface. Replace the full file content with:

```ts
import { prisma } from '../lib/prisma';
import * as classService from '../services/class.service';

const mockClass = {
  classId: 1,
  academicYearId: 2,
  courseId: 3,
  teacherId: 4,
  sectionId: 5,
  className: 'Math 5A',
  maxCapacity: 30,
  currentEnrollment: 0,
};

describe('Class Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('remove', () => {
    it('should reject deletion when enrollments exist', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(3);

      await expect(classService.remove(1)).rejects.toMatchObject({ statusCode: 422 });
    });

    it('should reject deletion when class does not exist', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(classService.remove(1)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('should delete when no enrollments exist', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(0);
      (prisma.class.delete as jest.Mock).mockResolvedValue(mockClass);

      await expect(classService.remove(1)).resolves.toBeDefined();
    });
  });

  describe('findAll', () => {
    it('should filter by academicYearId', async () => {
      (prisma.class.findMany as jest.Mock).mockResolvedValue([mockClass]);

      await classService.findAll({ academicYearId: 2 });

      expect(prisma.class.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ academicYearId: 2 }),
        })
      );
    });

    it('should not filter by termId (removed field)', async () => {
      (prisma.class.findMany as jest.Mock).mockResolvedValue([]);

      await classService.findAll({});

      const [args] = (prisma.class.findMany as jest.Mock).mock.calls[0];
      expect(args.where).not.toHaveProperty('termId');
    });
  });
});
```

- [ ] **Step 2: Run tests — expect failures**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal/backend
pnpm test -- --testPathPattern=class.test
```

Expected: FAIL — `findAll` tests fail because service still uses `termId`.

- [ ] **Step 3: Update class service**

Replace `backend/src/services/class.service.ts` with:

```ts
import { prisma } from '../lib/prisma';

function makeError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode: number };
  err.statusCode = statusCode;
  return err;
}

export interface CreateClassInput {
  courseId: number;
  academicYearId: number;
  teacherId: number;
  className: string;
  sectionId: number;
  maxCapacity?: number;
}

export interface UpdateClassInput {
  courseId?: number;
  academicYearId?: number;
  teacherId?: number;
  className?: string;
  sectionId?: number;
  maxCapacity?: number;
}

export interface ClassFilters {
  academicYearId?: number;
  teacherId?: number;
  courseId?: number;
  sectionId?: number;
}

const classInclude = {
  course: true,
  academicYear: true,
  teacher: {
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
  section: {
    include: { gradeLevel: { include: { schoolLevel: true } } },
  },
  _count: { select: { enrollments: true } },
} as const;

export async function findAll(filters?: ClassFilters) {
  const where: {
    academicYearId?: number;
    teacherId?: number;
    courseId?: number;
    sectionId?: number;
  } = {};

  if (filters?.academicYearId) where.academicYearId = filters.academicYearId;
  if (filters?.teacherId) where.teacherId = filters.teacherId;
  if (filters?.courseId) where.courseId = filters.courseId;
  if (filters?.sectionId) where.sectionId = filters.sectionId;

  return prisma.class.findMany({ where, include: classInclude });
}

export async function findById(id: number) {
  return prisma.class.findUnique({
    where: { classId: id },
    include: classInclude,
  });
}

export async function findByTeacher(teacherId: number) {
  return prisma.class.findMany({
    where: { teacherId },
    include: {
      course: true,
      academicYear: true,
    },
  });
}

export async function getStudents(classId: number) {
  return prisma.enrollment.findMany({
    where: { classId, status: 'Enrolled' },
    include: {
      student: {
        include: {
          user: {
            select: {
              userId: true,
              firstName: true,
              lastName: true,
              email: true,
              phoneNumber: true,
              profilePictureUrl: true,
            },
          },
        },
      },
    },
  });
}

export async function create(data: CreateClassInput) {
  return prisma.class.create({
    data: {
      courseId: data.courseId,
      academicYearId: data.academicYearId,
      teacherId: data.teacherId,
      className: data.className,
      sectionId: data.sectionId,
      maxCapacity: data.maxCapacity,
      currentEnrollment: 0,
    },
    include: classInclude,
  });
}

export async function update(id: number, data: UpdateClassInput) {
  return prisma.class.update({
    where: { classId: id },
    data: {
      courseId: data.courseId,
      academicYearId: data.academicYearId,
      teacherId: data.teacherId,
      className: data.className,
      sectionId: data.sectionId,
      maxCapacity: data.maxCapacity,
    },
    include: classInclude,
  });
}

export async function remove(id: number) {
  const cls = await prisma.class.findUnique({ where: { classId: id } });
  if (!cls) throw makeError('Class not found', 404);

  const enrollmentCount = await prisma.enrollment.count({ where: { classId: id } });
  if (enrollmentCount > 0) {
    throw makeError(
      `Cannot delete class: ${enrollmentCount} enrollment record(s) exist.`,
      422
    );
  }

  return prisma.class.delete({ where: { classId: id } });
}
```

- [ ] **Step 4: Update class controller**

In `backend/src/controllers/class.controller.ts`, update `getAll` to parse `academicYearId` instead of `termId`:

```ts
export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filters: classService.ClassFilters = {
      academicYearId: req.query['academicYearId'] ? parseInt(req.query['academicYearId'] as string, 10) : undefined,
      teacherId: req.query['teacherId'] ? parseInt(req.query['teacherId'] as string, 10) : undefined,
      courseId: req.query['courseId'] ? parseInt(req.query['courseId'] as string, 10) : undefined,
      sectionId: req.query['sectionId'] ? parseInt(req.query['sectionId'] as string, 10) : undefined,
    };
    const classes = await classService.findAll(filters);
    res.json({ data: classes });
  } catch (error: unknown) {
    next(error);
  }
}
```

Also add 409 handling to `createClass` for the unique constraint violation:

```ts
export async function createClass(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const cls = await classService.create(req.body as classService.CreateClassInput);
    res.status(201).json({ data: cls });
  } catch (error: unknown) {
    const e = error as { code?: string; statusCode?: number; message?: string };
    if (e.code === 'P2002') {
      res.status(409).json({ error: 'A class for this course and section already exists in this academic year' });
      return;
    }
    next(error);
  }
}
```

- [ ] **Step 5: Run tests — expect pass**

```bash
pnpm test -- --testPathPattern=class.test
```

Expected: PASS — all 5 tests green.

- [ ] **Step 6: Run full backend test suite**

```bash
pnpm test
```

Expected: All tests pass (some may fail due to TypeScript build — that's fine, fix in later tasks).

- [ ] **Step 7: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add backend/src/services/class.service.ts backend/src/controllers/class.controller.ts backend/src/__tests__/class.test.ts
git commit -m "feat(backend): replace termId with academicYearId in class service and controller"
```

---

### Task 3: Fix attendance and analytics services

**Files:**
- Modify: `backend/src/services/attendance.service.ts`
- Modify: `backend/src/services/analytics.service.ts`
- Modify: `backend/src/__tests__/analytics.test.ts`

- [ ] **Step 1: Write failing test for analytics**

In `backend/src/__tests__/analytics.test.ts`, find the existing `getAttendanceSummary` test (around line 168) and replace the assertion block to expect date-range filtering instead of `class.termId`:

```ts
// Find the test: 'should scope attendance counts to the current term'
// Replace the assertion:
const calls = (prisma.attendance.count as jest.Mock).mock.calls;
for (const [args] of calls) {
  expect(args).toEqual(
    expect.objectContaining({
      where: expect.objectContaining({
        attendanceDate: expect.objectContaining({
          gte: mockTerm.startDate,
          lte: mockTerm.endDate,
        }),
      }),
    })
  );
}
```

Also add a test for the null-term case (no current term → zeroes):

```ts
it('should return zero counts when no current term exists', async () => {
  (prisma.term.findFirst as jest.Mock).mockResolvedValue(null);

  const result = await analyticsService.getAttendanceSummary();

  expect(result.totalRecords).toBe(0);
  expect(result.presentCount).toBe(0);
  // prisma.attendance.count should NOT have been called
  expect(prisma.attendance.count).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Run the analytics tests — expect failures**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal/backend
pnpm test -- --testPathPattern=analytics.test
```

Expected: FAIL — assertions reference old `class.termId` shape.

- [ ] **Step 3: Update `analytics.service.ts`**

Find `getAttendanceSummary()` (around line 121) and replace it:

```ts
export async function getAttendanceSummary(): Promise<AttendanceSummary> {
  const currentTerm = await prisma.term.findFirst({ where: { isCurrent: true } });

  // No active term → return zeroes rather than querying all-time records
  if (!currentTerm) {
    return { totalRecords: 0, presentCount: 0, absentCount: 0, lateCount: 0, excusedCount: 0, attendanceRate: 0 };
  }

  const baseWhere = {
    attendanceDate: { gte: currentTerm.startDate, lte: currentTerm.endDate },
  };

  const [totalRecords, presentCount, absentCount, lateCount, excusedCount] = await Promise.all([
    prisma.attendance.count({ where: baseWhere }),
    prisma.attendance.count({ where: { ...baseWhere, status: AttendanceStatus.Present } }),
    prisma.attendance.count({ where: { ...baseWhere, status: AttendanceStatus.Absent } }),
    prisma.attendance.count({ where: { ...baseWhere, status: AttendanceStatus.Late } }),
    prisma.attendance.count({ where: { ...baseWhere, status: AttendanceStatus.Excused } }),
  ]);

  const attendanceRate =
    totalRecords > 0
      ? Math.round(((presentCount + lateCount) / totalRecords) * 10000) / 100
      : 0;

  return { totalRecords, presentCount, absentCount, lateCount, excusedCount, attendanceRate };
}
```

- [ ] **Step 4: Update `attendance.service.ts`**

Find `getStudentAttendanceReport` (around line 161) and replace:

```ts
export async function getStudentAttendanceReport(studentId: number, termId: number) {
  const term = await prisma.term.findUnique({ where: { termId } });
  if (!term) {
    const err = new Error('Term not found') as Error & { statusCode: number };
    err.statusCode = 404;
    throw err;
  }

  const records = await prisma.attendance.findMany({
    where: {
      enrollment: { studentId },
      attendanceDate: { gte: term.startDate, lte: term.endDate },
    },
    include: {
      enrollment: {
        include: {
          class: { include: { course: { select: { courseName: true, courseCode: true } } } },
        },
      },
    },
    orderBy: { attendanceDate: 'desc' },
  });

  const total = records.length;
  const present = records.filter((r) => ['Present', 'Late'].includes(r.status)).length;
  const absent = records.filter((r) => r.status === 'Absent').length;
  const excused = records.filter((r) => r.status === 'Excused').length;
  const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

  return { studentId, total, present, absent, excused, percentage, records };
}
```

- [ ] **Step 5: Run analytics tests — expect pass**

```bash
pnpm test -- --testPathPattern=analytics.test
```

Expected: PASS.

- [ ] **Step 6: Run full test suite**

```bash
pnpm test
```

Expected: All tests pass.

- [ ] **Step 7: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add backend/src/services/attendance.service.ts backend/src/services/analytics.service.ts backend/src/__tests__/analytics.test.ts
git commit -m "feat(backend): switch attendance term-filtering to date-range (remove class.termId dependency)"
```

---

### Task 4: Fix scheduleSlot tests

**Files:**
- Modify: `backend/src/__tests__/scheduleSlot.test.ts`

- [ ] **Step 1: Update mockClass**

In `backend/src/__tests__/scheduleSlot.test.ts`, change `termId: 10` to `academicYearId: 2` in `mockClass` (line 6):

```ts
const mockClass = {
  classId: 1,
  academicYearId: 2,   // was: termId: 10
  teacherId: 5,
  sectionId: 3,
  section: {
    gradeLevel: {
      schoolLevel: {
        recessStartTime: '10:00',
        recessEndTime: '10:30',
        recess2StartTime: null,
        recess2EndTime: null,
      },
    },
  },
};
```

- [ ] **Step 2: Run scheduleSlot tests**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal/backend
pnpm test -- --testPathPattern=scheduleSlot.test
```

Expected: PASS — all scheduleSlot tests green.

- [ ] **Step 3: Run full test suite**

```bash
pnpm test
```

Expected: 160+ tests pass.

- [ ] **Step 4: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add backend/src/__tests__/scheduleSlot.test.ts
git commit -m "test(backend): update scheduleSlot mock class — termId → academicYearId"
```

---

### Task 5: Frontend types and i18n

**Files:**
- Create: `frontend/src/types/class.ts`
- Modify: `frontend/src/types/course.ts`
- Modify: `frontend/public/locales/en/nav.json`
- Modify: `frontend/public/locales/es/nav.json`
- Modify: `frontend/public/locales/fr/nav.json`
- Create: `frontend/public/locales/en/classes.json`
- Create: `frontend/public/locales/es/classes.json`
- Create: `frontend/public/locales/fr/classes.json`

- [ ] **Step 1: Create `frontend/src/types/class.ts`**

```ts
export interface ClassRecord {
  classId: number;
  className: string;
  academicYearId: number;
  academicYear: { academicYearId: number; yearName: string };
  course: { courseId: number; courseName: string; courseCode: string };
  teacher: {
    teacherId: number;
    user: { firstName: string; lastName: string };
  };
  section: {
    sectionId: number;
    sectionName: string;
    gradeLevel: { gradeLevelId: number; levelName: string };
  };
  maxCapacity: number | null;
  currentEnrollment: number;
  _count: { enrollments: number };
}
```

Note: named `ClassRecord` (not `Class`) to avoid collision with the built-in JavaScript `Class` concept in some tooling.

- [ ] **Step 2: Update `frontend/src/types/course.ts` — fix ClassSection**

Replace the `Term` interface and `ClassSection.term` field:

```ts
// Remove the Term interface entirely (it was only used by ClassSection.term)
// Replace ClassSection with:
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
  academicYearId: number;
  academicYear: { academicYearId: number; yearName: string };
  course: Course;
  teacher: Teacher;
}
```

- [ ] **Step 3: Add nav.json keys**

In `frontend/public/locales/en/nav.json`, add after `"courses"`:
```json
"classes": "Classes",
```

In `frontend/public/locales/es/nav.json`, add after `"courses"`:
```json
"classes": "Clases",
```

In `frontend/public/locales/fr/nav.json`, add after `"courses"`:
```json
"classes": "Classes",
```

- [ ] **Step 4: Create `frontend/public/locales/en/classes.json`**

```json
{
  "title": "Classes",
  "addClass": "Add Class",
  "editClass": "Edit Class",
  "deleteClass": "Delete Class",
  "course": "Course",
  "teacher": "Teacher",
  "gradeLevel": "Grade Level",
  "section": "Section",
  "className": "Class Name",
  "maxCapacity": "Max Capacity",
  "enrolled": "Enrolled",
  "academicYear": "Academic Year",
  "saving": "Saving...",
  "save": "Save",
  "cancel": "Cancel",
  "deleteConfirm": "Delete this class? This cannot be undone.",
  "deleteBlocked": "Cannot delete: this class has enrolled students.",
  "noClasses": "No classes found for this academic year.",
  "selectGradeLevel": "Select grade level",
  "selectSection": "Select section",
  "selectCourse": "Select course",
  "selectTeacher": "Select teacher",
  "saveSuccess": "Class saved",
  "saveError": "Failed to save class",
  "deleteSuccess": "Class deleted",
  "deleteError": "Failed to delete class",
  "duplicateError": "A class for this course and section already exists this year"
}
```

- [ ] **Step 5: Create `frontend/public/locales/es/classes.json`**

```json
{
  "title": "Clases",
  "addClass": "Agregar Clase",
  "editClass": "Editar Clase",
  "deleteClass": "Eliminar Clase",
  "course": "Materia",
  "teacher": "Docente",
  "gradeLevel": "Nivel de Grado",
  "section": "Sección",
  "className": "Nombre de la Clase",
  "maxCapacity": "Capacidad Máxima",
  "enrolled": "Matriculados",
  "academicYear": "Año Académico",
  "saving": "Guardando...",
  "save": "Guardar",
  "cancel": "Cancelar",
  "deleteConfirm": "¿Eliminar esta clase? No se puede deshacer.",
  "deleteBlocked": "No se puede eliminar: esta clase tiene estudiantes matriculados.",
  "noClasses": "No se encontraron clases para este año académico.",
  "selectGradeLevel": "Selecciona un nivel",
  "selectSection": "Selecciona una sección",
  "selectCourse": "Selecciona una materia",
  "selectTeacher": "Selecciona un docente",
  "saveSuccess": "Clase guardada",
  "saveError": "Error al guardar la clase",
  "deleteSuccess": "Clase eliminada",
  "deleteError": "Error al eliminar la clase",
  "duplicateError": "Ya existe una clase para esta materia y sección en este año"
}
```

- [ ] **Step 6: Create `frontend/public/locales/fr/classes.json`**

```json
{
  "title": "Classes",
  "addClass": "Ajouter une classe",
  "editClass": "Modifier la classe",
  "deleteClass": "Supprimer la classe",
  "course": "Matière",
  "teacher": "Enseignant",
  "gradeLevel": "Niveau",
  "section": "Section",
  "className": "Nom de la classe",
  "maxCapacity": "Capacité maximale",
  "enrolled": "Inscrits",
  "academicYear": "Année scolaire",
  "saving": "Enregistrement...",
  "save": "Enregistrer",
  "cancel": "Annuler",
  "deleteConfirm": "Supprimer cette classe ? Cette action est irréversible.",
  "deleteBlocked": "Impossible de supprimer : cette classe a des élèves inscrits.",
  "noClasses": "Aucune classe trouvée pour cette année scolaire.",
  "selectGradeLevel": "Sélectionner un niveau",
  "selectSection": "Sélectionner une section",
  "selectCourse": "Sélectionner une matière",
  "selectTeacher": "Sélectionner un enseignant",
  "saveSuccess": "Classe enregistrée",
  "saveError": "Erreur lors de l'enregistrement",
  "deleteSuccess": "Classe supprimée",
  "deleteError": "Erreur lors de la suppression",
  "duplicateError": "Une classe pour cette matière et cette section existe déjà cette année"
}
```

- [ ] **Step 7: TypeScript check**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal/frontend
pnpm tsc --noEmit 2>&1 | head -30
```

Expected: No errors (or only pre-existing errors unrelated to `ClassSection`).

- [ ] **Step 8: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add frontend/src/types/class.ts frontend/src/types/course.ts \
  "frontend/public/locales/en/nav.json" "frontend/public/locales/es/nav.json" "frontend/public/locales/fr/nav.json" \
  "frontend/public/locales/en/classes.json" "frontend/public/locales/es/classes.json" "frontend/public/locales/fr/classes.json"
git commit -m "feat(frontend): add Class type, update ClassSection, add classes i18n"
```

---

### Task 6: Sidebar nav link

**Files:**
- Modify: `frontend/src/components/layout/Sidebar.tsx`

- [ ] **Step 1: Add Classes link**

In `frontend/src/components/layout/Sidebar.tsx`, find the nav items array (around line 12). Insert the Classes link between Courses and Schedule:

```ts
{ href: "/courses", label: t('courses'), icon: "📚" },
{ href: "/classes", label: t('classes'), icon: "📋" },  // ← add this line
{ href: "/departments", label: t('departments'), icon: "🏛️" },
```

- [ ] **Step 2: TypeScript check**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal/frontend
pnpm tsc --noEmit 2>&1 | head -10
```

Expected: No new errors.

- [ ] **Step 3: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add "frontend/src/components/layout/Sidebar.tsx"
git commit -m "feat(frontend): add Classes link to sidebar navigation"
```

---

### Task 7: ClassModal component

**Files:**
- Create: `frontend/src/app/(dashboard)/classes/ClassModal.tsx`

- [ ] **Step 1: Create the modal**

Create `frontend/src/app/(dashboard)/classes/ClassModal.tsx`:

```tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import type { ClassRecord } from '@/types/class';

interface GradeLevel { gradeLevelId: number; levelName: string }
interface Section { sectionId: number; sectionName: string }
interface Course { courseId: number; courseName: string; courseCode: string }
interface Teacher { teacherId: number; user: { firstName: string; lastName: string } }

interface Props {
  academicYearId: number;
  editTarget?: ClassRecord | null;
  onSuccess: () => void;
  onClose: () => void;
}

export default function ClassModal({ academicYearId, editTarget, onSuccess, onClose }: Props) {
  const { t } = useTranslation('classes');
  const isEdit = !!editTarget;

  const [gradeLevels, setGradeLevels] = useState<GradeLevel[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  const [selectedGl, setSelectedGl] = useState<number | ''>(
    editTarget?.section.gradeLevel.gradeLevelId ?? ''
  );
  const [sectionId, setSectionId] = useState<number | ''>(editTarget?.section.sectionId ?? '');
  const [courseId, setCourseId] = useState<number | ''>(editTarget?.course.courseId ?? '');
  const [teacherId, setTeacherId] = useState<number | ''>(editTarget?.teacher.teacherId ?? '');
  const [className, setClassName] = useState(editTarget?.className ?? '');
  const [maxCapacity, setMaxCapacity] = useState<string>(
    editTarget?.maxCapacity != null ? String(editTarget.maxCapacity) : ''
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load reference data on mount
  useEffect(() => {
    Promise.all([
      apiClient.get<{ data: GradeLevel[] }>('/api/grade-levels'),
      apiClient.get<{ data: Course[] }>('/api/courses'),
      apiClient.get<{ data: Teacher[] }>('/api/teachers'),
    ]).then(([glRes, courseRes, teacherRes]) => {
      setGradeLevels(glRes.data.data);
      setCourses(courseRes.data.data);
      setTeachers(teacherRes.data.data);
    }).catch(() => {});
  }, []);

  // Load sections when grade level changes
  useEffect(() => {
    if (!selectedGl) { setSections([]); setSectionId(''); return; }
    apiClient
      .get<{ data: Section[] }>(`/api/sections?gradeLevelId=${selectedGl}&academicYearId=${academicYearId}`)
      .then((res) => setSections(res.data.data))
      .catch(() => setSections([]));
  }, [selectedGl, academicYearId]);

  // Auto-suggest class name when course and section are both selected
  useEffect(() => {
    if (isEdit) return; // don't overwrite when editing
    const course = courses.find((c) => c.courseId === courseId);
    const section = sections.find((s) => s.sectionId === sectionId);
    if (course && section) {
      setClassName(`${course.courseName} - ${section.sectionName}`);
    }
  }, [courseId, sectionId, courses, sections, isEdit]);

  const handleSave = useCallback(async () => {
    if (!courseId || !sectionId || !teacherId || !className) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        courseId: Number(courseId),
        sectionId: Number(sectionId),
        teacherId: Number(teacherId),
        academicYearId,
        className,
        maxCapacity: maxCapacity ? Number(maxCapacity) : null,
      };
      if (isEdit) {
        await apiClient.put(`/api/classes/${editTarget!.classId}`, payload);
      } else {
        await apiClient.post('/api/classes', payload);
      }
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string }; status?: number } };
      if (e.response?.status === 409) {
        setError(t('duplicateError'));
      } else {
        setError(t('saveError'));
      }
    } finally {
      setSaving(false);
    }
  }, [courseId, sectionId, teacherId, className, maxCapacity, academicYearId, isEdit, editTarget, onSuccess, onClose, t]);

  const canSave = !!courseId && !!sectionId && !!teacherId && !!className;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-4">
        <h2 className="text-base font-semibold">
          {isEdit ? t('editClass') : t('addClass')}
        </h2>

        {/* Course */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('course')}</label>
          <select
            value={courseId}
            onChange={(e) => setCourseId(Number(e.target.value) || '')}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">{t('selectCourse')}</option>
            {courses.map((c) => (
              <option key={c.courseId} value={c.courseId}>
                {c.courseName} ({c.courseCode})
              </option>
            ))}
          </select>
        </div>

        {/* Grade Level → Section (cascading) */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('gradeLevel')}</label>
            <select
              value={selectedGl}
              onChange={(e) => { setSelectedGl(Number(e.target.value) || ''); setSectionId(''); }}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">{t('selectGradeLevel')}</option>
              {gradeLevels.map((gl) => (
                <option key={gl.gradeLevelId} value={gl.gradeLevelId}>{gl.levelName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('section')}</label>
            <select
              value={sectionId}
              onChange={(e) => setSectionId(Number(e.target.value) || '')}
              disabled={!sections.length}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm disabled:opacity-50"
            >
              <option value="">{t('selectSection')}</option>
              {sections.map((s) => (
                <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Teacher */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('teacher')}</label>
          <select
            value={teacherId}
            onChange={(e) => setTeacherId(Number(e.target.value) || '')}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">{t('selectTeacher')}</option>
            {teachers.map((tc) => (
              <option key={tc.teacherId} value={tc.teacherId}>
                {tc.user.firstName} {tc.user.lastName}
              </option>
            ))}
          </select>
        </div>

        {/* Class name */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('className')}</label>
          <input
            type="text"
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          />
        </div>

        {/* Max capacity */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {t('maxCapacity')} <span className="text-gray-400 font-normal">(optional)</span>
          </label>
          <input
            type="number"
            min={1}
            value={maxCapacity}
            onChange={(e) => setMaxCapacity(e.target.value)}
            placeholder="e.g. 30"
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="text-sm text-gray-600 hover:underline">
            {t('cancel')}
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !canSave}
            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? t('saving') : t('save')}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: TypeScript check**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal/frontend
pnpm tsc --noEmit 2>&1 | head -20
```

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add "frontend/src/app/(dashboard)/classes/ClassModal.tsx"
git commit -m "feat(frontend): add ClassModal component for create/edit"
```

---

### Task 8: Classes list page

**Files:**
- Create: `frontend/src/app/(dashboard)/classes/page.tsx`

- [ ] **Step 1: Create the page**

Create `frontend/src/app/(dashboard)/classes/page.tsx`:

```tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import ClassModal from './ClassModal';
import type { ClassRecord } from '@/types/class';

interface AcademicYear { academicYearId: number; yearName: string; isCurrent: boolean }
interface GradeLevel { gradeLevelId: number; levelName: string }
interface Section { sectionId: number; sectionName: string }

export default function ClassesPage() {
  const { t } = useTranslation('classes');
  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;

  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<number | null>(null);
  const [gradeLevels, setGradeLevels] = useState<GradeLevel[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);

  const [filterGl, setFilterGl] = useState<number | ''>('');
  const [filterSection, setFilterSection] = useState<number | ''>('');

  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<ClassRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClassRecord | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Load academic years on mount; default to current
  useEffect(() => {
    apiClient.get<{ data: AcademicYear[] }>('/api/academic-years').then((res) => {
      const years = res.data.data;
      setAcademicYears(years);
      const current = years.find((y) => y.isCurrent);
      if (current) setSelectedYearId(current.academicYearId);
    }).catch(() => {});

    apiClient.get<{ data: GradeLevel[] }>('/api/grade-levels').then((res) => {
      setGradeLevels(res.data.data);
    }).catch(() => {});
  }, []);

  // Load sections when grade level filter changes
  useEffect(() => {
    if (!filterGl || !selectedYearId) { setSections([]); setFilterSection(''); return; }
    apiClient
      .get<{ data: Section[] }>(`/api/sections?gradeLevelId=${filterGl}&academicYearId=${selectedYearId}`)
      .then((res) => setSections(res.data.data))
      .catch(() => setSections([]));
  }, [filterGl, selectedYearId]);

  const load = useCallback(() => {
    if (!selectedYearId) return;
    setLoading(true);
    const params: Record<string, string> = { academicYearId: String(selectedYearId) };
    if (filterSection) params['sectionId'] = String(filterSection);
    else if (filterGl) {
      // Can't filter by gradeLevel directly through class API; filter client-side
    }
    apiClient
      .get<{ data: ClassRecord[] }>('/api/classes', { params })
      .then((res) => {
        let data = res.data.data;
        if (filterGl && !filterSection) {
          data = data.filter((c) => c.section.gradeLevel.gradeLevelId === Number(filterGl));
        }
        setClasses(data);
      })
      .catch(() => setClasses([]))
      .finally(() => setLoading(false));
  }, [selectedYearId, filterGl, filterSection]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = useCallback(async (cls: ClassRecord) => {
    setDeleteError(null);
    try {
      await apiClient.delete(`/api/classes/${cls.classId}`);
      setDeleteTarget(null);
      load();
    } catch (err: unknown) {
      const e = err as { response?: { status?: number } };
      if (e.response?.status === 422) {
        setDeleteError(t('deleteBlocked'));
      } else {
        setDeleteError(t('deleteError'));
      }
    }
  }, [load, t]);

  const currentYear = academicYears.find((y) => y.academicYearId === selectedYearId);

  return (
    <div className="p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-xl font-bold text-gray-900">{t('title')}</h1>
        {isAdmin && (
          <button
            onClick={() => { setEditTarget(null); setShowModal(true); }}
            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + {t('addClass')}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        {/* Academic year */}
        <select
          value={selectedYearId ?? ''}
          onChange={(e) => { setSelectedYearId(Number(e.target.value)); setFilterGl(''); setFilterSection(''); }}
          className="rounded border border-gray-300 px-3 py-1.5 text-sm"
        >
          {academicYears.map((y) => (
            <option key={y.academicYearId} value={y.academicYearId}>
              {y.yearName}{y.isCurrent ? ' ★' : ''}
            </option>
          ))}
        </select>

        {/* Grade level */}
        <select
          value={filterGl}
          onChange={(e) => { setFilterGl(Number(e.target.value) || ''); setFilterSection(''); }}
          className="rounded border border-gray-300 px-3 py-1.5 text-sm"
        >
          <option value="">{t('gradeLevel')}: All</option>
          {gradeLevels.map((gl) => (
            <option key={gl.gradeLevelId} value={gl.gradeLevelId}>{gl.levelName}</option>
          ))}
        </select>

        {/* Section (only when grade level is selected) */}
        {filterGl && (
          <select
            value={filterSection}
            onChange={(e) => setFilterSection(Number(e.target.value) || '')}
            className="rounded border border-gray-300 px-3 py-1.5 text-sm"
          >
            <option value="">{t('section')}: All</option>
            {sections.map((s) => (
              <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
            ))}
          </select>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-8 text-center text-gray-400 text-sm">Loading…</div>
      ) : classes.length === 0 ? (
        <div className="py-8 text-center text-gray-400 text-sm">{t('noClasses')}</div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3">{t('course')}</th>
                <th className="px-4 py-3">{t('teacher')}</th>
                <th className="px-4 py-3">{t('gradeLevel')}</th>
                <th className="px-4 py-3">{t('section')}</th>
                <th className="px-4 py-3">{t('className')}</th>
                <th className="px-4 py-3">{t('enrolled')}</th>
                {isAdmin && <th className="px-4 py-3" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {classes.map((cls) => (
                <tr key={cls.classId} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{cls.course.courseName}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {cls.teacher.user.firstName} {cls.teacher.user.lastName}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{cls.section.gradeLevel.levelName}</td>
                  <td className="px-4 py-3 text-gray-600">{cls.section.sectionName}</td>
                  <td className="px-4 py-3 text-gray-600">{cls.className}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {cls.currentEnrollment}
                    {cls.maxCapacity ? ` / ${cls.maxCapacity}` : ''}
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => { setEditTarget(cls); setShowModal(true); }}
                          className="text-blue-600 hover:underline text-xs"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => { setDeleteTarget(cls); setDeleteError(null); }}
                          disabled={cls._count.enrollments > 0}
                          title={cls._count.enrollments > 0 ? t('deleteBlocked') : undefined}
                          className="text-red-600 hover:underline text-xs disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl space-y-4">
            <p className="text-sm text-gray-700">{t('deleteConfirm')}</p>
            <p className="text-sm font-medium">{deleteTarget.className}</p>
            {deleteError && <p className="text-sm text-red-600">{deleteError}</p>}
            <div className="flex justify-end gap-3">
              <button onClick={() => setDeleteTarget(null)} className="text-sm text-gray-600 hover:underline">
                {t('cancel')}
              </button>
              <button
                onClick={() => handleDelete(deleteTarget)}
                className="rounded bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                {t('deleteClass')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / edit modal */}
      {showModal && selectedYearId && (
        <ClassModal
          academicYearId={selectedYearId}
          editTarget={editTarget}
          onSuccess={() => { setShowModal(false); setEditTarget(null); load(); }}
          onClose={() => { setShowModal(false); setEditTarget(null); }}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 2: TypeScript check**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal/frontend
pnpm tsc --noEmit 2>&1 | head -20
```

Expected: No errors.

- [ ] **Step 3: Run backend tests to confirm nothing broke**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal/backend
pnpm test
```

Expected: All tests pass.

- [ ] **Step 4: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add "frontend/src/app/(dashboard)/classes/page.tsx"
git commit -m "feat(frontend): add Classes management page with list, create, edit, delete"
```
