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

The `Tab` type union in `[id]/page.tsx` must be extended to include the three new keys:
```ts
type Tab = 'Overview' | 'Medical' | 'Enrollments' | 'ReportCard' | 'AcademicHistory'
         | 'Courses' | 'Schedule' | 'Enroll';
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
- Flat (non-wizard) form — reuses field components from `AddStudentModal` steps where appropriate.
- `username` field rendered as read-only plain text — not an input.
- On success, re-fetches and refreshes the student data in the detail page.
- Component: `EditStudentModal.tsx`.

**Editable fields** (maps to the existing `PUT /api/students/:id` endpoint — `UpdateStudentInput`):

| Field | Section |
|-------|---------|
| `firstName`, `lastName` | Personal |
| `phoneNumber`, `dateOfBirth`, `gender` | Personal |
| `address`, `city`, `state`, `postalCode`, `country`, `nationality` | Personal |
| `profilePictureUrl` | Personal |
| `enrollmentDate`, `status` | Academic |
| `bloodGroup` | Health (legacy — top-level on Student) |
| `emergencyContactName`, `emergencyContactPhone`, `emergencyContactRelationship` | Emergency |
| `medicalConditions`, `allergies` | Medical |

Fields **not** included in the edit modal (require separate flows or are immutable):
- `email` — changing email is a separate security-sensitive action, out of scope.
- `studentNumber` — immutable after creation.
- `username` — immutable, shown read-only.
- Structured `emergencyContacts[]` and `health` sub-objects — managed through existing tabs.

If future requirements demand editing `email` or extending `UpdateStudentInput`, that is a separate backend change.

---

### Reset Password

- **Button placement:** Header card, visible to Administrators only.
- **Flow:**
  1. Admin clicks "Reset Password".
  2. Confirmation dialog: "This will invalidate the current password. Continue?"
  3. On confirm, `POST /api/students/:id/reset-password` is called.
  4. Response `{ tempPassword: string }` is displayed in a one-time amber panel with a copy button — identical in style to the post-creation success screen.
  5. Panel closes on dismiss; password is never retrievable again from the UI.
- **Component:** `ResetPasswordButton.tsx` accepts `resourceType: 'student' | 'teacher'` and `resourceId: number` — constructs the correct endpoint (`/api/students/:id/reset-password` or `/api/teachers/:id/reset-password`).
- **Teachers:** Same button added to the teacher detail header card.

**Backend — route registration:**
- Add to `student.routes.ts`: `router.post('/:id/reset-password', authenticate, authorize('Administrator'), studentController.resetPassword)`
- Add to `teacher.routes.ts`: `router.post('/:id/reset-password', authenticate, authorize('Administrator'), teacherController.resetPassword)`

**Backend — service function** (shared utility):
```ts
// src/utils/generateTempPassword.ts
export function generateTempPassword(): string  // 12-char random alphanumeric+symbols

// src/services/user.service.ts (or inline in student/teacher service)
async function resetPassword(userId: number): Promise<{ tempPassword: string }>
  // 1. generateTempPassword()
  // 2. bcrypt.hash(tempPassword, 10)
  // 3. prisma.user.update({ where: { userId }, data: { passwordHash } })
  // 4. return { tempPassword }  — plain text, never persisted
```

**Response:** `200 { tempPassword: string }`
**Errors:** `404` if student/teacher not found, `403` if not Administrator (handled by `authorize` middleware).

---

### Enroll in Academic Year Tab

**State determination:** On mount and on every academic year dropdown change, fetch:
`GET /api/students/:id/enrollment-status?academicYearId=X`

Response contract:
```ts
// Not enrolled:
null

