# Students Module — Design Spec

**Date:** 2026-03-15
**Branch:** feat-008-students-module
**Status:** Approved

---

## Overview

This spec covers the complete overhaul and extension of the Students module. It encompasses validation of existing functionality, new features on the student detail page, a reusable calendar component, a shared courses table, a pluggable file upload service, and a password reset flow applicable to both students and teachers.

---

## Goals

1. Validate existing CRUD, translations, and the creation flow (username + temp password display on success).
2. Add Edit student modal with username as read-only field.
3. Add Reset Password action for students and teachers (generates new temp password, displayed once).
4. Add Enroll in Academic Year tab with cascading dropdowns, payment proof upload, and duplicate-enrollment guard.
5. Add Schedule tab with a reusable `SchoolCalendar` component (monthly / weekly / daily views) showing class schedule and school events.
6. Add Courses tab using a shared `CoursesTable` component (also adopted by the teachers module).
7. Retain all existing tabs unchanged: Overview, Medical, Enrollments, Report Card, Academic History.

---

## Frontend Architecture

### File Structure

```
src/
  app/(dashboard)/students/[id]/page.tsx          ← refactored: thin orchestrator
  components/
    students/
      tabs/
        OverviewTab.tsx                            ← extracted from current page
        MedicalTab.tsx                             ← extracted
        EnrollmentsTab.tsx                         ← extracted
        ReportCardTab.tsx                          ← extracted
        AcademicHistoryTab.tsx                     ← extracted
        CoursesTab.tsx                             ← NEW
        ScheduleTab.tsx                            ← NEW
        EnrollAcademicYearTab.tsx                  ← NEW
      EditStudentModal.tsx                         ← NEW
      ResetPasswordButton.tsx                      ← NEW (shared with teachers)
    teachers/
      tabs/
        CoursesTab.tsx                             ← NEW (replaces inline courses table)
    common/
      SchoolCalendar.tsx                           ← NEW reusable calendar
      CoursesTable.tsx                             ← NEW shared courses table
  lib/
    students.api.ts                                ← extended with new API calls
```

### Detail Page — Tab Set

Tabs rendered in order:

| # | Key | Label | State |
|---|-----|-------|-------|
| 1 | `Overview` | Overview | Existing |
| 2 | `Medical` | Medical | Existing |
| 3 | `Enrollments` | Enrollments | Existing |
| 4 | `ReportCard` | Report Card | Existing |
| 5 | `AcademicHistory` | Academic History | Existing |
| 6 | `Courses` | Courses | **New** |
| 7 | `Schedule` | Schedule | **New** |
| 8 | `Enroll` | Enroll | **New** |

### Header Card Changes

- Add **Edit** button (Admin only) — opens `EditStudentModal`.
- Add **Reset Password** button (Admin only) — triggers `ResetPasswordButton` confirm-and-display flow.
- Display **username** as a read-only `<code>` field in the Overview tab alongside existing fields.
- Username is never editable from this page or the edit modal.

---

## Feature Designs

### Edit Student Modal

- Mirrors the teacher edit pattern: button in header opens an inline modal.
- Contains a form pre-populated with all editable student fields (personal info, academic info, status).
- `username` field is rendered as read-only plain text — not an input.
- On success, refreshes the student data in the detail page.
- Component: `EditStudentModal.tsx`. Internally reuses the same step fields from `AddStudentModal` steps where possible, but as a flat (non-wizard) form.

### Reset Password

- **Button placement:** Header card, visible to Administrators only.
- **Flow:**
  1. Admin clicks "Reset Password".
  2. Confirmation dialog appears: "This will invalidate the current password. Continue?"
  3. On confirm, `POST /api/students/:id/reset-password` is called.
  4. Response `{ tempPassword: string }` is displayed in a one-time amber panel with a copy button — identical in style to the post-creation success screen.
  5. Panel closes on dismiss; password is never retrievable again from the UI.
- **Component:** `ResetPasswordButton.tsx` accepts `resourceType: 'student' | 'teacher'` and `resourceId: number` — hits the correct endpoint for each.
- **Teachers:** Same button added to the teacher detail header card.

### Enroll in Academic Year Tab

**Two states, determined by `GET /api/students/:id/enrollment-status?academicYearId=X`:**

