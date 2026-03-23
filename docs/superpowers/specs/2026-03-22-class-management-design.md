# Class Management Module — Implementation Spec

> **For agentic workers:** Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan task-by-task.

**Goal:** Build a dedicated Class management UI and replace `Class.termId` with `Class.academicYearId` so that a class (teacher + course + section) exists once per academic year rather than once per term.

**Architecture:** Schema migration removes `termId` from `classes` and adds `academicYearId`; attendance and analytics services switch term-filtering to date-range queries; a new `/classes` page provides CRUD for admins.

**Tech stack:** Prisma 7, Express 5, TypeScript strict, Next.js 16 App Router, Tailwind CSS v4, react-i18next.

---

## Background & Motivation

A `Class` represents a stable assignment: one teacher teaches one course to one section for an entire academic year. Previously `Class.termId` coupled this record to a single grading term — forcing either data duplication (one record per term) or loss of the year-round model.

`PeriodGrade` already carries its own `termId` directly (`@@unique([enrollmentId, termId])`), so term-level grade tracking works without `Class.termId`. Attendance term-filtering moves to date-range comparison against `Term.startDate / Term.endDate`.

---

## Data Model Changes

### Class (modified)

```prisma
model Class {
  classId           Int          @id @default(autoincrement()) @map("class_id")
  academicYearId    Int          @map("academic_year_id")          // replaces termId
  courseId          Int          @map("course_id")
  teacherId         Int          @map("teacher_id")
  sectionId         Int          @map("section_id")
  className         String       @map("class_name") @db.VarChar(100)
  maxCapacity       Int?         @map("max_capacity")
  currentEnrollment Int          @default(0) @map("current_enrollment")

  academicYear  AcademicYear   @relation(fields: [academicYearId], references: [academicYearId], onDelete: Restrict)
  course        Course         @relation(fields: [courseId], references: [courseId], onDelete: Cascade)
  teacher       Teacher        @relation(fields: [teacherId], references: [teacherId], onDelete: Cascade)
  section       Section        @relation(fields: [sectionId], references: [sectionId], onDelete: Restrict)
  enrollments   Enrollment[]
  assignments   Assignment[]
  materials     CourseMaterial[]
  announcements Announcement[]
  scheduleSlots ScheduleSlot[]

  @@unique([courseId, sectionId, academicYearId])
  @@map("classes")
}
```

**`@@unique([courseId, sectionId, academicYearId])`** — a section can only have one class per course per academic year. Enforced at the database level; the backend returns a 409 on violation.

**`onDelete: Restrict` on AcademicYear** — deleting an academic year that has classes is blocked. This is intentional; admins must delete (or reassign) all classes in a year before removing the year.

### AcademicYear (modified)

Add the inverse relation:

```prisma
classes Class[]
```

### Term (modified)

Remove the now-stale inverse relation:

```prisma
// Remove this line:
classes Class[]
```

### Migration (Prisma + SQL)

Generate via `prisma migrate dev`. The migration must:

1. Add `academic_year_id` column (nullable initially)
2. Populate it from the existing `term → academic_year` join
3. Run a pre-flight guard to abort if any row could not be mapped (orphaned `term_id`)
4. Apply `NOT NULL` constraint
5. Drop `term_id` column
6. Add unique index on `(course_id, section_id, academic_year_id)`

Pre-flight guard (include in migration SQL):

```sql
-- Step 1: add column
ALTER TABLE classes ADD COLUMN academic_year_id INTEGER;

-- Step 2: populate
UPDATE classes
  SET academic_year_id = (
    SELECT academic_year_id FROM terms WHERE terms.term_id = classes.term_id
  );

-- Step 3: pre-flight — abort if any class couldn't be mapped
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM classes WHERE academic_year_id IS NULL) THEN
    RAISE EXCEPTION 'Migration aborted: some classes have no matching term/academic_year';
  END IF;
END $$;

-- Step 4: apply NOT NULL
ALTER TABLE classes ALTER COLUMN academic_year_id SET NOT NULL;

-- Step 5: add FK + unique index
ALTER TABLE classes
  ADD CONSTRAINT fk_classes_academic_year
  FOREIGN KEY (academic_year_id) REFERENCES academic_years(academic_year_id);

CREATE UNIQUE INDEX classes_course_section_year_key
  ON classes (course_id, section_id, academic_year_id);

-- Step 6: drop old column
ALTER TABLE classes DROP COLUMN term_id;
```

---

## Backend Changes

### `backend/src/services/class.service.ts`

- `CreateClassInput`: replace `termId: number` → `academicYearId: number`
- `UpdateClassInput`: replace `termId?: number` → `academicYearId?: number`
- `ClassFilters`: replace `termId?: number` → `academicYearId?: number`
- `findAll()`: filter by `where.academicYearId` instead of `where.termId`
- `create()` / `update()`: pass `academicYearId` to Prisma
- `classInclude`: replace `term: { include: { academicYear: true } }` → `academicYear: true`
- **`findByTeacher()`**: update `include` — replace `term: true` → `academicYear: true`

### `backend/src/controllers/class.controller.ts`

Parse `academicYearId` query param (replaces `termId`).