// Already enrolled:
{
  historyId: number;
  gradeLevel: string;   // e.g. "Grade 10 — Secondary"
  section: string;      // e.g. "Section A"
  status: GradeLevelHistoryStatus;
  paymentProofUrl: string | null;
}
```

Route belongs in `student.routes.ts`:
`router.get('/:id/enrollment-status', authenticate, authorize('Administrator', 'Teacher'), studentController.enrollmentStatus)`

---

**State A — Not enrolled:**

1. **Academic Year** dropdown — `GET /api/academic-years` (existing).
2. **Grade Level** dropdown — `GET /api/grade-levels?academicYearId=X` (new query param). Returns grade levels that have at least one section for that academic year.
3. **Section** dropdown — `GET /api/sections?gradeLevelId=X&academicYearId=X` (new query params). Returns sections for that grade level and year.
4. **Payment proof** upload — drag-and-drop, PNG/JPG/PDF up to 10 MB. File is uploaded to `POST /api/upload` first; the returned URL is held in component state, then submitted with the enrollment payload.
5. **Confirm Enrollment** — `POST /api/grade-history` with `{ studentId, sectionId, academicYearId, paymentProofUrl }`.

**State B — Already enrolled:**
- Academic Year dropdown remains active.
- Read-only info card: Grade Level, Section, Status badge, Payment Proof link (uses `paymentProofUrl` directly).
- Yellow callout: "Need to change the section? Go to Grade Levels." — links to `/grade-levels`.
- No form controls or submit button.

**Backend — endpoint extensions required:**
- `GET /api/grade-levels` — add optional `?academicYearId=X` query param: filter to grade levels that have sections in that year (join through `Section`).
- `GET /api/sections` — add optional `?gradeLevelId=X&academicYearId=X` query params.
- `POST /api/grade-history` — extend `CreateHistoryInput` in the service, the Prisma `create` call, and the validator to accept `paymentProofUrl?: string`. All three layers must be updated.

---

### SchoolCalendar Component

**Location:** `src/components/common/SchoolCalendar.tsx`

**Props:**
```ts
interface CalendarEvent {
  id: string | number;
  title: string;
  date: string;          // ISO date YYYY-MM-DD
  startTime?: string;    // HH:MM
  endTime?: string;
  type: 'class' | 'event' | 'assignment';  // assignment reserved for future
}

interface SchoolCalendarProps {
  events: CalendarEvent[];
  defaultView?: 'month' | 'week' | 'day';
}
```

**Views:**
- **Month:** 7-column grid (Mon–Sun). Each day cell shows up to 2 event pills; overflow shows "+N more". Today highlighted with a filled primary-color circle on the date number.
- **Week:** 7-column time grid, 08:00–18:00, 30-minute slot intervals. Events rendered as positioned blocks sized by duration. Overlapping events (same time slot) render side-by-side at equal width. Events outside 08:00–18:00 are clipped to the boundary row.
- **Day:** Single-column time grid, same 30-minute slot layout as week view.

**Controls:** Month/Week/Day toggle, prev/next arrows, Today button.

**Built with:** `date-fns` (already installed). No additional calendar library.

**Color coding:**
- `class` → blue (`bg-blue-100 text-blue-800`)
- `event` → yellow (`bg-yellow-100 text-yellow-800`)
- `assignment` → pink (`bg-pink-100 text-pink-800`) — reserved, not yet wired

**Data sources for student schedule tab:**
1. Student's enrolled classes — `scheduleDays`, `startTime`, `endTime` from the `Class` model. Each class with `scheduleDays` (e.g., `"Mon,Wed,Fri"`) and a start/end time is expanded into recurring `CalendarEvent` entries for every matching weekday within the current term's date range.
2. School events — `GET /api/events` (existing endpoint).

**Reuse:** The same component will be used in the teacher schedule tab in a future iteration, replacing the existing `TeacherSchedule` table.

---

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
  teacherName?: string;        // concatenated from teacher.user.firstName + lastName
  enrollmentStatus?: string;   // from enrollment.status
  // teacher-only
  sectionLabel?: string;       // e.g. "Grade 10 – Section A"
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

**Data mapping note:** Both source APIs return nested objects that must be transformed into flat `CourseRow[]` before passing to the component. `isCurrentTerm` is derived by comparing the term's `isCurrent` flag (available on the `Term` model). `teacherName` requires string concatenation from `class.teacher.user.firstName + ' ' + lastName`.

**Student data source:** `GET /api/students/:id/enrollments` → transform → `CourseRow[]`.
**Teacher data source:** `GET /api/teachers/:id/classes` → transform → `CourseRow[]`.

---

## Backend Changes

### Schema Migration

```prisma
model StudentGradeLevelHistory {
  // ... existing fields unchanged ...
  paymentProofUrl String? @map("payment_proof_url") @db.VarChar(500)
}
```

Run `prisma migrate dev` to generate and apply the migration.

### New Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/upload` | Admin, Teacher | Upload file via multipart/form-data (field: `file`); returns `{ url: string }` |
| `POST` | `/api/students/:id/reset-password` | Admin | Generate + return new temp password |
| `POST` | `/api/teachers/:id/reset-password` | Admin | Generate + return new temp password |
| `GET` | `/api/students/:id/enrollment-status` | Admin, Teacher | Returns enrollment record for `?academicYearId=X` or `null` |

