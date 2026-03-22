# Schedule, Class Session & School Levels Design

**Date:** 2026-03-22
**Branch:** feat/011-implement-class-module
**Status:** Approved

---

## Overview

This spec covers three interconnected features:

1. **Schedule Module** — a visual weekly schedule builder for admins to assign courses to sections, per term
2. **Class Session Module** — a teacher-facing class management page for logging session topics, attendance, homework, and materials
3. **Settings: School Levels Tab** — per-school-level recess time configuration used by the schedule builder

It also addresses the **Enrollment batch process** — how students are automatically enrolled into classes and kept in sync throughout the academic year.

---

## 1. Database Schema Changes

### 1.1 `SchoolLevel` — add recess fields

```prisma
model SchoolLevel {
  // existing fields...
  recessStartTime String? @map("recess_start_time") // e.g. "10:00"
  recessEndTime   String? @map("recess_end_time")   // e.g. "10:30"
}
```

Recess applies to all weekdays for that school level. Stored as plain time strings (HH:mm), consistent with existing time field patterns. Nullable — school levels with no recess configured simply have no locked band on the schedule grid.

### 1.2 `Class` — remove flat schedule fields, make `sectionId` required

**Remove:** `scheduleDays`, `startTime`, `endTime`, `roomNumber`
**Keep:** `courseId`, `termId`, `teacherId`, `sectionId`, `className`, `maxCapacity`, `currentEnrollment`

`sectionId` is changed from `Int?` to `Int` (non-nullable). The schedule builder requires a section before rendering; a `Class` without a section is invalid in the new model and would break enrollment batch logic.

`Class` becomes a clean **course assignment**: the relation between a Course, a Section, a Teacher, and a Term. Schedule detail moves to `ScheduleSlot`.

### 1.3 New `ScheduleSlot` model

```prisma
enum DayOfWeek {
  Monday
  Tuesday
  Wednesday
  Thursday
  Friday
}

model ScheduleSlot {
  scheduleSlotId Int       @id @default(autoincrement()) @map("schedule_slot_id")
  classId        Int       @map("class_id")
  dayOfWeek      DayOfWeek @map("day_of_week")
  startTime      String    @map("start_time")  // "08:00"
  endTime        String    @map("end_time")    // "09:00"
  roomNumber     String?   @map("room_number") @db.VarChar(20)
  createdAt      DateTime  @default(now()) @map("created_at")
  updatedAt      DateTime  @updatedAt @map("updated_at")

  class    Class          @relation(fields: [classId], references: [classId], onDelete: Cascade)
  sessions ClassSession[]

  @@unique([classId, dayOfWeek])
  @@map("schedule_slots")
}
```

**Limitation:** One slot per class per weekday — a course meeting twice on the same day (double-period split) is out of scope for this iteration.

**Room conflict:** Room double-booking is not enforced at the DB or API level in this iteration — it is treated as advisory. Room numbers are informational.

**DayOfWeek enum** will generate a new PostgreSQL enum type `"DayOfWeek"` in the Prisma migration. Review migration output for naming conflicts before applying.

### 1.4 New `ClassSession` model

```prisma
model ClassSession {
  classSessionId Int      @id @default(autoincrement()) @map("class_session_id")
  scheduleSlotId Int      @map("schedule_slot_id")
  date           DateTime @map("date") @db.Date
  topic          String?  @map("topic") @db.VarChar(300)
  notes          String?  @map("notes") @db.Text
  createdBy      Int      @map("created_by")   // references User.userId
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")

  scheduleSlot ScheduleSlot @relation(fields: [scheduleSlotId], references: [scheduleSlotId], onDelete: Cascade)
  creator      User         @relation("SessionCreator", fields: [createdBy], references: [userId], onDelete: Restrict)
  assignments  Assignment[]

  @@unique([scheduleSlotId, date])
  @@map("class_sessions")
}
```

`createdBy` references `User.userId` (not `Teacher.teacherId`) so that admins who are not also teacher records can create sessions. The `User` model gains a back-relation: `createdSessions ClassSession[] @relation("SessionCreator")`.

