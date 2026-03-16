# Departments & Courses Module — Design Spec

**Date:** 2026-03-16
**Status:** Approved

---

## Overview

Two separate admin modules — Departments and Courses — with full CRUD management. Courses are assignable to multiple grade levels via a many-to-many relationship. The existing Grade Level detail page gains a read-only Courses section.

---

## Scope

### In scope
- Full CRUD for departments (admin only)
- Full CRUD for courses (admin only)
- Many-to-many course-to-grade-level assignment (managed from course detail)
- Read-only courses list on the Grade Level detail page
- Departments and Courses as separate sidebar navigation items

### Out of scope
- Department budget management
- Course scheduling / class creation (handled by a future Classes module)
- Course enrollment (separate module)

---

## Data Model

### New model — `CourseGradeLevel`

```prisma
model CourseGradeLevel {
  id           Int @id @default(autoincrement()) @map("id")
  courseId     Int @map("course_id")
  gradeLevelId Int @map("grade_level_id")

  course     Course     @relation(fields: [courseId], references: [courseId], onDelete: Cascade)
  gradeLevel GradeLevel @relation(fields: [gradeLevelId], references: [gradeLevelId], onDelete: Cascade)

  @@unique([courseId, gradeLevelId])
  @@map("course_grade_levels")
}
```

`Course` and `GradeLevel` models each gain the inverse relation field.

### Existing models — no field changes

- `Department`: `departmentId`, `departmentName`, `departmentHead` (Teacher FK), `description`, `schoolLevelId` — budget field exists in schema but is out of scope for this UI
- `Course`: `courseId`, `courseCode`, `courseName`, `description`, `credits`, `isMandatory`, `status`, `schoolLevelId`, `departmentId` — grade level assignments live entirely in `CourseGradeLevel`

**Migration:** One migration to add the `course_grade_levels` table.

---

## Backend

Existing routes/controllers/services for departments and courses are already in place. This spec extends them.

### Departments

`GET /api/departments` response includes `courseCount` and department head's full name (not just FK).
`GET /api/departments/:id` response includes the full list of courses in that department.

No new endpoints needed.

### Courses

**Modified behavior:**
- `GET /api/courses` — already supports `?departmentId`, `?schoolLevelId`, `?status` filters; add new filter support for `?gradeLevelId`
- `GET /api/courses/:id` — response includes `gradeLevels[]` array

**New endpoints:**

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/courses/:id/grade-levels` | Authenticated | List grade levels assigned to a course |
| `POST` | `/api/courses/:id/grade-levels` | Admin | Assign a grade level `{ gradeLevelId }` |
| `DELETE` | `/api/courses/:id/grade-levels/:gradeLevelId` | Admin | Remove a grade level assignment |

### Grade Levels (addition)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/grade-levels/:id/courses` | Authenticated | List courses assigned to a grade level (read-only) |

### Error handling

| Scenario | Response |
|---|---|
| Assign already-assigned grade level | 409 |
| Course or grade level not found | 404 |
| Delete department with courses | 409 — "Cannot delete — courses exist for this department" |
| Delete course with grade levels assigned | Cascade delete via `CourseGradeLevel` (no block needed) |

---

## Frontend

### Routes

```
/departments          → Departments list page
/departments/[id]     → Department detail (courses in this department)
/courses              → Courses list page
/courses/[id]         → Course detail (Overview / Grade Levels / Classes tabs)
```

### Sidebar

Two separate entries added: **Departments** and **Courses**.

---

### Departments List — `/departments`

- Page header with "+ Add Department" button (admin only)
- School level filter tabs: All / Initial / Primary / Secondary
- Department cards grid (3 columns):
  - Department name
  - School level badge (color-coded: Secondary=blue, Primary=green)
  - Description snippet
  - Department head name (or "Unassigned" in muted style)
  - Course count
  - Edit / Delete actions (admin only)
- Delete blocked with 409 toast if courses exist for that department

**Components:**
```
departments/
├── page.tsx
├── DepartmentCard.tsx
├── DepartmentForm.tsx          # Create/Edit modal
└── DeleteDepartmentModal.tsx
```

### Department Detail — `/departments/[id]`