### Upload Service

**New files:**
- `src/routes/upload.routes.ts` — registers `POST /api/upload` with multer middleware + auth.
- `src/services/upload.service.ts` — pluggable `StorageProvider` implementation.

Register in `app.ts`: `app.use('/api', uploadRouter)`.

**Multer config:** memory storage, field name `file`, 10 MB file size limit enforced at middleware level (`limits: { fileSize: 10 * 1024 * 1024 }`).

**`StorageProvider` interface:**
```ts
interface StorageProvider {
  upload(file: Express.Multer.File): Promise<{ url: string }>;
}
```

Active provider selected via `STORAGE_PROVIDER` env var:
- `local` (default) — saves file to `uploads/<uuid>-<originalname>`, served at `/uploads/<filename>` via `express.static('uploads')` registered in `app.ts`. Returned `url` is an absolute URL constructed from `BACKEND_URL` env var: `${process.env.BACKEND_URL}/uploads/<filename>`.
- `s3`, `gcs`, `azure` — stubs that throw `"Provider not configured"` until implemented.

### Password Reset Service

Shared utility at `src/utils/generateTempPassword.ts`:
- Generates 12-char cryptographically random password (alphanumeric + symbols) using `crypto.randomBytes`.
- Hashes with `bcrypt.hash(password, 10)`.
- Saves hash to `user.passwordHash` via Prisma.
- Returns `{ tempPassword }` — plain text, returned once, never stored.

### Existing Endpoint Extensions

- `GET /api/grade-levels` — add `?academicYearId` optional query param in controller + service.
- `GET /api/sections` — add `?gradeLevelId` and `?academicYearId` optional query params.
- `POST /api/grade-history` — update `CreateHistoryInput` (service interface), the Prisma `create` call, and the request validator to accept and persist `paymentProofUrl?: string`.

---

## i18n

New translation keys needed in `students.json` for **`en`, `fr`, and `es`**:

```json
{
  "tabCourses": "Courses",
  "tabSchedule": "Schedule",
  "tabEnroll": "Enroll",
  "username": "Username",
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

Note: `"editStudent"` already exists in all locale files — do not duplicate.

New keys for `teachers.json` in **`en`, `fr`, and `es`**:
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
- [ ] Translations render correctly in `en`, `fr`, and `es` for all existing keys.
- [ ] Student update (`PUT /api/students/:id`) works from the backend.

New feature smoke tests:

- [ ] Reset Password returns a temp password and displays it in the amber panel with copy button.
- [ ] Enrolling a student in a new academic year creates a `StudentGradeLevelHistory` record.
- [ ] Attempting to enroll in an already-enrolled year shows State B (read-only) — not a form error.
- [ ] Payment proof file upload accepts PNG/JPG/PDF and rejects files over 10 MB.
- [ ] SchoolCalendar switches correctly between month, week, and day views.
- [ ] Courses tab renders for a student with active enrollments and an empty state otherwise.
- [ ] Edit student modal pre-populates all editable fields and saves changes via `PUT /api/students/:id`.
- [ ] Username is read-only in both Overview tab and Edit modal.

---

## Out of Scope

- Assignment calendar entries (data model not yet defined — slot reserved in `SchoolCalendar`).
- Full teacher module refactor (only the Courses tab is touched; `TeacherSchedule` table remains as-is).
- Cloud storage integration (upload service stub is sufficient for now).
- Email as an editable field (separate security-sensitive flow).
- Parent portal / student self-service views.
