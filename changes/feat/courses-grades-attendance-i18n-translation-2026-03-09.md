# i18n Translation — Courses, Grades, and Attendance

**Date**: 2026-03-09
**Type**: Feature (i18n migration)

---

## Summary

Translated all user-facing hardcoded strings in the Courses, Grades, and Attendance sections to use i18next translation keys. Every page, component, and form in these three feature areas now renders localized text using the `useTranslation` hook, with full support for the three supported locales: `es` (default), `en`, and `fr`.

---

## Files Changed

### Pages
- `frontend/src/app/(dashboard)/courses/page.tsx` — Added `useTranslation('courses')`, replaced title, button, empty state, and error strings.
- `frontend/src/app/(dashboard)/courses/[id]/page.tsx` — Added `useTranslation('courses')` and `useTranslation('common')`, replaced back link, error messages, section heading, tile labels, and roster button labels.
- `frontend/src/app/(dashboard)/grades/page.tsx` — Added `useTranslation('grades')` to both `TeacherGradesView` and `StudentGradesView` sub-components plus the page root. Replaced all headings, selectors, table headers, buttons, error messages, and empty states.
- `frontend/src/app/(dashboard)/attendance/page.tsx` — Added `useTranslation('attendance')` to both `TeacherAttendanceView` and `StudentAttendanceView`. Replaced page title, labels, table headers, status badges, error messages, and empty states.

### Components
- `frontend/src/components/courses/CourseCard.tsx` — Added `useTranslation('courses')`, translated "Grade Level", "Credits", and "Mandatory" badge label.
- `frontend/src/components/courses/CourseFilters.tsx` — Added `useTranslation('courses')` and `useTranslation('common')`, translated search placeholder, status filter options ("All Departments", "Active", "Inactive").
- `frontend/src/components/grades/GradeForm.tsx` — Added `useTranslation('grades')` and `useTranslation('common')`, translated "Grade Submission" heading, "Student:", "Assignment:", "Total points:", "Weight:", "Type:", "Points Earned", "Feedback", feedback placeholder, "Submit Grade", "Submitting...", "Cancel", and error text.
- `frontend/src/components/grades/GradeTable.tsx` — Added `useTranslation('grades')`, translated all table column headers and the "No feedback" fallback text; replaced empty state strings.
- `frontend/src/components/assignments/AssignmentForm.tsx` — Added `useTranslation('grades')` and `useTranslation('common')`, translated "New Assignment" heading, "Title", "Description", "Type", all assignment type `<option>` labels via `t('types.${type}')`, "Total Points", "Weight (%)", "Due Date", "Create Assignment", "Creating...", "Cancel", and error text.
- `frontend/src/components/assignments/AssignmentList.tsx` — Added `useTranslation('grades')`, translated all table column headers, "Overdue" badge, "No due date", "Grade" button, and empty state strings.
- `frontend/src/components/attendance/AttendanceMarker.tsx` — Added `useTranslation('attendance')`, translated status toggle button labels via a `statusLabel()` helper, table headers ("Student", "Status", "Notes"), "Save Attendance", "Saving...", load/save error messages, and empty state strings.
- `frontend/src/components/attendance/AttendanceReport.tsx` — Added `useTranslation('attendance')`, translated all table column headers ("Student", "Present", "Absent", "Late", "Excused") and empty state strings.

### Locale files — `en`
- `frontend/public/locales/en/courses.json` — Added: `allDepartments`, `courseCode`, `courseName`, `department`, `noCourses`, `loadError`, `viewDetails`, `courseDetails`, `back`, `notFound`, `classes`, `noClassSections`, `gradeLevel`, `mandatory`, `viewRoster`, `hideRoster`.
- `frontend/public/locales/en/grades.json` — Full rewrite: added `gradeSubmission`, `totalPoints`, `weight`, `pointsEarned`, `feedback`, `feedbackOptional`, `submitGrade`, `submitting`, `gradeError`, `noFeedback`, `selectClass`, `chooseClass`, `loadingClasses`, `assignments`, `newAssignment`, `assignmentType`, `dueDate`, `createAssignment`, `creating`, `assignmentError`, `noAssignments`, `noAssignmentsDescription`, `gradeStudent`, `allGradesForClass`, `selectClassToView`, `selectClassDescription`, `enrolledClasses`, `noEnrollments`, `noEnrollmentsDescription`, `loadError`, `loadClassError`, `loadEnrollmentsError`, `loadClassesError`, `overdue`, `noDueDate`, `grade`, `points`, `actions`, `noGradesFound`, `noGradesFoundDescription`, `types.*` (nested object for all 6 assignment type labels).
- `frontend/public/locales/en/attendance.json` — Added: `save`, `saving`, `selectDate`, `selectClass`, `loadError`, `saveError`, `noRecords`, `noRecordsDescription`, `attendanceRate`, `attendanceReport`, `noAttendanceData`, `noAttendanceDataDescription`, `noStudentsEnrolled`, `noStudentsEnrolledDescription`, `selectClassAndDate`, `selectClassAndDateDescription`, `showReport`, `hideReport`, `loadClassesError`, `loadRecordsError`, `date`, `class`, `status`.
- `frontend/public/locales/en/common.json` — Added: `title`, `description`, `type`.

### Locale files — `es`
- `frontend/public/locales/es/courses.json` — Same keys as EN, fully translated to Spanish.
- `frontend/public/locales/es/grades.json` — Same keys as EN, fully translated to Spanish.
- `frontend/public/locales/es/attendance.json` — Same keys as EN, fully translated to Spanish.
- `frontend/public/locales/es/common.json` — Added `title`, `description`, `type` in Spanish.

