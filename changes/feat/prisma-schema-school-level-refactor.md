# Prisma Schema Update: School Level, Grade Level, Section, History, Period Grades

**Date**: 2026-03-14
**Type**: feat
**Scope**: database

## Summary

Updated `backend/prisma/schema.prisma` to support Peru's three-stage school system (Initial/Primary/Secondary). Added new enums and models, introduced proper relational structure for school levels, grade levels, sections, and student progression tracking, and removed denormalized string fields in favour of FK relations.

## Changes Made

- `backend/prisma/schema.prisma` — comprehensive schema update (see details below)

## Design Decisions

### New Enums
- `SchoolLevelType` (Initial, Primary, Secondary): typed enum for Peru's three school stages instead of free-text strings.
- `GradeLevelHistoryStatus` (InProgress, Promoted, Retained, Transferred, Graduated): tracks a student's outcome per academic year.

### New Models
- **`SchoolLevel`**: top-level grouping for the three school stages; referenced by Department, Teacher, and Course.
- **`GradeLevel`**: a numbered grade within a school level (e.g., 1st grade of Primary); unique per `(schoolLevelId, levelNumber)`.
- **`Section`**: a named classroom grouping within a grade level for a given academic year; unique per `(gradeLevelId, academicYearId, sectionName)`. Holds a nullable `tutorId` (Teacher).
- **`StudentGradeLevelHistory`**: one record per student per academic year, linking to a Section; unique per `(studentId, academicYearId)`. Replaces the denormalized `currentGradeLevel`, `section`, and `academicYearId` fields on `Student`.
- **`PeriodGrade`**: a numeric/letter grade per enrollment per term; unique per `(enrollmentId, termId)`. Provides term-level grade tracking beyond the existing assignment-level `Grade` model.

### Model Updates
- **`Student`**: removed `currentGradeLevel String?`, `section String?`, and `academicYearId Int?` (and its `academicYear` relation). Added `gradeLevelHistories StudentGradeLevelHistory[]`.
- **`Teacher`**: removed `department String?` (free-text). Added `schoolLevelId Int?`, `departmentId Int?` with FK relations to `SchoolLevel` and `Department`. Added `tutoredSections` and `gradedPeriods` back-relations.
- **`Department`**: added `schoolLevelId Int?` FK to `SchoolLevel`, plus `teachers` and `courses` named relations.
- **`Course`**: removed `gradeLevel String?` and `department String?`. Added `schoolLevelId Int?` and `departmentId Int?` FKs.
- **`Class`**: added `sectionId Int?` FK to `Section`. Removed the `attendance Attendance[]` back-relation (Attendance no longer references Class).
- **`Attendance`**: removed `classId Int` field and its relation to `Class`. Updated `@@unique` from `(enrollmentId, classId, attendanceDate)` to `(enrollmentId, attendanceDate)`.
- **`AcademicYear`**: removed `students Student[]`. Added `sections Section[]` and `studentHistories StudentGradeLevelHistory[]`.
- **`Enrollment`**: added `periodGrades PeriodGrade[]` back-relation.
- **`Term`**: added `periodGrades PeriodGrade[]` back-relation.

### Naming Note
The `Class.section` field (a raw `String?`) was kept as-is to avoid a naming conflict with the new `Section` model relation, which was aliased as `section_rel` on `Class`.

## Database Changes

No migration has been created yet — that is Task 2. This task covers only the schema definition.

New tables to be created:
- `school_levels`
- `grade_levels`
- `sections`
- `student_grade_level_history`
- `period_grades`

Columns dropped (via migration):
- `students.current_grade_level`, `students.section`, `students.academic_year_id`
- `teachers.department`
- `courses.grade_level`, `courses.department`
- `attendance.class_id`

Columns added (via migration):
- `teachers.school_level_id`, `teachers.department_id`
- `departments.school_level_id`
- `courses.school_level_id`, `courses.department_id`
- `classes.section_id`

## Testing Notes

- Schema validated successfully with `pnpm prisma validate`.
- Run `pnpm prisma migrate dev --name school-level-refactor` (Task 2) to apply to the database.
- Existing seed data will need updating (Task 3) to populate `SchoolLevel` and `GradeLevel` reference data.
- Jest mock setup (Task 4) will need the five new models added to the mock PrismaClient.
