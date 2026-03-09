# Semantic Token Migration — 2026-03-09

## Summary
Migrated 16 frontend components from hardcoded Tailwind color classes to the project's semantic token system defined in `globals.css`. All light/dark-mode theming now flows through CSS custom properties via semantic class names.

## Files Changed

| File | Type |
|---|---|
| `frontend/src/components/materials/MaterialForm.tsx` | Modified |
| `frontend/src/components/materials/MaterialList.tsx` | Modified |
| `frontend/src/components/materials/MaterialCard.tsx` | Modified |
| `frontend/src/components/assignments/AssignmentList.tsx` | Modified |
| `frontend/src/components/assignments/AssignmentForm.tsx` | Modified |
| `frontend/src/components/calendar/CalendarView.tsx` | Modified |
| `frontend/src/components/calendar/EventCard.tsx` | Modified |
| `frontend/src/components/enrollment/TranscriptView.tsx` | Modified |
| `frontend/src/components/enrollment/EnrollmentForm.tsx` | Modified |
| `frontend/src/components/enrollment/ClassRoster.tsx` | Modified |
| `frontend/src/components/layout/Sidebar.tsx` | No change needed — already fully semantic |
| `frontend/src/components/dashboard/StudentDashboard.tsx` | Modified |
| `frontend/src/components/dashboard/TeacherDashboard.tsx` | Modified |
| `frontend/src/components/dashboard/AdminDashboard.tsx` | Modified |
| `frontend/src/components/students/ReportCardTable.tsx` | Modified |
| `frontend/src/components/notifications/NotificationBell.tsx` | Modified |

## Approach

Applied the following substitution table consistently across all files:

| Old class | New class |
|---|---|
| `bg-white` | `bg-bg-surface` |
| `bg-gray-50`, `bg-gray-100` | `bg-bg-subtle` |
| `border-gray-100` | `border-border-subtle` |
| `border-gray-200` | `border-border` |
| `text-gray-900`, `text-gray-800` | `text-text-primary` |
| `text-gray-700`, `text-gray-600` | `text-text-secondary` |
| `text-gray-500`, `text-gray-400` | `text-text-muted` |
| `hover:bg-gray-50`, `hover:bg-gray-100` | `hover:bg-bg-subtle` |
| `bg-blue-600`, `bg-blue-500` | `bg-primary` |
| `hover:bg-blue-700`, `hover:bg-blue-600` | `hover:bg-primary-hover` |
| `text-blue-600`, `text-blue-700` | `text-primary-text` |
| `bg-blue-50`, `bg-blue-100` | `bg-primary-subtle` |
| `divide-gray-100`, `divide-gray-200` | `divide-border-subtle` |

### Intentional exceptions (left unchanged)

- `border-gray-300` on `<input>` / `<textarea>` / `<select>` elements that carry `focus:border-blue-500 focus:ring-blue-500` — these are input focus-ring pairs explicitly excluded from migration.
- `bg-gray-400` dot colors in `CalendarView.tsx` (`EVENT_TYPE_DOT.Other`, legend) — chart/graph accent colors kept vivid.
- `bg-gray-100 text-gray-600` in `EventCard.tsx` `typeStyles.Other` and `typeStyles.default` — event type badge accent colors kept vivid.
- `border-gray-700` in `Sidebar.tsx` — part of the dark sidebar theme; Sidebar was already fully migrated prior to this session.
- `ATTENDANCE_COLORS` and chart `fill` hex values in `AdminDashboard.tsx` / `TeacherDashboard.tsx` — chart accent colors kept as-is.

## Multilanguage
No new user-facing strings were introduced. No i18n changes required.

## Theme Changes
No new tokens or CSS variables introduced. Migration consumed existing tokens already defined in `globals.css`.

## Dependencies
No new packages added.

## Testing Notes
1. Run `pnpm exec tsc --noEmit` from `frontend/` — must exit 0. Verified clean.
2. Start dev server (`pnpm dev`) and visually verify each page section in light mode:
   - `/` dashboard — stat cards, tables, charts
   - `/students` — report card table
   - Any class detail page — material list/card, assignment list, calendar view
   - Notification bell dropdown
   - Enrollment form and class roster
3. If a dark mode toggle is available, verify all surfaces switch correctly via CSS variables.
4. Confirm that attendance status toggles (Present/Absent/Late/Excused), chart bar/line/pie colors, and input focus rings are visually unchanged.