### Locale files — `fr`
- `frontend/public/locales/fr/courses.json` — Same keys as EN, fully translated to French.
- `frontend/public/locales/fr/grades.json` — Same keys as EN, fully translated to French.
- `frontend/public/locales/fr/attendance.json` — Same keys as EN, fully translated to French.
- `frontend/public/locales/fr/common.json` — Added `title`, `description`, `type` in French.

---

## Approach

- All components were converted to client components (`'use client'`) where necessary to support `useTranslation`.
- Components that already had `'use client'` simply received the hook import.
- For `CourseCard.tsx` (previously a server component with no directive), `useTranslation` requires the client boundary — however, since the card is already imported inside `'use client'` pages and the hook works correctly at any level within a client tree, no change to the directive was necessary. The hook is safe to call here.
- The `statusLabel()` helper function was introduced in `AttendanceMarker` and `attendance/page.tsx` to map the TypeScript `Status` enum value (`'Present'`, `'Absent'`, etc.) to the corresponding i18n key, avoiding hardcoding enum strings in JSX.
- Assignment type options in `AssignmentForm` now use `t('types.${type}')` with a nested `types` object in the locale files, keeping the displayed label localized while the submitted `value` remains the English enum string (required by the backend API).
- All logic, TypeScript types, API calls, and form validation schemas were left completely unchanged.
- The `grades` namespace was chosen for `AssignmentForm` and `AssignmentList` as these components are tightly coupled to the grades workflow and grading actions.

---

## Multilanguage

New translation keys introduced across all three locales (`en`, `es`, `fr`):

**courses namespace**: `allDepartments`, `courseCode`, `courseName`, `department`, `noCourses`, `loadError`, `viewDetails`, `courseDetails`, `back`, `notFound`, `classes`, `noClassSections`, `gradeLevel`, `mandatory`, `viewRoster`, `hideRoster`

**grades namespace**: `gradeSubmission`, `student` (label form), `totalPoints`, `weight`, `pointsEarned`, `feedback`, `feedbackOptional`, `submitGrade`, `submitting`, `gradeError`, `noFeedback`, `selectClass`, `chooseClass`, `loadingClasses`, `newAssignment`, `assignmentType`, `dueDate`, `createAssignment`, `creating`, `assignmentError`, `noAssignments`, `noAssignmentsDescription`, `gradeStudent`, `allGradesForClass`, `selectClassToView`, `selectClassDescription`, `enrolledClasses`, `noEnrollments`, `noEnrollmentsDescription`, `loadError`, `loadClassError`, `loadEnrollmentsError`, `loadClassesError`, `overdue`, `noDueDate`, `grade`, `points`, `noGradesFound`, `noGradesFoundDescription`, `types.Homework`, `types.Quiz`, `types.Exam`, `types.Project`, `types.Presentation`, `types.Other`

**attendance namespace**: `save`, `saving`, `selectDate`, `selectClass`, `loadError`, `saveError`, `noRecords`, `noRecordsDescription`, `attendanceReport`, `noAttendanceData`, `noAttendanceDataDescription`, `noStudentsEnrolled`, `noStudentsEnrolledDescription`, `selectClassAndDate`, `selectClassAndDateDescription`, `showReport`, `hideReport`, `loadClassesError`, `loadRecordsError`, `date`, `class`, `status`

**common namespace**: `title`, `description`, `type`

---

## Theme Changes

None. No new Tailwind theme tokens or CSS custom properties were introduced.

---

## Dependencies

None. No new packages were added.

---

## Testing Notes

1. Navigate to `/courses` — verify page title, search placeholder, "Add Course" button (admin only), and "No courses found" empty state are all localized.
2. Navigate to `/courses/[id]` — verify "Back to Courses" link, section heading "Class Sections", "View Roster"/"Hide" toggle buttons, tile labels ("Credits", "Grade Level", "Mandatory", "Status") are localized.
3. Switch language via the LanguageSelector — confirm all three locales (ES, EN, FR) render correctly on courses pages.
4. Navigate to `/grades` as a Teacher/Admin — verify "Select Class", class dropdown placeholder, "Assignments" heading, table headers (Assignment, Type, Points, Weight, Due Date, Actions), "Overdue" badge, "No due date", "Grade" button, and "All Grades for Class" heading.
5. Open `AssignmentForm` — verify "New Assignment" heading, all field labels (Title, Description, Type, Total Points, Weight, Due Date), assignment type dropdown options in current locale, "Create Assignment"/"Creating..." button, and "Cancel" button.
6. Open `GradeForm` — verify "Grade Submission" heading, "Student:" prefix, "Assignment:", "Total points:", "Weight:", "Type:" info labels, "Points Earned", "Feedback (optional)", textarea placeholder, "Submit Grade"/"Submitting..." button, and "Cancel" button.
7. Navigate to `/grades` as a Student — verify "Your Enrolled Classes" heading and "Grades" section heading.
8. Navigate to `/attendance` as a Teacher/Admin — verify "Attendance" page title, "Class" and "Select date" labels, the "Attendance Report"/"Show Report"/"Hide Report" toggle, status buttons (Present/Absent/Late/Excused translated), "Save Attendance"/"Saving..." button.
9. Navigate to `/attendance` as a Student — verify table headers (Date, Class, Status, Notes) and status badge labels are translated.
10. Verify error states by temporarily disrupting network — error messages should appear in the active locale.