**Session date validation:** The backend validates that `date` falls within the containing `Term.startDate`–`Term.endDate`. Dates outside the term are rejected with `422`.

**Sessions are created lazily** — when a teacher or admin first logs content for a given date. No bulk pre-generation.

### 1.5 `Assignment` — add optional session link

```prisma
model Assignment {
  // existing fields...
  classSessionId Int? @map("class_session_id")

  classSession ClassSession? @relation(fields: [classSessionId], references: [classSessionId], onDelete: SetNull)
}
```

Homework created from a ClassSession sets `classSessionId`. Freestanding assignments (exams, projects) leave it null. Deleting a session nulls `classSessionId` on linked assignments via `SetNull` — the assignments are not deleted.

### 1.6 `CourseMaterial` — add optional session link

```prisma
model CourseMaterial {
  // existing fields...
  classSessionId Int? @map("class_session_id")

  classSession ClassSession? @relation(fields: [classSessionId], references: [classSessionId], onDelete: SetNull)
}
```

Materials can be uploaded at the class level (no session link) or scoped to a specific session. The session detail's Materials sub-section shows materials where `classSessionId = session.classSessionId`. The full class material list (existing `GET /classes/:classId/materials`) remains unchanged.

### 1.7 `Enrollment` — no structural change

Enrollments are batch-created and synced programmatically. The existing `status` enum (`Enrolled`, `Dropped`, `Completed`) supports logical removal. No physical deletes ever.

`Class.currentEnrollment` is updated by the enrollment batch and sync: after upserting enrollments, recount `Enrollment` records with `status = Enrolled` for that class and update `Class.currentEnrollment`.

---

## 2. Schedule Builder (`/schedule`)

### 2.1 Access control

`Administrator` role required for all schedule builder interactions (create, edit, delete slots). Teachers and other roles have read-only access to their own section's schedule (view only, no edit controls rendered).

### 2.2 Layout

A continuous **time-grid** (Google Calendar style):

- **Columns:** Monday–Friday
- **Rows:** Continuous time axis, **07:00–15:00** (hardcoded range for this iteration — configurable range is out of scope)
- **Recess band:** Auto-rendered as a locked, non-assignable stripe based on `SchoolLevel.recessStartTime/recessEndTime` of the selected section's grade level. Visually distinct (amber background), cannot receive click events
- **Section + Term selectors** at the top of the page (required before grid renders)
- **Existing slots** render as colored blocks showing course name + teacher name, clickable to edit or delete

### 2.3 Creating/editing a slot

Clicking any empty area of the grid opens a **modal** with:

