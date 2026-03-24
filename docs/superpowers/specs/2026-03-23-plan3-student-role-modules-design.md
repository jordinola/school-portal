# Plan 3 — Student Role Modules

**Date:** 2026-03-23
**Branch:** feat/012-implement-session-homework (or a follow-up branch)
**Scope:** Student-specific sidebar navigation and role-gated page views.
**Depends on:** Plans 1 & 2 — reads `Grade.score`, uses student-scoped endpoints.

---

## Overview

When the authenticated user has the `Student` role, the sidebar and page views adapt to show only student-relevant content. Admin and teacher routes remain unchanged. This plan adds role-aware navigation and read-only student views for classes, schedule, announcements, and messages.

---

## 1. Role-Aware Sidebar

### Current behavior
`Sidebar.tsx` renders a flat `navItems` array with no role check. It does not currently read from the Zustand auth store.

### Change required
`Sidebar.tsx` must import `useAuthStore` and read `roles` from it. It renders one of two navigation configs based on `roles.includes('Student')`. The admin/teacher nav (`staffNav`) is identical to the current nav array — no items are removed or changed for staff.

### Student navigation items
| Label (i18n key) | Route | Icon |
|---|---|---|
| Dashboard | `/` | 🏠 |
| My Courses | `/courses` | 📚 |
| Classes | `/classes` | 🏫 |
| Schedule | `/schedule` | 📅 |
| Announcements | `/announcements` | 📢 |
| Messages | `/messages` | 💬 |

**Note:** `/messages` already exists as a nav item in the current sidebar for all roles. The new work for students is only a placeholder `page.tsx` (described in section 6). The nav link itself requires no change for students.

### Implementation
```typescript
const { user } = useAuthStore();
const isStudent = user?.roles?.includes('Student') ?? false;
const navItems = isStudent ? studentNav : staffNav;
```

`adminNav` split (admin-only items like `/departments`, `/grade-levels`, `/academic-years`) is out of scope for this plan — staff and admin share one nav config for now.

---

## 2. Courses — Student View (`/courses`)

### Change
When role = Student, `courses/page.tsx` calls `GET /api/students/me/courses` instead of `GET /api/courses`. The admin/teacher view is unchanged — role check is in the page component, not in the shared API endpoint.

The student course list renders the same card grid as the dashboard's "My Courses" section. Clicking a course navigates to the existing course detail page.

---

## 3. Classes — Student View

### Class list (`/classes`)
When role = Student, calls `GET /api/students/me/classes` to show only enrolled classes. Admin/teacher view unchanged.

### Session list (`/classes/[classId]`)
Read-only. "Create Session" button hidden for students.

### Session detail — `SessionDetail.tsx` role branching

Role is read from `useAuthStore()` inside `SessionDetail.tsx` (not passed as a prop). The component reads `roles` directly from the store, consistent with how `Sidebar.tsx` and `page.tsx` use roles.

| Section | Teacher | Student |
|---|---|---|
| Topic & Notes | Editable | Read-only text |
| Materials | View | View |
| Assignments ("+ Add" button) | Shown | Hidden |
| Assignment "Grade students" button | Shown | Hidden |
| Attendance roster (full list) | Shown | **Hidden** |
| Student's own attendance status | — | Label: "You attended" / "You were absent" / "You were late" |

### Student attendance status — dedicated endpoint

**Do not** fetch the full attendance roster and filter client-side — this would expose other students' data to the browser. Instead, a dedicated endpoint returns only the current student's attendance for a specific session:

```
GET /api/students/me/sessions/:sessionId/attendance
```

Returns:
```json
{ "status": "Present" | "Absent" | "Late" | "Excused" | null }
```

`null` means no attendance record exists for this session. This endpoint is added to the student routes and listed in the backend changes table.

### Assignment detail (student view)
From the session's assignment list, clicking an assignment opens a read-only detail view (modal or inline expansion) showing:
- Title, description, type, due date, optional link
- Grade badge if `score` exists for this student's enrollment
- No edit controls

---

## 4. Schedule — Student View (`/schedule`)

`schedule/page.tsx` detects role = Student and loads `ScheduleGrid` in `readOnly: true` mode pre-populated with the student's slots from `GET /api/students/me/schedule` (same endpoint as Plan 2). No slot creation, no section management UI shown.

Admin/teacher view of `/schedule` is unchanged.

---

## 5. Announcements (`/announcements`)

Placeholder page. Centered card with icon and "Coming soon" message. Route active (not disabled).

---

## 6. Messages (`/messages`)

Placeholder page. Same treatment as Announcements. **The nav link already exists in the current sidebar** — only the `page.tsx` content needs to be implemented as a placeholder.

---

## 7. Backend Changes Summary

| File | Change |
|---|---|
| `backend/src/routes/student.routes.ts` | Add `GET /students/me/classes`, `GET /students/me/sessions/:sessionId/attendance` (in addition to Plan 2's endpoints) |
| `backend/src/services/student.service.ts` | Add `getStudentClasses(userId)`, `getStudentSessionAttendance(userId, sessionId)` |
| `frontend/src/components/layout/Sidebar.tsx` | Import `useAuthStore`, render `studentNav` vs `staffNav` based on role |
| `frontend/src/app/(dashboard)/courses/page.tsx` | Role branch: student calls `/students/me/courses` |
| `frontend/src/app/(dashboard)/classes/page.tsx` | Role branch: student calls `/students/me/classes` |
| `frontend/src/app/(dashboard)/classes/[classId]/SessionDetail.tsx` | Read role from auth store; conditional rendering (read-only, hide roster, show own attendance) |
| `frontend/src/app/(dashboard)/classes/[classId]/SessionAssignments.tsx` | Hide "Add" and "Grade" buttons for students; show assignment detail on click |
| `frontend/src/app/(dashboard)/schedule/page.tsx` | Role branch: student loads read-only grid from `/students/me/schedule` |
| `frontend/src/app/(dashboard)/announcements/page.tsx` | Placeholder page |
| `frontend/src/app/(dashboard)/messages/page.tsx` | Placeholder page |

---

## 8. Route Protection

Server-side enforcement is the primary protection. Frontend hides controls based on role as a UX layer only. Student-scoped endpoints (`/students/me/...`) resolve the student from the JWT token and only return data for that student — a student cannot access another student's data by calling these endpoints with a different ID.

---

## 9. Out of Scope for Plan 3

- Actual announcements feature (content, CRUD)
- Messaging system (content, real-time)
- Student submission workflow (`StudentSubmission` table)
- Parent role views
- Admin vs Teacher nav split
