# Departments & Courses — Multi School Level Design Spec

**Date:** 2026-03-16
**Status:** Approved

---

## Overview

Replace the current single `schoolLevelId` FK on both `Department` and `Course` with explicit many-to-many junction tables. A department like "Mathematics" can now serve Primary **and** Secondary education. Courses within that department declare a subset of those levels. Grade level assignment on a course is further restricted to grade levels that belong to the course's declared school levels.

---

## Motivation

- A single school level per department is too restrictive — a Mathematics department naturally spans Primary and Secondary.
- A single school level per course is ambiguous — "Algebra" may cover different depth in Primary vs. Secondary, but it is still the same course serving both.
- Grade level assignments should be constrained by the course's school levels to avoid data inconsistency (assigning a "Grade 7 Secondary" level to a course declared as Primary-only).

---

## Scope

### In scope
- Many-to-many school levels on `Department` (new `DepartmentSchoolLevel` table)
- Many-to-many school levels on `Course` (new `CourseSchoolLevel` table)
- Remove `Department.schoolLevelId` and `Course.schoolLevelId` FK columns
- Department name uniqueness changed to global (not per school level)
- Backend validation: a course's school levels must be a subset of its department's school levels
- Grade level assignment validation: grade level's school level must be in the course's school levels
- Updated Department and Course CRUD APIs
- Updated frontend: department form, department card, departments filter, course form, assign grade level modal, course overview tab

### Out of scope
- School level management (existing, unchanged)
- Grade level management (existing, unchanged)
- Any changes to `Section`, `Class`, `Teacher`, or enrollment models

---

## Data Model

### New model — `DepartmentSchoolLevel`

```prisma
model DepartmentSchoolLevel {
  id             Int @id @default(autoincrement())
  departmentId   Int @map("department_id")
  schoolLevelId  Int @map("school_level_id")

  department  Department  @relation(fields: [departmentId], references: [departmentId], onDelete: Cascade)
  schoolLevel SchoolLevel @relation(fields: [schoolLevelId], references: [schoolLevelId], onDelete: Cascade)

  @@unique([departmentId, schoolLevelId])
  @@map("department_school_levels")
}
```

### New model — `CourseSchoolLevel`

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

### `Department` model changes

- **Remove** `schoolLevelId Int? @map("school_level_id")` field and its `schoolLevel SchoolLevel?` relation
- **Remove** `@@unique([departmentName, schoolLevelId])` constraint
- **Add** `@@unique([departmentName])` constraint
- **Add** `schoolLevels DepartmentSchoolLevel[]` relation

### `Course` model changes

- **Remove** `schoolLevelId Int? @map("school_level_id")` field and its `schoolLevel SchoolLevel?` relation
- **Add** `schoolLevels CourseSchoolLevel[]` relation

### `SchoolLevel` model changes

- **Remove** `departments Department[]` direct relation (replaced by `DepartmentSchoolLevel`)
- **Remove** `courses Course[]` direct relation (replaced by `CourseSchoolLevel`)
- **Add** `departmentLevels DepartmentSchoolLevel[]` relation
- **Add** `courseLevels     CourseSchoolLevel[]` relation

### Migration

One migration with the following steps in order:

1. Create `department_school_levels` table
2. Seed it from existing `departments.school_level_id` (skip NULLs)
3. **Deduplicate departments** by name before applying the new constraint: if two departments share the same `departmentName` (different `schoolLevelId` values), merge them — combine their `school_level_id` values into seeded `department_school_levels` rows, reassign their courses to one record, then delete the duplicate.
4. Create `course_school_levels` table
5. Seed it from existing `courses.school_level_id` (skip NULLs)
6. Drop `departments.school_level_id` column
7. Drop the old `@@unique([departmentName, schoolLevelId])` constraint
8. Add new `@@unique([departmentName])` constraint on `departments`
9. Drop `courses.school_level_id` column

> **Note:** Step 3 is the only risky step. Run a pre-migration query (`SELECT department_name, COUNT(*) FROM departments GROUP BY department_name HAVING COUNT(*) > 1`) to confirm whether any duplicates exist before running the migration. If none exist, step 3 is a no-op.

---

## Backend

### Shared `departmentInclude` constant

The existing `departmentInclude` object in `department.service.ts` currently has `schoolLevel: true`. After migration, this Prisma relation no longer exists on the model. Replace it with:

```ts
const departmentInclude = {
  head: { include: { user: { select: { userId: true, firstName: true, lastName: true, email: true } } } },
  schoolLevels: { include: { schoolLevel: true } },
} as const;
```

### Departments

