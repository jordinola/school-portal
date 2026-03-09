# Task 12: Dashboards & Analytics

**Date**: 2026-03-08

---

## Summary

Replaced the placeholder dashboard page with a fully data-driven, role-aware analytics dashboard. Three distinct dashboards are rendered based on the authenticated user's roles: Administrator, Teacher, and Student. Each dashboard fetches live data from the backend analytics API and renders it using recharts visualisations and TailwindCSS-styled components.

---

## Files Changed

### Created
- `frontend/src/types/analytics.ts` — All TypeScript interfaces for the analytics API responses (admin, teacher, student endpoints)
- `frontend/src/components/dashboard/StatCard.tsx` — Reusable stat card with colored left-border accent, large value, optional subtitle
- `frontend/src/components/dashboard/AdminDashboard.tsx` — Full admin analytics view with stat cards, enrollment trend line chart, attendance pie chart, grade distribution bar chart, and top classes table
- `frontend/src/components/dashboard/TeacherDashboard.tsx` — Teacher view with class cards, top-level stat cards, and a recent attendance bar chart
- `frontend/src/components/dashboard/StudentDashboard.tsx` — Student view with course cards (grade badges), attendance stat cards, and a recent grades table

### Modified
- `frontend/src/app/(dashboard)/page.tsx` — Replaced static placeholder with role-aware routing to the appropriate dashboard component; shows a Spinner while auth state hydrates

---

## Approach

- **Parallel data fetching**: `AdminDashboard` uses `Promise.all` to fire all five admin analytics requests simultaneously, minimising load time.
- **Cancellation pattern**: Each `useEffect` sets a `cancelled` boolean and cleans up on unmount to prevent state updates on unmounted components.
- **Role routing**: The dashboard page checks `roles.includes(...)` in priority order (Administrator > Teacher > Student) so a user with multiple roles gets the most privileged view. A fallback message is shown for users with no recognised role.
- **Auth hydration guard**: The page component shows a `Spinner` while `isAuthenticated` is `false` or `user` is `null`, preventing a flash of the fallback content immediately after login.
- **Charts**: All recharts charts are wrapped in `<ResponsiveContainer width="100%" height={...}>` for fluid layout. The attendance chart uses a donut (`PieChart` with `innerRadius`) for visual clarity.
- **Empty states**: Every data section renders `<EmptyState>` if the API returns an empty array or zero totals, ensuring the page is never blank or broken.
- **Error handling**: A single `error` state string is set on any API failure, displayed via `EmptyState` with a descriptive subtitle.

---

## Multilanguage

i18Next is not yet configured in this codebase. All user-facing strings are hardcoded English, consistent with the existing convention across all pages. This is a known gap flagged in the Frontend Agent Memory.

---

## Theme Changes

No new Tailwind theme tokens or CSS custom properties introduced. Colors used are Tailwind's built-in palette classes (`blue-500`, `green-500`, `purple-500`, `orange-500`, `red-500`, `indigo-600`, etc.), consistent with the existing design language.

Chart colors (hardcoded hex strings required by recharts):
- Present: `#22c55e` (Tailwind `green-500`)
- Absent: `#ef4444` (Tailwind `red-500`)
- Late: `#eab308` (Tailwind `yellow-500`)
- Excused: `#3b82f6` (Tailwind `blue-500`)
- Grade bars: `#6366f1` (Tailwind `indigo-500`)
- Total attendance bar: `#93c5fd` (Tailwind `blue-300`)

---

## Dependencies

No new packages added. `recharts ^3.8.0` was already installed in `frontend/package.json`.

---

## Testing Notes

### Admin dashboard
1. Log in as a user with the `Administrator` role.
2. Navigate to `/` — should see 5 stat cards (students, teachers, courses, classes, enrollments).
3. Verify the enrollment trend line chart renders with x-axis month labels.
4. Verify the attendance pie chart shows 4 segments (Present/Absent/Late/Excused) with correct colors.
5. Verify the grade distribution bar chart shows A/B/C/D/F bars.
6. Verify the top classes table renders class name, course code, avg grade, and student count.
7. Simulate an API failure (disable the backend) — all sections should show `EmptyState` with an error message, not a blank page or crash.

### Teacher dashboard
1. Log in as a user with the `Teacher` role.
2. Navigate to `/` — should see 3 top stat cards (classes, students, pending submissions).
3. Verify the class cards show name, student count, and a pending badge when `pendingSubmissions > 0`.
4. Verify the recent attendance bar chart shows green (present) and blue (total) bars per date.

### Student dashboard
1. Log in as a user with the `Student` role.
2. Navigate to `/` — should see 4 attendance stat cards (present, absent, late, rate).
3. Verify enrolled course cards show course name, code, class section, and a color-coded grade badge.
4. Verify the recent grades table shows up to 5 rows with score, letter grade badge, and formatted date.

### Edge cases
- User with no roles: should see the welcome fallback message with their name.
- Empty API responses (no enrollments, no grades, etc.): `EmptyState` components should render gracefully.
- Mobile viewport: stat card grids collapse to 1-column, charts remain responsive via `ResponsiveContainer`.
