# Grade Level Module — Design Spec

**Date:** 2026-03-15
**Branch:** feat-006-teacher-module (new branch to be cut)
**Status:** Approved

---

## Overview

A module for administrators to maintain grade levels and their sections. Sections live within the Grade Level module because they are defined per grade level per academic year. Student assignment to sections is also managed here.

---

## Scope

### In scope
- Full CRUD for grade levels (admin only)
- Full CRUD for sections, scoped per grade level + academic year
- Assigning and reassigning students to sections
- Viewing student count per section

### Out of scope
- Student enrollment into a grade level (handled by a future Enrollment module, triggered after payment verification — creates `StudentGradeLevelHistory` records with `InProgress` status)
- Student promotion/retention logic (handled by a future Academic Progress module)

---

## Data Model (existing, no changes needed)

```
SchoolLevel → GradeLevel → Section (+ AcademicYear)
                                ↑
                         StudentGradeLevelHistory (tracks which students are in which grade level + section per year)
```

Key constraints:
- `GradeLevel`: unique on `(schoolLevelId, levelNumber)`
- `Section`: unique on `(gradeLevelId, academicYearId, sectionName)`
- Student eligibility for section assignment: `StudentGradeLevelHistory` where `gradeLevelId` matches, `academicYearId` matches, `status = InProgress`, and no section assigned yet for that year

---

## Backend

### Grade Level endpoints (additions)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/grade-levels` | Authenticated | List all, filterable by `?schoolLevelId` and `?academicYearId` (for section count) |
| `GET` | `/api/grade-levels/:id` | Authenticated | Detail with school level info |
| `POST` | `/api/grade-levels` | Admin | Create grade level |
| `PUT` | `/api/grade-levels/:id` | Admin | Update grade level |
| `DELETE` | `/api/grade-levels/:id` | Admin | Delete — 409 if sections exist |

**Create/Update payload:** `{ schoolLevelId, levelNumber, levelName }`

### Section endpoints (additions)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/sections/:id/students` | Authenticated | List students assigned to section |
| `POST` | `/api/sections/:id/students` | Admin | Assign a student to section |
| `DELETE` | `/api/sections/:id/students/:studentId` | Admin | Unassign a student |
| `GET` | `/api/grade-levels/:id/eligible-students` | Admin | Students eligible for assignment (`?academicYearId=X`) |

**Eligible students filter:** `StudentGradeLevelHistory` where `gradeLevelId = :id`, `academicYearId = X`, `status = InProgress`, and student has no section assigned for that year.

**Delete section:** 409 if students are assigned.

---

## Frontend

### Routes

```
/grade-levels              → List page
/grade-levels/[id]         → Detail page
```

Academic year persists in URL: `/grade-levels/[id]?year=<academicYearId>`

### List page (`/grade-levels`)

- Academic year selector at top (dropdown, defaults to current year)
- Grade level cards: level name, school level badge, section count for selected year
- Admin actions: Add Grade Level (modal), Edit, Delete per card
- Delete blocked with toast if sections exist

**Components:**
```
grade-levels/
├── page.tsx
├── GradeLevelCard.tsx
├── GradeLevelForm.tsx          # Create/Edit modal
└── DeleteGradeLevelModal.tsx
```

### Detail page (`/grade-levels/[id]`)

- Header: grade level name + school level badge + back link
- Academic year selector (synced with URL param)
- Sections list for selected year: section name, tutor, student count, Edit/Delete actions
- "Add Section" button → modal: section name + optional tutor picker
- Section row expandable → lazy-loads assigned students
  - Student table: name, student number, status
  - "Assign Student" button → search modal (eligible students only, pre-filtered)
  - Reassign action per student → picker of other sections in same grade level + year

**Components:**
```
grade-levels/[id]/
├── page.tsx
├── SectionList.tsx
├── SectionForm.tsx              # Create/Edit section modal
├── StudentAssignmentModal.tsx   # Search + assign eligible students
└── AssignedStudentRow.tsx       # Row with reassign action
```

### Types (`/frontend/src/types/gradeLevel.ts`)

```ts
interface GradeLevel {
  gradeLevelId: number;
  levelNumber: number;
  levelName: string;
  schoolLevel: { schoolLevelId: number; name: string; type: string };
  sectionCount: number;
}

interface GradeLevelDetail extends Omit<GradeLevel, 'sectionCount'> {
  sections: Section[];
}

interface Section {
  sectionId: number;
  sectionName: string;
  tutor?: { teacherId: number; firstName: string; lastName: string };
  studentCount: number;
  academicYear: { academicYearId: number; name: string };
}

interface SectionDetail extends Section {
  students: SectionStudent[];
}

interface SectionStudent {
  studentId: number;
  studentNumber: string;
  firstName: string;
  lastName: string;
  status: string;
}
```

---

## Data Flow

### Academic year state
- Read from `useSearchParams()`, falls back to current academic year
- Changing year updates URL — no Zustand needed

### List page
1. Fetch academic years + grade levels (with `?academicYearId=X` for section counts)
2. Create/Edit/Delete grade levels → refresh list

### Detail page
1. Fetch grade level detail + sections for selected year
2. Section expand → lazy fetch assigned students
3. Assign student: debounced search (300ms) against eligible-students endpoint → POST → refresh section
4. Reassign: picker of other sections in same grade level + year → PUT → refresh

---

## Error Handling

| Scenario | Behavior |
|---|---|
| Delete grade level with sections | 409 → toast: "Cannot delete — sections exist for this grade level" |
| Delete section with students assigned | 409 → toast: "Cannot delete — students are assigned to this section" |
| Assign already-assigned student *(race condition only)* | 409 → toast: "Student was already assigned — refreshing list" + reload eligible students |
| No eligible students | Empty state in modal: "No eligible enrolled students for this grade level and year" |
| Network errors | Generic error toast, form stays open |

Already-assigned students are excluded at the query level — the 409 is a backend guardrail for race conditions only, not a normal UI path.

---

## Permissions

All write operations require `Administrator` role — consistent with teachers/students modules.

---

## Future Modules (out of scope here)

- **Enrollment module** — Creates `StudentGradeLevelHistory` records (`InProgress`) after payment verification. This is the prerequisite for students appearing as eligible for section assignment.
- **Academic Progress module** — Handles end-of-year promotion/retention logic, updating `StudentGradeLevelHistory` status to `Promoted`, `Retained`, etc.