**State A — Not enrolled:**
- Academic Year dropdown (all years).
- Grade Level dropdown — populated after academic year is selected (filtered by year's available sections).
- Section dropdown — populated after grade level is selected.
- Payment proof upload: drag-and-drop area accepting PNG, JPG, PDF up to 10 MB. File is uploaded via `POST /api/upload` before form submission; the returned URL is submitted with the enrollment payload.
- "Confirm Enrollment" button — calls `POST /api/grade-history` with `{ studentId, sectionId, academicYearId, paymentProofUrl }`.

**State B — Already enrolled:**
- Academic Year dropdown remains active (user can check other years).
- Read-only info card showing: Grade Level, Section, Status (badge), Payment Proof link.
- Yellow callout: "Need to change the section? Go to Grade Levels." with a direct link to `/grade-levels`.
- No form controls or submit button.

**Validation:**
- Backend enforces the `@@unique([studentId, academicYearId])` constraint on `StudentGradeLevelHistory`.
- Frontend checks `enrollment-status` on academic year change and switches state accordingly.

### SchoolCalendar Component

**Location:** `src/components/common/SchoolCalendar.tsx`

**Props:**
```ts
interface CalendarEvent {
  id: string | number;
  title: string;
  date: string;          // ISO date
  startTime?: string;    // HH:MM
  endTime?: string;
  type: 'class' | 'event' | 'assignment';  // assignment reserved for future
  color?: string;
}

interface SchoolCalendarProps {
  events: CalendarEvent[];
  defaultView?: 'month' | 'week' | 'day';
}
```

**Views:**
- **Month:** 7-column grid. Each day cell shows up to 2 event pills (overflow truncated with "+N more"). Today highlighted with primary color indicator.
- **Week:** 7-column time grid (08:00–18:00), events rendered as blocks at their time slot.
- **Day:** Single-column time grid, same format as week but for one day.

**Controls:** Month/Week/Day toggle, prev/next navigation arrows, Today button.

**Built with:** `date-fns` (already installed). No additional calendar library dependency.

**Color coding:**
- `class` → blue (`#dbeafe` / `#1d4ed8`)
- `event` → yellow (`#fef3c7` / `#92400e`)
- `assignment` → pink (`#fce7f3`) — reserved, not yet wired

**Data sources for student schedule tab:**
1. Student's enrolled classes (`scheduleDays`, `startTime`, `endTime` from `Class` model) — converted to recurring `CalendarEvent[]` entries.
2. School events from `GET /api/events`.

**Reuse:** The same component will be used in the teacher schedule tab in a future iteration, replacing the existing `TeacherSchedule` table.

### Courses Tab (Shared CoursesTable)

**Shared component:** `src/components/common/CoursesTable.tsx`

```ts
interface CourseRow {
  courseId: number;
  courseName: string;
  courseCode: string;
  termName: string;
  isCurrentTerm: boolean;
  // student-only
  teacherName?: string;
  enrollmentStatus?: string;
  // teacher-only
  sectionLabel?: string;
  currentEnrollment?: number;
  maxCapacity?: number;
}

interface CoursesTableProps {
  rows: CourseRow[];
  variant: 'student' | 'teacher';
  subtitle?: string;
}
```

- `variant: 'student'` renders columns: Course, Term, Teacher, Status.
- `variant: 'teacher'` renders columns: Course, Term, Section, Capacity.
- Both share the current-term badge style.

**Student data source:** `GET /api/students/:id/enrollments` — already exists, maps to `CourseRow[]`.
**Teacher data source:** `GET /api/teachers/:id/classes` — already exists, maps to `CourseRow[]`.

---

## Backend Changes

### Schema Migration

```prisma
model StudentGradeLevelHistory {
  // existing fields ...
  paymentProofUrl String? @map("payment_proof_url") @db.VarChar(500)
}
```

### New Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/upload` | Admin, Teacher | Upload a file; returns `{ url: string }` |
| `POST` | `/api/students/:id/reset-password` | Admin | Generate + return new temp password |
| `POST` | `/api/teachers/:id/reset-password` | Admin | Generate + return new temp password |
| `GET` | `/api/students/:id/enrollment-status` | Admin, Teacher | Returns current enrollment for `?academicYearId=X` or `null` |

### Upload Service

**File:** `src/services/upload.service.ts`

Implements a `StorageProvider` interface with a single method:
```ts
interface StorageProvider {
  upload(file: Express.Multer.File): Promise<{ url: string }>;
}
```

Active provider selected via `STORAGE_PROVIDER` env var:
- `local` (default) — saves to `uploads/` directory, serves via static middleware.
- `s3`, `gcs`, `azure` — stubs that throw `"Provider not configured"` until implemented.

This allows the frontend to work end-to-end without blocking on a cloud provider decision.

### Password Reset Service

- Generates a cryptographically random temporary password (12 chars, alphanumeric + symbols).
- Hashes with bcrypt and saves to `user.passwordHash`.
- Returns `{ tempPassword }` — plain text returned once in the response, never persisted.
- Identical logic shared between student and teacher reset handlers.

### Existing Endpoint Extensions

- `POST /api/grade-history` — extend to accept optional `paymentProofUrl` in the request body.

---

## i18n

New translation keys needed in `students.json` (both `en` and `fr`):

```json
{
  "tabCourses": "Courses",
  "tabSchedule": "Schedule",
  "tabEnroll": "Enroll",
  "username": "Username",
  "editStudent": "Edit Student",
  "resetPassword": "Reset Password",
  "resetPasswordConfirm": "This will invalidate the current password. Continue?",
  "enrollAcademicYear": "Enroll in Academic Year",
  "alreadyEnrolled": "Student is already enrolled for this academic year",
  "reassignNote": "Need to change the section?",
  "reassignDesc": "Section reassignment must be done through the Grade Levels module.",
  "goToGradeLevels": "Go to Grade Levels",
  "paymentProof": "Payment Proof",
  "confirmEnrollment": "Confirm Enrollment",
  "uploadInstruction": "Click to upload or drag and drop",
  "uploadHint": "PNG, JPG, PDF up to 10 MB"
}
```

New keys for `teachers.json`:
```json
{
  "resetPassword": "Reset Password",
  "resetPasswordConfirm": "This will invalidate the current password. Continue?"
}
```

---

## Validation & Existing Features Checklist

Before implementing new features, verify:

- [ ] Student list page renders with search, status filter, pagination.
- [ ] `AddStudentModal` 5-step wizard completes without TS errors.
- [ ] Post-creation success screen shows username and temp password with copy button.
- [ ] Student detail page loads all 5 existing tabs without errors.
- [ ] Translations render correctly in both `en` and `fr` for all existing keys.
- [ ] Student update (`PUT /api/students/:id`) works from the backend.

---

## Out of Scope

- Assignment calendar entries (data model not yet defined — slot reserved in `SchoolCalendar`).
- Full teacher module refactor (only the Courses tab is touched; `TeacherSchedule` table remains as-is).
- Payment provider or cloud storage integration (upload service stub is sufficient for now).
- Parent portal / student self-service views.
