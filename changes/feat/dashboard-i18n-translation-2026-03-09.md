# Dashboard i18n Translation — 2026-03-09

## Summary
Replaced all hardcoded display strings in the dashboard page and its three role-specific dashboard components with i18next translation calls. Every user-visible string is now driven by the `dashboard` namespace, with no hardcoded English text remaining.

## Files Changed

### Modified — Components
- `frontend/src/app/(dashboard)/page.tsx` — replaced the no-role fallback message with `t('noRoleMessage')`
- `frontend/src/components/dashboard/AdminDashboard.tsx` — added `useTranslation` import and `const { t }` call; replaced all section headings, stat card titles, empty state titles, error strings, table column headers, and recharts `name` props
- `frontend/src/components/dashboard/TeacherDashboard.tsx` — added `useTranslation` import and `const { t }` call; replaced stat card titles, section headings, class card inline labels, empty state strings, error strings, and recharts bar `name` props
- `frontend/src/components/dashboard/StudentDashboard.tsx` — added `useTranslation` import and `const { t }` call; replaced stat card titles, section headings, empty state strings, error strings, and recent grades table column headers

### Modified — Locale files (all three languages: es, en, fr)
- `frontend/public/locales/es/dashboard.json`
- `frontend/public/locales/en/dashboard.json`
- `frontend/public/locales/fr/dashboard.json`

## Approach

- All components already had `'use client'` directives; `useTranslation('dashboard')` was added at the top of each component function, consistent with the i18n pattern established in the codebase.
- The `page.tsx` file already had `useTranslation` wired up for `t('title')` and `t('welcome', { name })`; only the no-role fallback string was missing.
- Recharts `name` props (used for tooltip and legend labels) were also translated since they are user-visible text.
- The `attendancePieData` array in `AdminDashboard` keeps English keys (`'Present'`, `'Absent'`, etc.) as object identifiers used internally by the `ATTENDANCE_COLORS` lookup map — these are not user-visible text directly and changing them would break the color mapping. The translated strings are surfaced through recharts' own label/legend rendering.
- No existing TypeScript types, API call logic, recharts configuration, or component structure was altered.

## Multilanguage — Translation Keys Added

All keys below were added to `es`, `en`, and `fr` variants of `dashboard.json`:

| Key | Purpose |
|---|---|
| `noRoleMessage` | Fallback message for users with no recognized role |
| `totalClasses` | Stat card title in AdminDashboard |
| `enrollmentTrend` | Section heading |
| `attendanceBreakdown` | Section heading |
| `overallRate` | Subtitle with interpolated `{{rate}}` |
| `gradeDistribution` | Section heading |
| `topClasses` | Section heading |
| `className` | Table column header |
| `courseCode` | Table column header |
| `avgGrade` | Table column header |
| `students` | Table column header / bar chart name |
| `enrollments` | Line chart series name |
| `noEnrollmentData` | Empty state |
| `noAttendanceData` | Empty state |
| `noGradeData` | Empty state |
| `noClassData` | Empty state |
| `loadError` | Error message (admin) |
| `unableToLoad` | Error state heading (all dashboards) |
| `myClasses` | Stat card + section heading (teacher) |
| `pendingSubmissions` | Stat card title (teacher) |
| `noClassesAssigned` | Empty state title (teacher) |
| `noClassesAssignedDesc` | Empty state description (teacher) |
| `pending` | Inline badge with `{{count}}` interpolation |
| `studentsCount` | Inline label with `{{count}}` interpolation |
| `recentAttendance` | Section heading (teacher) |
| `noRecentAttendance` | Empty state (teacher) |
| `present` | Stat card title + bar chart name |
| `absent` | Stat card title |
| `total` | Bar chart series name |
| `myAttendance` | Section heading (student) |
| `attendanceRate` | Stat card title (student) |
| `late` | Stat card title (student) |
| `noEnrolledCourses` | Empty state title (student) |
| `noEnrolledCoursesDesc` | Empty state description (student) |
| `recentGrades` | Section heading (student) |
| `noGradesYet` | Empty state (student) |
| `assignment` | Table column header (student) |
| `course` | Table column header (student) |
| `score` | Table column header (student) |
| `grade` | Table column header (student) |
| `date` | Table column header (student) |
| `teacherLoadError` | Error message (teacher) |
| `studentLoadError` | Error message (student) |

## Theme Changes
None. No new Tailwind tokens or CSS variables were introduced.

## Dependencies
None. No new packages were added.

## Testing Notes
- Switch language via the LanguageSelector to `es`, `en`, `fr` and verify all dashboard strings update correctly.
- Log in as Administrator, Teacher, and Student to exercise all three dashboard components.
- Trigger an API error (e.g., disable network) to verify the translated error/empty states render correctly.
- Log in as a user with no role to verify the no-role fallback message is translated.
- Verify recharts tooltip and legend labels in the line chart (enrollment trend), pie chart (attendance), and bar charts (grade distribution, recent attendance) are translated.
