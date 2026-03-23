# Plan 1 — Teacher: Assignment Creation & Grading

**Date:** 2026-03-23
**Branch:** feat/012-implement-session-homework
**Scope:** Teacher-facing features only. Student-facing views are in Plans 2 & 3.
**Must complete before:** Plans 2 and 3 depend on the `score` field migration and analytics service updates in this plan.

---

## Overview

Teachers can create multiple assignments per ClassSession and grade enrolled students per assignment. The grading scale is determined by the class's school level: primary uses AD/A/B/C (letter), secondary uses 0–20 (numeric), initial uses the same AD/A/B/C letter scale as primary.

---

## 1. Database Migration

**Change:** Replace `Grade.pointsEarned` (Decimal) with `Grade.score` (String, nullable).

This single field stores either a numeric string (`"17"`) for secondary-level grades or a letter string (`"AD"`, `"A"`, `"B"`, `"C"`) for primary and initial level grades.

**Migration steps:**
1. Add `score String?` to the `Grade` model in `schema.prisma`
2. Remove `pointsEarned Decimal? @db.Decimal(6,2)`
3. Run `prisma migrate dev` to generate and apply the migration
4. Update all backend services and types that reference `pointsEarned` to use `score`

**`calculateFinalGrade` — retire this function.** The existing `grade.service.ts` `calculateFinalGrade` function performs numeric arithmetic on `pointsEarned` using `weightPercentage`. Both of these concepts are incompatible with the Peruvian grading model (no weight percentages, mixed letter/numeric scores). Remove `calculateFinalGrade` entirely. Final-grade aggregation is not in scope for this plan. The `PeriodGrade` model's `numericGrade` column is not touched — it remains for future use and is not part of this plan.

**`analytics.service.ts`** currently references `g.pointsEarned` in the `getStudentDashboard` method (in the `recentGrades` mapping). This file must be updated to use `g.score` after the migration. This is listed explicitly in the backend changes table below.

**Why text field:** Avoids adding a separate `letterGrade` enum column. Keeps the model simple while supporting both grading scales. Type safety is enforced at the application layer.

---

## 2. Assignment Type-Aware Form (Inline, in SessionDetail)

### Rename
`SessionHomework` component and section label renamed to `SessionAssignments`. All i18n keys updated accordingly (e.g. `session.homework` → `session.assignments`).

### Inline Expandable Form
Clicking **"+ Add Assignment"** inside the session panel expands a form inline (no modal, no navigation). The form collapses after save or cancel.

### Fields by assignment type

| Field | All types | Homework / Project / Presentation | Quiz / Exam |
|---|---|---|---|
| Title | ✅ required | ✅ | ✅ |
| Description | ✅ required | ✅ | ✅ |
| Assignment Type (select) | ✅ required | ✅ | ✅ |
| Link (optional URL) | ✅ optional | ✅ | ✅ |
| Due Date | — | ✅ shown | ❌ hidden |

`totalPoints` and `weightPercentage` are **not** shown — not relevant in the Peruvian school model.

**Note on `description`:** Required at the form level (Yup validation) but the DB column remains `String?` (nullable). No schema change needed — the form simply enforces it before submission.

### i18n
All labels, placeholders, assignment type options, and validation messages must use `react-i18next` translation keys. The `AssignmentType` enum values (`Homework`, `Quiz`, `Exam`, `Project`, `Presentation`, `Other`) must each have a translated display label.

### Validation (Yup)
- `title`: required, max 200 chars
- `description`: required (form-level only; DB column stays nullable)
- `assignmentType`: required, one of the 6 enum values
- `link`: optional, valid URL format if provided
- `dueDate`: required only when type is `Homework`, `Project`, or `Presentation`

### API
`POST /api/classes/:classId/assignments` — existing endpoint. The `classSessionId` is passed from the session context. `totalPoints` must be explicitly set to `20` in `assignment.service.ts` `create()` — the DB column has no default value.

---

## 3. Grade Entry — Dedicated Grade Page