**`GET /api/departments`**
Response shape per department: `schoolLevel` → `schoolLevels: SchoolLevel[]`. `_count: { courses }` retained.

**`GET /api/departments/:id`**
Same response change plus courses array (unchanged). `DepartmentDetail` response also gets `schoolLevels: SchoolLevel[]`.

**`POST /api/departments`**
Body: `schoolLevelIds?: number[]` replaces `schoolLevelId?: number`.
After insert, create `DepartmentSchoolLevel` rows for each supplied ID.

**`PUT /api/departments/:id`**
Body: `schoolLevelIds?: number[]` replaces `schoolLevelId?: number`.
Service replaces all `DepartmentSchoolLevel` rows: `deleteMany({ where: { departmentId } })` then `createMany`.

**`DELETE /api/departments/:id`**
Unchanged — cascade deletes `DepartmentSchoolLevel` rows automatically.

### Courses

**`GET /api/courses`**
- `?schoolLevelId=X` filter: `where.schoolLevels = { some: { schoolLevelId: X } }` instead of flat field.
- Response shape per course: `schoolLevel`/`schoolLevelId` → `schoolLevels: SchoolLevel[]`.
- Courses list page gains a **School Level** filter dropdown (see Frontend section).

**`GET /api/courses/:id`**
Same response shape change. `gradeLevels` array unchanged.

**`POST /api/courses`**
Body: `schoolLevelIds?: number[]` replaces `schoolLevelId?: number`.

Validation (before insert):
- If `departmentId` is provided and `schoolLevelIds` is non-empty, verify every supplied `schoolLevelId` is present in the department's `DepartmentSchoolLevel` rows.
- If any are not → **422** `"One or more school levels are not served by this department"`.

After insert, create `CourseSchoolLevel` rows.

**`PUT /api/courses/:id`**
Body: `schoolLevelIds?: number[]` replaces `schoolLevelId?: number`.
Same 422 validation as POST.
Service replaces all `CourseSchoolLevel` rows: `deleteMany` then `createMany`.

### CourseGradeLevel — assign endpoint

**`POST /api/courses/:id/grade-levels`** — updated validation:

1. Fetch the grade level being assigned → get its `schoolLevelId`
2. Check that a `CourseSchoolLevel` row exists for `(courseId, schoolLevelId)`
3. If not → **422** `"Grade level's school level is not in this course's school levels"`
4. If yes → proceed with existing insert logic (P2002 → 409 unchanged)

### Error handling

| Scenario | Response |
|---|---|
| Course `schoolLevelIds` not a subset of department's school levels | 422 |
| Assign grade level whose school level not in course's school levels | 422 |
| Assign already-assigned grade level | 409 (unchanged) |
| Delete department with courses | 409 (unchanged) |

---

## Frontend

### Types

```ts
// departments — frontend/src/types/department.ts
interface Department {
  departmentId: number;
  departmentName: string;
  description?: string;
  schoolLevels: { schoolLevelId: number; name: string; type: string }[];  // replaces schoolLevel?
  head?: { teacherId: number; user: { firstName: string; lastName: string } };
  _count?: { courses: number };  // retained
}

interface DepartmentDetail extends Omit<Department, '_count'> {
  courses: DepartmentCourse[];
}

// courses — frontend/src/types/course.ts
interface Course {
  courseId: number;
  courseCode: string;
  courseName: string;
  description?: string;
  credits?: number;
  isMandatory: boolean;
  status: 'Active' | 'Inactive';
  schoolLevels: { schoolLevelId: number; name: string; type: string }[];  // replaces schoolLevel? / schoolLevelId?
  departmentId?: number;
  department?: string | { departmentId: number; departmentName: string };
  gradeLevels?: GradeLevelSummary[];
}
```

The exported `SchoolLevel` type from `DepartmentForm.tsx` is retained for use by `departments/page.tsx`. The `SchoolLevel` export from `CourseForm.tsx` is **removed** — `CourseForm` no longer receives a global school levels prop (see below).

### Departments list page — `/departments`

**Filter:** Replace the tab strip (All / Initial / Primary / Secondary) with toggle-pill multi-select badges. Each pill represents one school level. Clicking a pill toggles it. When no pills are active, all departments are shown. A department is shown if **any** of its `schoolLevels` matches **any** active pill.

**Department card:** Render one badge per entry in `department.schoolLevels`. Badge color-coding unchanged.

### Department form — `DepartmentForm.tsx`

Props: `schoolLevels: SchoolLevel[]` retained (passed from parent). `department.schoolLevel` → `department.schoolLevels` on pre-populate.

Replace the single school level `<select>` with a checkbox group:
- One checkbox per school level
- Submit sends `schoolLevelIds: number[]`
- Pre-populate checked state from `department.schoolLevels` on edit

