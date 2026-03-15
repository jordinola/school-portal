# Teacher Module Design

**Date:** 2026-03-14
**Branch:** feat-006-teacher-module
**Status:** Approved

---

## Overview

Full CRUD for teachers with multi-language support (EN, ES, FR), enhanced filtering, teacher-course association via class assignments, and read-only tutor section display.

---

## Decisions

| Question | Decision |
|---|---|
| Teacher-course association | Derived from `Class` assignments — no new schema table |
| Tutor assignment UI | Managed from Section module; teacher detail shows it read-only |
| Edit/Delete UX | Modal-centric — same `TeacherForm` modal for add and edit |
| Filter UI | Collapsible filter panel with active-count badge |
| i18n approach | All new strings use `t()` keys; fix overflow with `min-width` / `flex-wrap` |

---

## Business Rules

- **Employee number auto-generation:** `employeeNumber` is generated automatically on teacher creation using the format `TCH-YYYY-NNNN` (e.g. `TCH-2026-0001`), where `YYYY` is the current year and `NNNN` is a 4-digit zero-padded sequential counter scoped to that year. 4 digits are used so lexicographic sort on the varchar column correctly identifies the highest sequence past 999. It is never supplied by the user and cannot be updated after creation. The field is displayed read-only on the card and detail page.
- **One tutor per section:** A section has at most one tutor teacher.
- **One section per teacher:** A teacher can only be tutor of one section at a time. Re-assigning triggers a warning and prompts admin to assign a replacement tutor for the vacated section (handled in Section module).
- **Admin-only mutations:** Add, Edit, Deactivate buttons are hidden for non-admin users via `isAdmin` from `useAuthStore`.
- **Soft delete only:** Deactivating a teacher sets `status → Resigned`. No hard deletes.

---

## Schema Changes

**None required.** All needed relations already exist:
- `Teacher.tutoredSections` → `Section[]` via `"SectionTutor"` relation
- `Teacher.classes` → `Class[]` → `Course` (course association derived from here)

---

## Backend Changes

### `GET /api/teachers`
Add optional query params to `teacher.service.ts` `findAll`:
- `employmentType: EmploymentType`
- `status: TeacherStatus`
- `schoolLevelId` already supported

### `GET /api/teachers/:id`
Include `tutoredSections` with `gradeLevel` in the Prisma query:
```ts
tutoredSections: {
  include: { gradeLevel: true, academicYear: true }
}
```

### `GET /api/teachers/:id/classes`
Add `section` include to show which section each class belongs to:
```ts
section: { select: { sectionName: true, gradeLevel: { select: { levelName: true } } } }
```

---

## Frontend Changes

### `teachers/page.tsx` — List Page
- Add collapsible filter panel (triggered by "Filters" button with active-count badge)
- Filter options: Department, School Level, Employment Type, Status
- Search bar always visible; filters panel toggles open/closed
- Pass new filter params (`employmentType`, `status`) to API
- All labels use `t()` keys from `teachers` namespace

### `TeacherCard.tsx`
- Add Edit ✏️ and Deactivate 🗑 icon buttons in card top-right corner (admin-only)
- Edit opens `TeacherForm` modal pre-filled with teacher data
- Deactivate opens `DeleteTeacherModal`
- All strings use `t()` keys

### `TeacherForm.tsx` — i18n Layout Fixes
- Replace any fixed widths on label/input containers with `min-width`
- Add `flex-wrap` to field rows so longer translated labels reflow
- Add `max-h-[90vh] overflow-y-auto` to modal container to prevent clipping
- Audit all hardcoded English strings and replace with `t()` keys

### `teachers/[id]/page.tsx` — Detail Page
- Add Edit ✏️ and Deactivate 🗑 buttons in the header (admin-only)
- Add amber tutor badge in header: `"📌 Tutor · {levelName} – {sectionName}"` — hidden if no tutored section
- Add **Courses** tab (3rd tab before Schedule) showing class-derived courses table
- Courses table columns: Course Name, Code, Term (with "Current" badge), Section, Enrollment/Capacity
- All strings use `t()` keys

### `DeleteTeacherModal.tsx` *(new component)*
- Confirmation modal accepting `teacher` and `onConfirm` / `onCancel` props
- Displays teacher full name in the message
- Cancel and Deactivate buttons
- Calls `DELETE /api/teachers/:id` on confirm; refreshes parent on success
- All strings use `t()` keys

### `locales/{en,es,fr}/teachers.json` — New Keys
```
edit, deactivate, confirmDeactivate, deactivateDescription, deactivateSuccess,
filterPanel, filters, activeFilters, clearFilters,
allDepartments, allSchoolLevels, allStatuses, allEmploymentTypes,
tutoredSection, noTutoredSection,
courses, noCourses, noCoursesDescription,
term, section, enrollmentCapacity, currentTerm
```

---

## Teacher Detail Page — Tab Structure

| Tab | Content |
|---|---|
| Profile | Personal & professional fields (unchanged) |
| Courses | Table of courses derived from class assignments (course name, code, term badge, section, enrollment) |
| Schedule | Weekly schedule (unchanged) |

---

## Tutor Section Display

- Shown as an amber badge in the teacher detail page header
- Data source: `tutoredSections[0]` from `GET /api/teachers/:id` response
- Format: `Tutor · {gradeLevel.levelName} – {sectionName}`
- Hidden (no badge rendered) if `tutoredSections` is empty
- Assignment and validation logic lives in the **Section module**, not Teacher

---

## Out of Scope

- Section module UI (tutor assignment, one-teacher validation, orphan warning) — separate feature
- Teacher availability / timetable conflict detection
- Teacher performance metrics or ratings