- Header: department name + school level badge + back link
- Description and head info
- Courses table: course name, code, status, credits — with Edit/Delete per row and "+ Add Course" button
- Adding a course from here pre-fills the department field
- `CourseForm` and `DeleteCourseModal` are shared from `courses/` — not duplicated here

**Components:**
```
departments/[id]/
├── page.tsx
└── DepartmentCoursesTable.tsx   # Uses shared CourseForm + DeleteCourseModal from courses/
```

---

### Courses List — `/courses`

- Page header with "+ Add Course" button (admin only)
- Filters: search input + Department dropdown + School Level dropdown
- Table columns: Course name + code, Department, Status badge, Credits, actions menu (···)
- Row click navigates to `/courses/[id]`

**Components:**
```
courses/
├── page.tsx
├── CourseForm.tsx              # Create/Edit modal
└── DeleteCourseModal.tsx
```

### Course Detail — `/courses/[id]`

- Header: course name, status badge, department badge, credits badge
- "Edit Course" button (admin only)
- Three tabs: **Overview** | **Grade Levels** | **Classes**

**Overview tab:** course code, description, mandatory flag, school level, department.

**Grade Levels tab:**
- Count of assigned grade levels
- "+ Assign Grade Level" button → modal: searchable dropdown of grade levels grouped by school level, excluding already-assigned ones
- List of assigned grade levels: name, school level, level number — each with a "Remove" button (admin only)

**Classes tab:** placeholder / future module.

**Components:**
```
courses/[id]/
├── page.tsx
├── CourseOverviewTab.tsx
├── CourseGradeLevelsTab.tsx
├── AssignGradeLevelModal.tsx
└── CourseClassesTab.tsx        # Placeholder
```

---

### Grade Level Detail — Addition

The existing `/grade-levels/[id]` page gains a **Courses** section below the Sections panel.

- Read-only 2-column grid of course cards: name, department, credits, status badge
- Section subtitle: "Manage from Courses →" link to `/courses?gradeLevelId=X`
- No add/remove actions here

**New component added to existing page:**
```
grade-levels/[id]/
└── GradeLevelCoursesSection.tsx   # New component, added to existing page.tsx
```

---

## Types

```ts
// departments
interface Department {
  departmentId: number;
  departmentName: string;
  description?: string;
  schoolLevel?: { schoolLevelId: number; name: string; type: string };
  head?: { teacherId: number; firstName: string; lastName: string };
  courseCount: number;
}

interface DepartmentDetail extends Omit<Department, 'courseCount'> {
  courses: CourseSummary[];
}

// courses
interface CourseSummary {
  courseId: number;
  courseCode: string;
  courseName: string;
  status: string;
  credits?: number;
  isMandatory: boolean;
  department?: { departmentId: number; departmentName: string };
}

interface CourseDetail extends CourseSummary {
  description?: string;
  schoolLevel?: { schoolLevelId: number; name: string; type: string };
  gradeLevels: GradeLevelSummary[];
}

interface GradeLevelSummary {
  gradeLevelId: number;
  levelName: string;
  levelNumber: number;
  schoolLevel: { schoolLevelId: number; name: string; type: string };
}
```

---

## Data Flow

### Departments list
1. Fetch all departments (with courseCount + head name)
2. Filter client-side by school level tab
3. Create/Edit/Delete → refresh list

### Department detail
1. Fetch department by id (includes courses array)
2. CRUD courses from this view pre-fills department

### Courses list
1. Fetch courses with optional filters (`?departmentId`, `?schoolLevelId`, `?status`)
2. Search is client-side on fetched results

### Course detail — Grade Levels tab
1. Fetch `GET /api/courses/:id/grade-levels`
2. Assign: dropdown fetches all grade levels, filters out already-assigned → POST → refresh
3. Remove: DELETE → refresh

### Grade Level detail — Courses section
1. Fetch `GET /api/grade-levels/:id/courses` on page load
2. Render read-only, no mutations

---

## Permissions

All write operations require `Administrator` role — consistent with existing modules.

---

## Future Modules (out of scope)

- **Classes module** — creates class instances for a course + term + teacher + section. The "Classes" tab on the course detail is a placeholder for this.
- **Enrollment module** — student enrollment into classes.