### Courses list page — `/courses`

Add a **School Level** filter dropdown alongside the existing Department and Status dropdowns. Populated from the school levels fetched on page load. Passes `?schoolLevelId=X` to the API.

Remove the `schoolLevels: SchoolLevel[]` state and prop previously passed to `CourseForm` — it is no longer needed (see below).

### Course form — `CourseForm.tsx`

**Props change:** Remove `schoolLevels: SchoolLevel[]` prop. School levels are now derived from the selected department's data, which already exists in the `departments` prop.

Replace the single school level `<select>` with a checkbox group gated on department selection:

- **No department selected:** school levels section renders as a disabled placeholder — "Select a department first"
- **Department selected:** extract `schoolLevels` from the matching entry in the `departments` prop array; render one checkbox per level
- When department selection changes, clear all school level checkboxes
- Submit sends `schoolLevelIds: number[]`
- Pre-populate from `course.schoolLevels` on edit (match against the selected department's school levels)

Callers that previously passed `schoolLevels={schoolLevels}` must remove that prop:
- `courses/page.tsx`
- `departments/[id]/page.tsx`

Both pages must also remove the `schoolLevels` state and the `GET /api/school-levels` fetch that was added solely to supply `CourseForm`.

`departments/[id]/page.tsx` currently imports `SchoolLevel` from `CourseForm` (`import type { SchoolLevel, Department as DeptOption } from '../../courses/CourseForm'`). When the `SchoolLevel` export is removed from `CourseForm`, this import must be removed too — the page no longer needs it.

The local `Department` interface exported from `CourseForm.tsx` (currently `{ departmentId: number; departmentName: string }`) must be widened to include `schoolLevels` so `.schoolLevels` is accessible when the user selects a department:

```ts
export interface Department {
  departmentId: number;
  departmentName: string;
  schoolLevels: { schoolLevelId: number; name: string; type: string }[];
}
```

### Department detail page — `departments/[id]/page.tsx`

The page renders a school level badge using `department.schoolLevel?.type` and `department.schoolLevel`. After migration these fields no longer exist. Update to iterate `department.schoolLevels` and render one badge per entry, matching the same treatment as `DepartmentCard`.

### Course detail page — `courses/[id]/page.tsx`

Header badges: iterate `course.schoolLevels` instead of the single `course.schoolLevel`.

### Course overview tab — `CourseOverviewTab.tsx`

The "School Level" info tile currently shows a single `course.schoolLevel?.name`. Replace with a comma-joined list of names from `course.schoolLevels`, or render inline badges. If `schoolLevels` is empty, show "—".

### Course grade levels tab — `CourseGradeLevelsTab.tsx`

**New prop:** `courseSchoolLevelIds: number[]`

`courses/[id]/page.tsx` already passes `courseId`, `gradeLevels`, `isAdmin`, and `onRefresh` to this component. It must now also pass `courseSchoolLevelIds={course.schoolLevels.map(sl => sl.schoolLevelId)}`.

`CourseGradeLevelsTab` forwards this prop to `AssignGradeLevelModal`.

### Assign Grade Level modal — `AssignGradeLevelModal.tsx`

**New prop:** `courseSchoolLevelIds: number[]`

Supplied by `CourseGradeLevelsTab` (not directly from `page.tsx`).

Behavior:
- If `courseSchoolLevelIds` is empty → show empty state: "Assign school levels to this course before assigning grade levels."
- Otherwise → filter the grade level dropdown to only those whose `schoolLevelId` is in `courseSchoolLevelIds`.
- Grade levels remain grouped by school level (`<optgroup>`) as before.

---

## Data Flow

### Department create/edit
1. Page fetches `/api/school-levels` on load; passed as prop to `DepartmentForm`
2. Submit sends `{ departmentName, description, departmentHead, schoolLevelIds }`
3. Service upserts `DepartmentSchoolLevel` rows; validates nothing extra (no subset constraint on departments)

### Course create/edit
1. Page fetches `/api/departments` on load; each department includes `schoolLevels`
2. User selects department → form shows that department's school levels as checkboxes
3. User checks one or more levels
4. Submit sends `{ ..., schoolLevelIds, departmentId }`
5. Service validates subset constraint → upserts `CourseSchoolLevel` rows

### Assign grade level to course
1. `AssignGradeLevelModal` receives `courseSchoolLevelIds`
2. Fetches all grade levels, filters client-side by `courseSchoolLevelIds`
3. POST → backend validates school level membership → inserts or 409/422

---

## Permissions

All write operations require `Administrator` role — unchanged.
