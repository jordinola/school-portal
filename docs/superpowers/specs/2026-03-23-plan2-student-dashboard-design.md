# Plan 2 — Student Dashboard

**Date:** 2026-03-23
**Branch:** feat/012-implement-session-homework (or a follow-up branch)
**Scope:** The student home page (`/` or `/dashboard` when role = Student). Enhances the existing `StudentDashboard.tsx` component.
**Depends on:** Plan 1 must be deployed first — this plan reads `Grade.score` (string) instead of `Grade.pointsEarned`.

---

## Overview

When a user with the `Student` role logs in, the home page shows a rich personal dashboard. It replaces the current minimal attendance/grades view with a two-column layout: left side shows schedule and courses, right side shows assignments and announcements.

---

## 0. Prerequisite Fix — `attendanceSummary` Field Name Mismatch

Before implementing new dashboard features, fix an existing bug: the frontend `StudentAttendanceSummary` type in `analytics.ts` uses `presentCount`, `absentCount`, `lateCount`, but the backend analytics service returns `present`, `absent`, `late` (no `Count` suffix). The existing `StudentDashboard.tsx` reads `presentCount` etc. and therefore already has a broken data binding.

**Fix:** Align the frontend type to match the backend response shape. Update `analytics.ts` and `StudentDashboard.tsx` to use `present`, `absent`, `late`.

---

## 1. Layout

### Welcome Banner (top)
A gradient banner (primary blue) spanning the full width. Contains:
- **Left:** Small label "STUDENT DASHBOARD", student's full name with a time-based greeting (e.g. "Good morning, Maria 👋"), grade/section and academic year
- **Right:** Three compact stat chips — **Attendance Rate** (%), **Pending Assignments** (count), **Classes (attended / total)**

Greeting resolves from current hour: morning (5–12), afternoon (12–18), evening (18–5). The 👋 emoji is rendered in JSX, not embedded in the i18n translation string, to keep translation keys clean.

i18n keys: `dashboard.greeting.morning`, `dashboard.greeting.afternoon`, `dashboard.greeting.evening`

### Two-column body
```
[ LEFT (2/5 width) ]     [ RIGHT (3/5 width) ]
  📅 My Schedule           📋 Current Assignments
  📚 My Courses            ✅ Past Assignments
                           📢 Announcements
```

---

## 2. "Pending Assignments" — Unified Definition

A single definition used for both the banner stat count and the Current Assignments list:

> An assignment is **pending** if the student has no `score` recorded for it AND either (a) it has a `dueDate >= today`, or (b) it has no `dueDate` (e.g., Quiz / Exam taken in session).

This ensures Quiz and Exam assignments without a due date appear in "Current Assignments" until graded, and are included in the banner count.

---

## 3. Sections

### Welcome Banner stats
| Stat | Source |
|---|---|
| Attendance Rate | `attendanceSummary.attendanceRate` |
| Pending Assignments | Count from `GET /api/students/me/assignments?status=pending` |
| Classes (attended / total) | `attendanceSummary.present` / `attendanceSummary.total` |

### Schedule (left, top)
Reuses the existing `ScheduleGrid` component from `schedule/ScheduleGrid.tsx`.
- `readOnly: true`
- `slots`: from `GET /api/students/me/schedule`
- `recessStart`, `recessEnd`, `recessStart2`, `recessEnd2`: returned alongside the slots from the same endpoint (resolved from the student's school level, **not** from academic year)
- "Full schedule →" link navigates to `/schedule`

### My Courses (left, below schedule)
2-column card grid. Each card:
- Subject emoji / icon
- Course name
- Teacher full name
- Current grade badge (letter or numeric, matching school level)
- "Go →" link to `/courses/[courseId]`

Data source: `GET /api/students/me/courses` — returns `courseId`, `courseName`, `teacherName`, `currentGrade` (string, matching the `score` field format).

### Current Assignments (right, top)
Assignments matching the pending definition above. Each row:
- Assignment title
- Course name · Type · Due date (if applicable, else "In session")
- "View →" navigates to assignment detail (Plan 3)

Empty state: "No pending assignments 🎉"

### Past Assignments (right, middle)
Assignments that are either past their due date or have a `score` recorded. Table columns:
- Assignment name (clickable → assignment detail, Plan 3)
- Course
- Grade badge (AD=green, A=blue, B=yellow, C=orange, no grade=gray)

Shows last 5 by default with a "View all →" link. Uses `GET /api/students/me/assignments?status=past`.

**Note on grade display:** After Plan 1, grades are stored as `score: string | null`. The badge color is determined by the value: `"AD"` → green, `"A"` → blue, `"B"` → yellow, `"C"` → orange, numeric values (`"0"`–`"20"`) → color-scaled (e.g. ≥17 green, ≥13 blue, ≥11 yellow, <11 red), `null` → gray.

### Announcements (right, bottom)
Placeholder card. Styled with an icon and "Coming soon" message. Route exists for future implementation.

---

## 4. Data & API

The dashboard makes three parallel requests:

| Request | Returns |
|---|---|
| `GET /api/analytics/student/dashboard` | attendance summary, enrolled courses with grades |
| `GET /api/students/me/assignments?status=pending` | current (pending) assignments |
| `GET /api/students/me/schedule` | schedule slots + recess band times |

### New student-scoped endpoints

| Endpoint | Returns |
|---|---|
| `GET /api/students/me/assignments?status=pending\|past` | Assignments for enrolled classes filtered by status. Includes `score`, `dueDate`, `courseName`, `assignmentType`. |
| `GET /api/students/me/schedule` | `ScheduleSlot[]` for enrolled classes + `recessStart`, `recessEnd`, `recessStart2`, `recessEnd2` from the school level |
| `GET /api/students/me/courses` | `courseId`, `courseName`, `teacherName`, `currentGrade` for each active enrollment |

**`/me` resolution:** All `/api/students/me/...` endpoints resolve the student via `User.student` relation: `req.user.id` (userId from JWT) → `Student.userId`. The JWT token payload carries `id` (userId) as confirmed by the existing `authenticate` middleware.

---

## 5. Component Structure

```
StudentDashboard.tsx (refactored)
├── WelcomeBanner.tsx               — gradient banner with stats
├── ScheduleGrid.tsx                — reused from /schedule (read-only)
├── StudentCourseCards.tsx          — 2-col course card grid
├── StudentCurrentAssignments.tsx   — pending assignments list
├── StudentPastAssignments.tsx      — past assignments table
└── AnnouncementsPlaceholder.tsx
```

New components live in `frontend/src/components/dashboard/student/`.

---

## 6. Backend Changes Summary

| File | Change |
|---|---|
| `frontend/src/types/analytics.ts` | Fix `StudentAttendanceSummary`: rename `presentCount` → `present`, `absentCount` → `absent`, `lateCount` → `late`. Also update `StudentRecentGrade`: replace `grade: number` and `letterGrade: string` with `score: string \| null` to match the post-migration grade model. |
| `frontend/src/components/dashboard/StudentDashboard.tsx` | Refactor to new layout; fix `attendanceSummary` field names; split into sub-components |
| `backend/src/routes/student.routes.ts` | Add `/students/me/assignments`, `/students/me/schedule`, `/students/me/courses` |
| `backend/src/services/student.service.ts` | Add methods for the three new endpoints above |
| `backend/src/services/analytics.service.ts` | Already updated in Plan 1 (`g.score`). Extend `getStudentDashboard` to return courses with `teacherName`. |

---

## 7. Out of Scope for Plan 2

- Assignment detail view (Plan 3)
- Announcements content (future feature)
- Messages feature
- Parent role dashboard
