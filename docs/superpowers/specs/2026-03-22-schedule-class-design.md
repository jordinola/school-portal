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

### 1.2 `Class` — remove flat schedule fields

**Remove:** `scheduleDays`, `startTime`, `endTime`, `roomNumber`
**Keep:** `courseId`, `termId`, `teacherId`, `sectionId`, `className`, `maxCapacity`, `currentEnrollment`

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
  scheduleSlotId Int        @id @default(autoincrement()) @map("schedule_slot_id")
  classId        Int        @map("class_id")
  dayOfWeek      DayOfWeek  @map("day_of_week")
  startTime      String     @map("start_time")   // "08:00"
  endTime        String     @map("end_time")     // "09:00"
  roomNumber     String?    @map("room_number")  @db.VarChar(20)
  createdAt      DateTime   @default(now()) @map("created_at")

  class    Class          @relation(fields: [classId], references: [classId], onDelete: Cascade)
  sessions ClassSession[]

  @@unique([classId, dayOfWeek])
  @@map("schedule_slots")
}
```

One `Class` can have multiple `ScheduleSlot`s (e.g., Math on Monday + Wednesday = one Class, two slots). The unique constraint prevents the same course from appearing twice on the same day for the same class assignment.

### 1.4 New `ClassSession` model

```prisma
model ClassSession {
  classSessionId Int      @id @default(autoincrement()) @map("class_session_id")
  scheduleSlotId Int      @map("schedule_slot_id")
  date           DateTime @map("date") @db.Date
  topic          String?  @map("topic") @db.VarChar(300)
  notes          String?  @map("notes") @db.Text
  createdBy      Int      @map("created_by")
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")

  scheduleSlot ScheduleSlot @relation(fields: [scheduleSlotId], references: [scheduleSlotId], onDelete: Cascade)
  creator      Teacher      @relation(fields: [createdBy], references: [teacherId], onDelete: Restrict)
  assignments  Assignment[]

  @@unique([scheduleSlotId, date])
  @@map("class_sessions")
}
```

Sessions are created **lazily** — when a teacher first logs content for a given date. No bulk pre-generation. The unique constraint prevents duplicate sessions for the same slot on the same date.

### 1.5 `Assignment` — add optional session link

```prisma
model Assignment {
  // existing fields...
  classSessionId Int? @map("class_session_id")

  classSession ClassSession? @relation(fields: [classSessionId], references: [classSessionId], onDelete: SetNull)
}
```

Homework created from a ClassSession sets `classSessionId`. Freestanding assignments (exams, projects) leave it null. Grades flow through the existing `Grade` model (Enrollment + Assignment → `pointsEarned`) — no new grading infrastructure needed.

### 1.6 `Enrollment` — no structural change

Enrollments are batch-created and synced programmatically. The existing `status` enum (`Enrolled`, `Dropped`, `Completed`) already supports logical removal. No physical deletes.

---

## 2. Schedule Builder (`/schedule`)

### 2.1 Layout

A continuous **time-grid** (Google Calendar style):

- **Columns:** Monday–Friday
- **Rows:** Continuous time axis (e.g., 07:00–15:00), pixel-proportional to duration
- **Recess band:** Auto-rendered as a locked, non-assignable stripe based on `SchoolLevel.recessStartTime/recessEndTime` of the selected section's grade level. Visually distinct (amber background), cannot be clicked to assign
- **Section + Term selectors** at the top of the page (required before the grid renders)
- **Existing slots** render as colored blocks showing course name + teacher name, clickable to edit or delete

### 2.2 Creating/editing a slot

Clicking any empty area of the grid opens a **modal** with:

- Course (dropdown, filtered to courses available for the section's grade level)
- Teacher (dropdown, filtered to teachers not conflicting at that day/time)
- Day of week (pre-filled from click position)
- Start time (pre-filled from click position)
- End time (time picker)
- Room number (optional text field)

On submit, the backend runs conflict validation before saving.

### 2.3 Conflict validation (backend)

All checks are scoped to the same `termId`. Time overlap condition: `A.startTime < B.endTime AND A.endTime > B.startTime`.

| Rule | Condition | HTTP |
|---|---|---|
| Teacher conflict | Same `teacherId` + same `dayOfWeek` + overlapping time in any other slot | `422` |
| Section conflict | Same `sectionId` + same `dayOfWeek` + overlapping time | `422` |
| Recess overlap | Slot time overlaps with section's school level recess window | `422` |
| Duplicate slot | Same `classId` + same `dayOfWeek` already exists | `422` |

**Rich error payload** (for frontend display):

```json
{
  "error": "TEACHER_CONFLICT",
  "message": "Mr. García is already teaching Mathematics to 3rd Grade — Section A on Monday 08:00–09:00",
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

The modal displays the full detail string inline beneath the conflicting fields.

### 2.4 Side-by-side schedule comparison

A **"⇔ Compare"** button in the page header toggles comparison mode:

- The editing grid shifts to occupy the **left half** of the layout
- A **read-only comparison panel** appears on the right half, sharing the same time axis and recess band
- The comparison panel has its own **Grade Level + Section dropdowns** — defaults to same grade level, different section
- Any section from any grade level can be selected for comparison
- The comparison panel is purely read-only — no click interactions
- Toggle off to restore the full-width editing grid

---

## 3. Class Management Page (`/classes/[classId]`)

### 3.1 Layout — session-first

**Header:** Course name, section, teacher, term, schedule summary (days + time)

**Left panel — session timeline:**
- Chronological list of `ClassSession` records (most recent at top)
- Each entry shows: date, topic (truncated), homework indicator
- "+ Log session" button at the bottom opens a date picker to create a new session
- Clicking a session loads its detail in the right panel

**Right panel — session detail:**

Divided into four sub-sections:

1. **Topic & Notes** — text field for topic, textarea for notes
2. **Attendance** — full student roster (from Enrollments) with per-student status selector (`Present` / `Absent` / `Late` / `Excused`). "Mark all Present" bulk action button at the top of the roster. Writes to the existing `Attendance` table keyed on `enrollmentId + date`
3. **Homework** — list of `Assignment`s linked to this session (`assignmentType: Homework`, `classSessionId` set). "+ Add homework" button opens the existing Assignment form pre-filled with the session's `classId` and `classSessionId`
4. **Materials** — upload or link materials (existing `CourseMaterial` flow, scoped to `classId`)

### 3.2 Access

- **Teachers** see only their own classes
- **Admins** can access any class
- Route: `/classes` (list) → `/classes/[classId]` (detail) → session selected inline in right panel

---

## 4. Settings — School Levels Tab

A new **"School Levels"** tab added to `/settings`, visible to admins only. Sits alongside the existing Profile and Change Password tabs.

**Content:** The three school levels (Initial, Primary, Secondary) rendered as editable cards. Each card exposes:

- `name` (text field)
- `description` (textarea)
- **Recess** time range: `recessStartTime` + `recessEndTime` (time pickers, HH:mm)

School levels are **seeded, not user-created** — no add/delete controls. Save button per card (or global save — implementation detail for the plan phase).

---

## 5. Enrollment Batch Process

### 5.1 Auto-trigger on Academic Year activation

The existing "Mark as Active" action on the Academic Year page is replaced by a dedicated endpoint that runs atomically:

1. Pre-flight check: query all sections of that academic year for `ScheduleSlot` count
2. Show **two-part confirmation modal**:
   - **Schedule warning block** (only if flagged sections exist): lists sections with no schedule by name — non-blocking, admin can proceed
   - **Enrollment notice**: *"Activating this year will automatically enroll all students currently assigned to a section into their term's classes."*
3. On confirm: set `AcademicYear.status = Active` + run enrollment batch in a single transaction

**Batch algorithm:**
For each `Section` of the academic year → for each `StudentGradeLevelHistory` where `sectionId` matches and `academicYearId` matches:
- For each `Class` belonging to that section in the active term → `upsert Enrollment` (create if not exists, skip if already enrolled)

### 5.2 Mid-year sync

**Endpoint:** `POST /sections/:sectionId/sync-enrollments`

**Triggered from:** "Sync Enrollments" button on the Section detail page. Scoped to one section only — no cross-section risk.

**Confirmation modal copy:**
> *"This will add newly enrolled students and mark students who have left as Dropped. Existing grades and attendance will not be affected."*

**Sync algorithm:**
- `StudentGradeLevelHistory.status = InProgress` → ensure `Enrollment` exists with `status = Enrolled` (create or restore)
- `StudentGradeLevelHistory.status ∈ {Transferred, Dropped}` → set all matching `Enrollment` records to `status = Dropped`
- Idempotent — safe to run multiple times

No physical deletes. `Enrollment.status = Dropped` preserves all grade, attendance, and submission history.

---

## 6. API Endpoints

### Schedule

```
GET    /sections/:sectionId/schedule?termId=    → ScheduleSlots for section + term
POST   /classes                                 → create Class (course assignment)
POST   /classes/:classId/slots                  → add ScheduleSlot (conflict-checked)
PUT    /classes/:classId/slots/:slotId          → update slot (conflict-checked)
DELETE /classes/:classId/slots/:slotId          → remove slot
```

### Class Sessions

```
GET    /classes/:classId/sessions               → list sessions (paginated, date desc)
POST   /classes/:classId/sessions               → create/open a session for a date
GET    /classes/:classId/sessions/:sessionId    → session detail + linked assignments
PUT    /classes/:classId/sessions/:sessionId    → update topic + notes
```

### Attendance (via session)

```
GET    /classes/:classId/sessions/:sessionId/attendance   → roster + status for that date
PUT    /classes/:classId/sessions/:sessionId/attendance   → bulk upsert all students
```

### Enrollment

```
POST   /academic-years/:id/activate             → activate year + run enrollment batch
POST   /sections/:sectionId/sync-enrollments    → mid-year sync for one section
```

### Settings

```
PATCH  /school-levels/:id/recess                → update recessStartTime + recessEndTime
```

---

## 7. i18n

### New namespaces (en / es / fr)

| Namespace | Covers |
|---|---|
| `schedule` | Builder UI, day names, slot modal labels, conflict error messages, recess label, compare toggle |
| `classes` | Class list, session timeline, session detail labels, attendance bulk action, homework section, materials section |
| `schoolLevels` | Settings tab label, card field labels, recess field labels, save confirmations |

### Additions to existing namespaces

| Namespace | New keys |
|---|---|
| `settings` | `schoolLevels` tab label |
| `academicYears` | Activation modal — schedule warning copy, enrollment notice copy |
| `sections` | Sync enrollments button label, sync confirmation modal copy |

---

## 8. Out of Scope (for this iteration)

- Drag-to-resize or drag-to-move slots on the schedule grid (click-to-create only)
- Student-facing class session view (separate feature)
- Parent-facing homework/grade visibility (separate feature)
- Period grade computation automation
- Push notifications for homework assignments
