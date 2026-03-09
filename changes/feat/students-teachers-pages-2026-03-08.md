# Students and Teachers Pages — Task 5 & 6

**Date**: 2026-03-08

---

## Summary

Implemented the full students directory page, student detail page (with tabs), teachers directory page (card grid), teacher detail page (with tabs), and two new teacher components (`TeacherCard`, `TeacherSchedule`). All four pages were previously empty shell components.

---

## Files Changed

### Created
- `frontend/src/components/teachers/TeacherCard.tsx` — Card component rendering teacher avatar, name, employee number, department, specialization, and employment/status badges. Links to detail page.
- `frontend/src/components/teachers/TeacherSchedule.tsx` — Table component for the teacher's schedule (Days / Start / End / Room / Class / Course columns). Shows `EmptyState` when no entries.

### Modified (full rewrites of empty shells)
- `frontend/src/app/(dashboard)/students/page.tsx` — Student directory with debounced search, status dropdown filter, `StudentTable` / `StudentTableSkeleton` integration, total count badge, admin-only "Add Student" button, and pagination.
- `frontend/src/app/(dashboard)/students/[id]/page.tsx` — Student detail with Overview / Medical / Enrollments / Report Card tabs. Medical tab is access-gated to Administrator and Teacher roles. Uses `ReportCardTable` with typed `StudentEnrollment` rows.
- `frontend/src/app/(dashboard)/teachers/page.tsx` — Teacher directory with debounced search, department text filter, `TeacherCard` grid (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`), `SkeletonCard` loading state, `EmptyState`, admin-only "Add Teacher" button, and pagination.
- `frontend/src/app/(dashboard)/teachers/[id]/page.tsx` — Teacher detail with Profile / Classes / Schedule tabs. Profile is a 2-column info grid. Classes shows a table with enrollment/capacity. Schedule delegates to `TeacherSchedule`.

### Not modified (already complete)
- `frontend/src/types/student.ts` — Already contained `Student`, `ReportCard`, `StudentEnrollment`, `StudentParent`, `StudentsApiResponse`.
- `frontend/src/types/teacher.ts` — Already contained `Teacher`, `TeacherClass`, `TeacherUser`, `TeachersApiResponse`.

---

## Approach

### Key decisions

1. **Used `StudentTableSkeleton`** (exported from `StudentTable.tsx`) instead of a `Spinner` for the students list loading state — provides a more accurate skeleton that matches the actual table layout.

2. **`StudentTable` owns its own card wrapper** — the component renders `<div className="bg-white rounded-xl ...">` internally, so the page does not add a second wrapper around it. `EmptyState` is the only case where the page adds the wrapper explicitly.

3. **`ReportCardTable` prop is `reportCards`** (plural, typed `ReportCard[]`) — confirmed by reading the existing component. The detail page passes `reportCards={reportCard}` accordingly.

4. **React 19 `use(params)` pattern** — Both `[id]` pages are client components that unwrap `params: Promise<{ id: string }>` via `const { id } = use(params)` as required by Next.js 16 + React 19.

5. **Debounce pattern** — Two state variables per page: `searchInput` (controlled input) and `search` (debounced, drives fetch). A `useEffect` with a 300 ms `setTimeout` propagates one to the other and resets `page` to 1. This avoids blocking the input while still preventing excessive API calls.

6. **Medical tab access gate** — Checks `user?.roles?.some(r => ['Administrator', 'Teacher'].includes(r))`. Renders a restricted-access message instead of the data for other roles.

7. **No new packages installed** — All functionality uses existing dependencies.

---

## Multilanguage

i18Next is not yet configured in this codebase. All user-facing strings are in English, consistent with existing pages. When i18Next is set up, the following keys will need to be added:

```
students.page.title
students.page.addButton
students.filters.searchPlaceholder
students.filters.allStatuses
students.detail.tabs.overview
students.detail.tabs.medical
students.detail.tabs.enrollments
students.detail.tabs.reportCard
students.detail.medicalRestricted
students.detail.noEnrollments
teachers.page.title
teachers.page.addButton
teachers.filters.searchPlaceholder
teachers.filters.departmentPlaceholder
teachers.detail.tabs.profile
teachers.detail.tabs.classes
teachers.detail.tabs.schedule
teachers.detail.noClasses
```

---

## Theme Changes

No new Tailwind theme tokens or CSS custom properties were introduced. All styles use the established card pattern (`rounded-xl border border-gray-100 shadow-sm`), tab pattern (active: `border-b-2 border-blue-600 text-blue-600`), and info grid pattern (`text-xs text-gray-500 uppercase tracking-wider` / `text-sm font-medium text-gray-900`).

Teacher pages use `indigo` as the accent color (vs `blue` for students) to provide visual distinction between the two sections.

---

## Dependencies

No new packages added.

---

## Testing Notes

### Students list page (`/students`)
- [ ] Page loads and displays student rows from API
- [ ] Total count badge appears after load
- [ ] Search input debounces: typing quickly does not fire multiple requests; results update after ~300 ms pause
- [ ] Status dropdown filters results and resets to page 1
- [ ] Skeleton rows appear during loading (5 animated rows matching table columns)
- [ ] Empty state appears when no results match filters
- [ ] Pagination appears only when total > 20; Previous/Next work correctly
- [ ] "Add Student" button is visible for Administrator role; hidden for other roles
- [ ] 401 response redirects to `/login`

### Student detail page (`/students/:id`)
- [ ] Spinner shows during parallel data fetch
- [ ] Header card shows avatar/initials, full name, status badge, student number, grade/section
- [ ] Overview tab shows all info fields (falls back to `—` for missing optional fields)
- [ ] Medical tab shows medical conditions and allergies for Administrator/Teacher roles
- [ ] Medical tab shows restricted message for Student/Parent roles
- [ ] Enrollments tab lists enrolled classes with course, term, and teacher name
- [ ] Enrollments tab shows empty message when no enrollments
- [ ] Report Card tab delegates to `ReportCardTable` (shows grades or empty state)
- [ ] "Back to Students" link works
- [ ] Not-found state shows when API returns an error

### Teachers list page (`/teachers`)
- [ ] Page loads and displays teacher cards in a 3-column grid (desktop)
- [ ] Grid collapses to 2 columns (tablet) and 1 column (mobile)
- [ ] Total count badge appears after load
- [ ] Search input debounces correctly
- [ ] Department filter input resets to page 1 on change
- [ ] 6 skeleton cards appear during loading
- [ ] Empty state appears when no results
- [ ] Pagination works when total > 20
- [ ] "Add Teacher" button is visible for Administrator role only
- [ ] TeacherCard links to `/teachers/:id`

### Teacher detail page (`/teachers/:id`)
- [ ] Spinner shows during load
- [ ] Header card shows avatar/initials, full name, status badge, employment type badge, employee number, department
- [ ] Profile tab shows all 8 info fields in 2-column grid
- [ ] Classes tab shows table with Class Name / Course / Term / Enrollment-Capacity columns
- [ ] Classes tab shows empty state when no classes assigned
- [ ] Schedule tab renders `TeacherSchedule` table
- [ ] Schedule tab shows empty state when no schedule entries
- [ ] "Back to Teachers" link works
- [ ] Not-found state shows when API returns an error