- Course (dropdown, filtered to courses available for the section's grade level)
- Teacher (dropdown, filtered to teachers not conflicting at that day/time in the selected term)
- Day of week (pre-filled from click position)
- Start time (pre-filled from click position)
- End time (time picker)
- Room number (optional text field)

### 2.4 Conflict validation (backend)

All checks are scoped to the same `termId`. Time overlap condition: `A.startTime < B.endTime AND A.endTime > B.startTime`.

| Rule | Condition | HTTP |
|---|---|---|
| Teacher conflict | Same `teacherId` + same `dayOfWeek` + overlapping time in any slot of same term | `422` |
| Section conflict | Same `sectionId` + same `dayOfWeek` + overlapping time in same term | `422` |
| Recess overlap | Slot time overlaps with section's school level recess window | `422` |
| Duplicate slot | Same `classId` + same `dayOfWeek` already exists | `422` |

**Rich error payload** — the frontend reconstructs the user-facing message from the `error` code and `detail` object using i18n keys. The `message` field is for developer/logging use only and must not be rendered directly.

```json
{
  "error": "TEACHER_CONFLICT",
  "message": "Teacher conflict on Monday 08:00–09:00 [dev only]",
  "detail": {
    "teacherName": "Mr. García",
    "courseName": "Mathematics",
    "gradeLevelName": "3rd Grade",
    "sectionName": "Section A",
    "dayOfWeek": "Monday",
    "startTime": "08:00",
    "endTime": "09:00"
  }
}
```

The frontend uses `t('schedule.errors.TEACHER_CONFLICT', detail)` to produce the localized message in the modal.

### 2.5 Deletion policy for slots

Before deleting a `ScheduleSlot`, the backend checks whether any `ClassSession` records exist for that slot. If sessions exist, the delete is **rejected with `422`** and a message explaining that logged sessions exist. The admin must contact support or use a future archive feature. This prevents silent data loss via cascade.

If no sessions exist, the slot is deleted. The parent `Class` record is **never automatically deleted** when the last slot is removed — it is retained (an empty class assignment is valid, e.g., when rebuilding a schedule mid-term). `Class` deletion is a separate, explicit action governed by the policy in Section 5.3.

### 2.6 Side-by-side schedule comparison

A **"⇔ Compare"** button in the page header toggles comparison mode:

- The editing grid shifts to the **left half** of the layout
- A **read-only comparison panel** appears on the right half, sharing the same 07:00–15:00 time axis and recess band
- The comparison panel has its own **Grade Level + Section dropdowns** — defaults to same grade level, different section; any section from any grade level can be selected
- The comparison panel's **term is locked to match the left panel's term** (no independent term selector)
- Toggle off restores full-width editing grid

---

## 3. Class Management Page (`/classes/[classId]`)

### 3.1 Access control

- **Teachers:** own classes only. Ownership check is implemented at the controller level: the controller fetches the `Teacher` record where `userId = req.user.userId`. If no `Teacher` record exists for that user (misconfigured role), the controller returns `403 Forbidden`. If a teacher record exists, it checks `Class.teacherId === teacher.teacherId`. Applied on all GET, POST, PUT operations for sessions, attendance, and homework under this class.
- **Admins:** any class, no ownership restriction.

### 3.2 Session-first layout

**Header:** Course name, section, teacher, term, schedule summary (days + times)

**Left panel — session timeline:**
- Chronological list of `ClassSession` records, sorted date descending
- Each entry shows: date, topic (truncated), homework indicator
- "+ Log session" button opens a **date picker bounded to the containing term's date range** → creates a new `ClassSession`
- Clicking a session loads its detail in the right panel

**Right panel — session detail (4 sub-sections):**

**1. Topic & Notes**
Text field for topic (VarChar 300), textarea for notes.

**2. Attendance**
Full student roster from `Enrollment` records (status = `Enrolled`) for this class. Each row: student name + status selector (`Present` / `Absent` / `Late` / `Excused`). **"Mark all Present"** bulk action button at the top.

Writes to the existing `Attendance` table using **upsert semantics** keyed on `(enrollmentId, attendanceDate)`. If an attendance record already exists for that student + date (marked via another entry point), the session view overwrites it. Last write wins.

`PUT /classes/:classId/sessions/:sessionId/attendance` accepts the full roster and upserts all records in a single transaction.

**3. Homework**
List of `Assignment` records where `classId` matches and `classSessionId = this session`. "+ Add homework" button opens the existing Assignment form pre-filled with `classId` and `classSessionId`, `assignmentType` defaulted to `Homework`.

**4. Materials**
List of `CourseMaterial` records where `classSessionId = this session`. Upload or link button creates a new material with `classId` and `classSessionId` set. Full class materials (no session scope) remain accessible from a separate class-level materials view.

---

## 4. Settings — School Levels Tab

A new **"School Levels"** tab added to `/settings`, visible and editable by **admins only**. Sits alongside the existing Profile and Change Password tabs.

**Content:** The three school levels (Initial, Primary, Secondary) rendered as editable cards. Each card exposes:

- `name` (text field)
- `description` (textarea)
- **Recess** time range: `recessStartTime` + `recessEndTime` (time pickers, HH:mm format)

School levels are **seeded, not user-created** — no add/delete controls. Each card has its own Save button. The save action calls `PATCH /school-levels/:id` as defined in Section 6 — the single authoritative update endpoint for school level fields including recess.

---

## 5. Enrollment Batch Process

### 5.1 Activation pre-flight + confirmation

Two sequential HTTP calls separate the warning display from the batch execution:

**Step 1 — Pre-flight:** `GET /academic-years/:id/activate/preflight` (Administrator)

Returns:
```json
{
  "sectionsWithNoSchedule": [
    { "sectionId": 12, "sectionName": "Section A", "gradeLevelName": "3rd Grade" }
  ],
  "totalSectionsToEnroll": 8,
  "totalStudentsToEnroll": 147
}
```

The frontend uses this response to build the confirmation modal. If `sectionsWithNoSchedule` is empty, the schedule warning block is hidden.

**Step 2 — Execute:** `POST /academic-years/:id/activate` (Administrator)

Called only after admin confirms the modal. Runs the status update + enrollment batch in a single transaction.

**Warning trigger condition:** `sectionsWithNoSchedule.length > 0` → show schedule warning block.

**Two-part confirmation modal:**

> ⚠️ **Schedule warnings** *(only shown if sectionsWithNoSchedule is non-empty)*
> The following sections have no schedule configured: [list by grade level + section name]
> Students will be enrolled but will have no timetable. You can configure schedules from the Schedule Builder.

> ℹ️ **Enrollment**
> Activating this year will automatically enroll all students currently assigned to a section into their classes across all terms.

*[Cancel] [Proceed anyway]*

**Batch algorithm** (runs in a single transaction with the status update):

For each `Section` of the academic year:
  → For each `Term` of that academic year (all terms, not just `isCurrent`):
    → For each `Class` where `sectionId` matches and `termId` matches:
      → For each `StudentGradeLevelHistory` where `sectionId` matches, `academicYearId` matches, and `status = InProgress`:
        → Upsert `Enrollment` (`studentId`, `classId`, `enrollmentDate = today`, `status = Enrolled`)

After batch completes: recount `Enrolled` enrollments per class and update `Class.currentEnrollment`.

### 5.2 Mid-year sync

`POST /sections/:sectionId/sync-enrollments` — requires `Administrator` role.

**Surfaced on:** Section detail page as a "Sync Enrollments" button with confirmation modal:
> *"This will add newly enrolled students and mark students who have left as Dropped. Existing grades and attendance will not be affected."*

**Sync trigger:** Manual only — admins trigger explicitly. Not auto-called on student section assignment.

**Sync algorithm:**

For each `StudentGradeLevelHistory` where `sectionId` matches and `academicYearId` = current active year:
- `status = InProgress` → for each `Class` of that section: upsert `Enrollment` with `status = Enrolled` (create if missing, restore if Dropped)
- `status ∈ {Transferred, Dropped}` → for each `Class` of that section: update `Enrollment.status = Dropped` where `status = Enrolled`

After sync: recount `Enrolled` enrollments per affected class and update `Class.currentEnrollment`. Idempotent — safe to run multiple times. No physical deletes.

### 5.3 Class deletion policy

`Class` records with existing `Enrollment` records (in any status) **cannot be deleted**. The delete endpoint returns `422` with a message listing the enrollment count. Admins may only delete classes with zero enrollments. This prevents hard-cascade deletion of student grades, attendance, and submissions.

---

## 6. API Endpoints

All write endpoints require `authenticate` middleware. Role guards noted per endpoint.

### Schedule

| Method | Path | Role | Purpose |
|---|---|---|---|
| `GET` | `/sections/:sectionId/schedule?termId=` | Any authenticated | All ScheduleSlots for a section + term, grouped by classId. Response includes course name, teacher name, day, start/end time, room |
| `POST` | `/classes` | Administrator | Create a Class (course assignment). Body: courseId, sectionId, teacherId, termId, className |
| `GET` | `/classes?sectionId=&termId=` | Any authenticated | List Classes for a section + term |
| `POST` | `/classes/:classId/slots` | Administrator | Add a ScheduleSlot (runs all conflict checks) |
| `PUT` | `/classes/:classId/slots/:slotId` | Administrator | Update a slot's time, room (runs conflict checks) |
| `DELETE` | `/classes/:classId/slots/:slotId` | Administrator | Delete slot — rejected with `422` if ClassSessions exist |

### Class Sessions

| Method | Path | Role | Purpose |
|---|---|---|---|
| `GET` | `/classes/:classId/sessions` | Teacher (own) / Admin | List sessions, sorted date desc. Supports optional `?startDate=&endDate=` filter |
| `POST` | `/classes/:classId/sessions` | Teacher (own) / Admin | Create a session for a date (validated against term dates) |
| `GET` | `/classes/:classId/sessions/:sessionId` | Teacher (own) / Admin | Session detail + linked assignments + linked materials |
| `PUT` | `/classes/:classId/sessions/:sessionId` | Teacher (own) / Admin | Update topic + notes |

Sessions are not deletable via the API. Once created, they form a permanent log. If a session was created in error, the topic and notes can be cleared, but the record is retained.

### Attendance

| Method | Path | Role | Purpose |
|---|---|---|---|
| `GET` | `/classes/:classId/sessions/:sessionId/attendance` | Teacher (own) / Admin | Roster with current attendance status for the session's date |
| `PUT` | `/classes/:classId/sessions/:sessionId/attendance` | Teacher (own) / Admin | Bulk upsert attendance for all students in one transaction |

### Enrollment

| Method | Path | Role | Purpose |
|---|---|---|---|
| `GET` | `/academic-years/:id/activate/preflight` | Administrator | Returns sections with no schedule + enrollment counts for the confirmation modal |
| `POST` | `/academic-years/:id/activate` | Administrator | Sets status = Active + runs enrollment batch in one transaction |
| `POST` | `/sections/:sectionId/sync-enrollments` | Administrator | Mid-year enrollment sync for one section |

### Settings

| Method | Path | Role | Purpose |
|---|---|---|---|
| `PATCH` | `/school-levels/:id` | Administrator | Update school level fields including recessStartTime + recessEndTime (extends existing endpoint, not a separate route) |

---

## 7. i18n

### New namespaces (en / es / fr)

| Namespace | Keys cover |
|---|---|
| `schedule` | Builder UI labels, day names, slot modal field labels, conflict error codes (TEACHER_CONFLICT, SECTION_CONFLICT, RECESS_OVERLAP, DUPLICATE_SLOT) with interpolation vars matching `detail` payload fields, recess label, compare toggle, section/term selectors |
| `classes` | Class list, session timeline labels, session detail sub-section headers, attendance bulk action, "Mark all Present", homework section, materials section, "Log session" button, date picker labels |
| `schoolLevels` | Settings tab label, card field labels (name, description, recess start, recess end), save button, save confirmation |

### Additions to existing namespaces

| Namespace | New keys |
|---|---|
| `settings` | `schoolLevels` tab label |
| `academicYears` | Activation modal — schedule warning heading, schedule warning section list, enrollment notice, proceed button, cancel button |
| `sections` | "Sync Enrollments" button label, sync confirmation modal body + confirm + cancel |

**Conflict error i18n pattern:** Frontend resolves `error` code to an i18n key and interpolates `detail` fields:
```ts
t(`schedule.errors.${error}`, detail)
// e.g. schedule.errors.TEACHER_CONFLICT:
// "{{teacherName}} is already teaching {{courseName}} to {{gradeLevelName}} — {{sectionName}} on {{dayOfWeek}} {{startTime}}–{{endTime}}"
```

---

## 8. Out of Scope (this iteration)

- Drag-to-resize or drag-to-move slots on the schedule grid (click-to-create only)
- Configurable grid time bounds (hardcoded 07:00–15:00)
- Room conflict validation (advisory only)
- Double-period splits on same weekday for same class
- Student-facing class session view
- Parent-facing homework/grade visibility
- Period grade computation automation
- Push notifications for homework assignments
- Auto-trigger enrollment sync on student section assignment (manual only)
