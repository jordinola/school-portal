# Schema Relations Design — Peru School Portal

**Date:** 2026-03-10
**Status:** Approved
**Scope:** Full structural redesign (Approach B) to support proper entity relations for a large Peruvian K-12 school system

---

## Context

The existing schema has a mature base (25+ models) but contains data integrity gaps and missing structural models needed for Peru's three-stage school system: Initial (Kinder), Primary (Elementary 1–6), and Secondary (High School 1–5). A single portal instance may manage one or all three stages.

---

## Goals

1. Fix data integrity issues — broken string fields where FKs should exist
2. Add school level and grade/section structure for Peru's education system
3. Track student grade progression and retention (repitencia)
4. Support period-based grade reporting (bimestre/trimestre)
5. Clean up structural redundancies

---

## Section 1: School Level & Organization

### New Enum: `SchoolLevelType`

```
Initial | Primary | Secondary
```

Values are in English; the UI layer handles localization (Inicial / Primaria / Secundaria).

### New Model: `SchoolLevel`

| Field | Type | Notes |
|---|---|---|
| `schoolLevelId` | Int PK | |
| `type` | SchoolLevelType | Unique |
| `name` | String | e.g., "Initial Education" |
| `description` | String? | |

A school has 1–3 rows in this table. This is a reference/lookup table.

### Changes to `Department`

- Add `schoolLevelId` FK → `SchoolLevel` (nullable — allows departments not tied to a stage)

### Changes to `Teacher`

- Remove string field `department`
- Add `schoolLevelId` FK → `SchoolLevel` (required — every teacher belongs to exactly one stage; cross-stage teaching is not allowed)
- Add `departmentId` FK → `Department` (nullable — Inicial teachers may not belong to a formal department)

### Changes to `Course`

- Remove string field `department`
- Add `schoolLevelId` FK → `SchoolLevel` (required — every course belongs to a stage)
- Add `departmentId` FK → `Department` (nullable)

---

## Section 2: Grade Level & Section Structure

### New Model: `GradeLevel`

| Field | Type | Notes |
|---|---|---|
| `gradeLevelId` | Int PK | |
| `schoolLevelId` | Int FK | → SchoolLevel |
| `levelNumber` | Int | Year within stage (Initial: 1–3, Primary: 1–6, Secondary: 1–5) |
| `levelName` | String | Display name e.g. "1st Grade" — UI localizes |

Unique constraint: `(schoolLevelId, levelNumber)`

### New Model: `Section`

| Field | Type | Notes |
|---|---|---|
| `sectionId` | Int PK | |
| `gradeLevelId` | Int FK | → GradeLevel |
| `academicYearId` | Int FK | → AcademicYear (sections re-created each year) |
| `sectionName` | String | Letter or custom name (e.g., "A", "B", "Mariposas") |
| `tutorId` | Int? FK | → Teacher (homeroom/tutor teacher for this section) |

Unique constraint: `(gradeLevelId, academicYearId, sectionName)`

The tutor is a regular Teacher record — no special model needed; the FK on Section is sufficient.

### Changes to `Class`

- Add `sectionId` FK → `Section` (required — every class is taught to a specific section)

This enforces that subject classes (e.g., Math, Science) are explicitly linked to a grade/section within an academic year.

---

## Section 3: Student Grade Level History

### New Enum: `GradeLevelHistoryStatus`

```
InProgress | Promoted | Retained | Transferred | Graduated
```

### New Model: `StudentGradeLevelHistory`

| Field | Type | Notes |
|---|---|---|
| `historyId` | Int PK | |
| `studentId` | Int FK | → Student |
| `sectionId` | Int FK | → Section (implies grade level, school level, academic year) |
| `academicYearId` | Int FK | → AcademicYear (denormalized for query performance) |
| `status` | GradeLevelHistoryStatus | Default: InProgress |
| `promotionDate` | Date? | When the outcome was recorded |

Unique constraint: `(studentId, academicYearId)` — one record per student per year.

**Retention handling:** If a student is `Retained`, next year a new history record is created pointing to the same `GradeLevel` in a new `Section` for the new `AcademicYear`.

**Current grade lookup:** Filter history by `status = InProgress` and the active academic year.

### Changes to `Student`

Remove the following fields (fully replaced by `StudentGradeLevelHistory`):
- `currentGradeLevel` (String)
- `section` (String)
- `academicYearId` (Int FK)

---

## Section 4: Period-Based Grade Reporting

### New Model: `PeriodGrade`

| Field | Type | Notes |
|---|---|---|
| `periodGradeId` | Int PK | |
| `enrollmentId` | Int FK | → Enrollment (identifies student + class/subject) |
| `termId` | Int FK | → Term (identifies bimestre/trimestre) |
| `numericGrade` | Decimal(5,2) | Peru typically uses 0–20 scale |
| `letterGrade` | String? | Optional letter equivalent |
| `notes` | String? | |
| `gradedBy` | Int? FK | → Teacher |
| `createdAt` | DateTime | |
| `updatedAt` | DateTime | |

Unique constraint: `(enrollmentId, termId)` — one period grade per student per subject per term.

### Grade Drill-Down Hierarchy

```
Student
  └── StudentGradeLevelHistory (year + section/grade level + outcome)
        └── Enrollment (per subject/class)
              ├── PeriodGrade (per bimestre/trimestre)        [NEW]
              ├── Grade (per assignment)                      [EXISTING]
              └── Enrollment.finalGrade / finalPercentage     [EXISTING — annual]
```

---

## Section 5: Attendance Cleanup

### Changes to `Attendance`

- Remove `classId` field (redundant — derivable via `enrollment.classId`)
- Update unique constraint: `(enrollmentId, classId, attendanceDate)` → `(enrollmentId, attendanceDate)`

---

## Out of Scope

- Fee / Payment model (planned for a future iteration)

---

## Migration Notes

Since the project is in early development with no production data, migrations can be destructive rather than additive:

1. Create new tables: `SchoolLevel`, `GradeLevel`, `Section`, `StudentGradeLevelHistory`, `PeriodGrade`
2. Add new FK columns to existing tables: `Department`, `Teacher`, `Course`, `Class`
3. Drop deprecated string columns: `Teacher.department`, `Course.department`, `Student.currentGradeLevel`, `Student.section`, `Student.academicYearId`
4. Drop `Attendance.classId` and update its unique constraint
5. Seed `SchoolLevel` and `GradeLevel` reference data as part of migration