### Navigation
From `SessionAssignments`, each assignment row has a **"Grade students"** button (teacher-only). Clicking navigates to:
```
/classes/[classId]/sessions/[sessionId]/assignments/[assignmentId]/grade
```
App Router directory structure:
```
src/app/(dashboard)/classes/[classId]/sessions/[sessionId]/assignments/[assignmentId]/grade/page.tsx
```

### Page layout
- Header: back link to session, assignment title, type badge, due date (if applicable)
- Progress stats: **Graded / Total Students** shown as two stat chips
- Student grade table:
  - Columns: Student name, Grade input, Status (graded ✓ / pending ○), Feedback (optional text)
  - "Save all" button for bulk save; each row also individually saveable

### Grade input — school level aware

The page fetches school level from the API (resolved via Class → Section → GradeLevel → SchoolLevel). Three school level types exist (`Initial`, `Primary`, `Secondary`). Input modes:

| School level | Input type | Valid values |
|---|---|---|
| Initial | Segmented button / select | AD, A, B, C |
| Primary | Segmented button / select | AD, A, B, C |
| Secondary | Number input | 0 – 20 (integers) |

Initial and Primary use the same letter-grade input. The input mode is determined at page load and cannot be changed.

### API

**New endpoint: `GET /api/assignments/:id/grades`**
Returns:
```json
{
  "assignment": { "title": "...", "assignmentType": "...", "dueDate": "..." },
  "schoolLevelType": "Primary",
  "students": [
    { "enrollmentId": 1, "studentName": "Maria Garcia", "gradeId": 5, "score": "AD", "feedback": "..." },
    { "enrollmentId": 2, "studentName": "Carlos Lopez", "gradeId": null, "score": null, "feedback": null }
  ]
}
```

Uses the flat assignment router (`/api/assignments/:id/grades`) which already handles `GET`, `PUT`, `DELETE` for assignments.

**Existing endpoints reused:**
- `POST /api/grades` — create new grade (`enrollmentId`, `assignmentId`, `score`, `feedback`)
- `PUT /api/grades/:gradeId` — update existing grade (`score`, `feedback`)

**Grade routes registration:** `POST /api/grades` and `PUT /api/grades/:gradeId` must be added to a new `src/routes/grade.routes.ts` file, registered in `app.ts` under `/api/grades`.

---

## 4. Backend Changes Summary

| File | Change |
|---|---|
| `backend/prisma/schema.prisma` | Replace `pointsEarned Decimal?` with `score String?` on `Grade` |
| `backend/src/types/grade.ts` | Update `Grade` interface: `score: string \| null` instead of `pointsEarned` |
| `backend/src/services/grade.service.ts` | Remove `calculateFinalGrade`. Update create/update to use `score`. |
| `backend/src/services/analytics.service.ts` | Update `recentGrades` mapping: `g.score` instead of `g.pointsEarned`. Also retire or stub `getGradeDistribution()` and `getTopClasses()` — both perform numeric arithmetic on `pointsEarned` and will produce Prisma compile errors after the migration. They are deferred features; comment them out and return empty/stub data until a future plan addresses numeric grade analytics. |
| `backend/src/services/assignment.service.ts` | Add `getAssignmentGrades(assignmentId)` returning students + grades + school level. Set `totalPoints: 20` in `create()`. |
| `backend/src/routes/assignment.routes.ts` | Add `GET /assignments/:id/grades` route |
| `backend/src/routes/grade.routes.ts` | New file: `POST /grades`, `PUT /grades/:gradeId` |
| `backend/src/app.ts` | Register `/api/grades` router |
| `frontend/src/app/(dashboard)/classes/[classId]/SessionAssignments.tsx` | New component replacing `SessionHomework.tsx` — inline form + assignment list with "Grade" button (teacher only) |
| `frontend/src/app/(dashboard)/classes/[classId]/sessions/[sessionId]/assignments/[assignmentId]/grade/page.tsx` | New dedicated grade page |
| `frontend/src/types/grade.ts` | Update `Grade` interface frontend type: `score: string \| null` |

---

## 5. Out of Scope for Plan 1

- Student view of assignments (Plan 3)
- Submission workflow (`StudentSubmission` table not used here)
- Grade history or audit trail
- `PeriodGrade` aggregation
- Announcements