### `backend/src/services/attendance.service.ts`

**`getStudentAttendanceReport(studentId, termId)`**

Before:
```ts
where: { enrollment: { studentId, class: { termId } } }
```

After:
```ts
const term = await prisma.term.findUnique({ where: { termId } });
if (!term) throw Object.assign(new Error('Term not found'), { statusCode: 404 });
where: {
  enrollment: { studentId },
  attendanceDate: { gte: term.startDate, lte: term.endDate }
}
```

Note: the Attendance field is `attendanceDate` (not `date`) — confirmed by the Prisma schema.

### `backend/src/services/analytics.service.ts`

**`getAttendanceSummary()`** uses `enrollment.class.termId` for current-term scoping. Replace with a date-range filter:

```ts
// Before
const baseWhere = currentTerm
  ? { enrollment: { class: { termId: currentTerm.termId } } }
  : {};

// After
const baseWhere = currentTerm
  ? { attendanceDate: { gte: currentTerm.startDate, lte: currentTerm.endDate } }
  : null; // no current term → return zeroes, do not query all-time records
```

When `currentTerm` is `null`, the function should return zero counts rather than falling back to an unscoped all-records query. This prevents the dashboard from showing misleading totals outside of an active academic year.

### Tests to update

- `backend/src/__tests__/scheduleSlot.test.ts` — mock class: replace `termId` with `academicYearId`
- `backend/src/__tests__/class.service.test.ts` (if exists) — replace `termId` with `academicYearId`
- `backend/src/__tests__/analytics.test.ts` — update any assertion that matches `class: expect.objectContaining({ termId: ... })` to match the new date-range filter shape
- Add attendance service tests covering date-range term filtering (valid term, invalid term → 404)

---

## Frontend Changes

### New: `frontend/src/types/class.ts`

```ts
export interface Class {
  classId: number;
  className: string;
  academicYearId: number;
  course: { courseId: number; courseName: string };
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

Note: `academicYear` uses the field name `yearName` (matching Prisma's `AcademicYear.yearName`) — not `yearLabel`.
```

### Updated: `frontend/src/types/course.ts`

The `ClassSection` interface currently has `termId: number` and `term: Term`. Replace with `academicYearId: number` and `academicYear: { academicYearId: number; yearName: string }` to match the new API response shape. `ClassSection` is kept alongside the new `Class` type — it serves the existing courses feature and is not deprecated by this module.

### New: `frontend/src/app/(dashboard)/classes/page.tsx`

Behaviour:
- On mount: fetch current academic year; load classes filtered to that year
- Page-level academic year dropdown to switch years (defaults to current)
- Filter bar: grade level → section (cascading), course, teacher (all optional)
- Table columns: Course | Teacher | Grade Level | Section | Class Name | Enrolled / Capacity | Actions
- Actions: Edit (pencil icon), Delete (trash icon — disabled with tooltip if `_count.enrollments > 0`)
- "Add Class" button (admin only) opens the create/edit modal

### New: `frontend/src/app/(dashboard)/classes/ClassModal.tsx`

Fields:
- **Course** — select from `GET /api/courses`
- **Grade Level** — select from `GET /api/grade-levels` (triggers section load)
- **Section** — select from `GET /api/sections?gradeLevelId=X&academicYearId=Y`
- **Teacher** — select from `GET /api/teachers`
- **Class name** — text input; auto-suggested as `"{CourseName} - {SectionName}"` when both are selected, but fully editable
- **Max capacity** — optional number input
- `academicYearId`: hidden field, always set to the current academic year — never shown in the UI

### Updated: `frontend/src/components/layout/Sidebar.tsx`

Add nav link: `{ href: "/classes", label: t('classes'), icon: "📋" }` positioned between Courses and Schedule. (`🎓` is already used for Students.)

### i18n

**`frontend/public/locales/{en,es,fr}/nav.json`** — add `"classes"` key (sidebar label):
- en: `"Classes"`
- es: `"Clases"`
- fr: `"Classes"`

**New namespace `frontend/public/locales/{en,es,fr}/classes.json`** with keys:
- `title`, `addClass`, `editClass`, `deleteClass`
- `course`, `teacher`, `gradeLevel`, `section`, `className`, `maxCapacity`, `enrolled`
- `saving`, `save`, `cancel`, `deleteConfirm`, `deleteBlocked`
- `noClasses`, `selectGradeLevel`, `selectSection`, `selectCourse`, `selectTeacher`
- `saveSuccess`, `saveError`, `deleteSuccess`, `deleteError`

---

## Constraints

- Duplicate class (same `courseId + sectionId + academicYearId`) returns 409 from the backend
- Delete blocked (422) if `_count.enrollments > 0`; error message shown in UI
- Deleting an academic year that has classes is blocked by FK (Restrict); surfaced as a 500 with a user-facing message
- Only Administrators can create, update, or delete classes
- `academicYearId` is always auto-set to current on creation — field is hidden in the form entirely (not read-only, not visible)
- Class name is auto-suggested but editable

## Non-Goals

- Bulk class import
- Copy classes to a new academic year
- Teacher self-service class creation
- Any changes to PeriodGrade, Enrollment, or Assignment models
