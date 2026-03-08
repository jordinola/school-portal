# Enrollment System

**Date**: 2026-03-08
**Type**: feat
**Scope**: backend

## Summary
Implements a full enrollment system exposing REST endpoints for enrolling students in classes, viewing rosters, dropping enrollments, retrieving per-student enrollment lists, and generating transcripts with computed grade percentages and letter grades.

## Changes Made
- `backend/src/services/enrollment.service.ts` — Created. Contains all enrollment business logic and Prisma calls.
- `backend/src/controllers/enrollment.controller.ts` — Created. Thin HTTP layer that delegates to the service and maps errors to appropriate HTTP status codes.
- `backend/src/routes/enrollment.routes.ts` — Created. Declares all five routes with correct authentication/authorization middleware and route ordering to avoid conflicts.
- `backend/src/app.ts` — Modified. Added import for `enrollmentRouter` and registered it at `/api/enrollments`.

## Design Decisions
- **Layered architecture**: Routes → Controller → Service, matching the established pattern in the codebase.
- **Capacity-safe transactions**: `enrollStudent` and `dropEnrollment` both use `prisma.$transaction` to atomically update the enrollment record and the `currentEnrollment` counter on the class, preventing race-condition-induced over-enrollment.
- **Upsert on re-enroll**: If a student was previously dropped from a class, a second enroll call updates the existing record back to `Enrolled` rather than creating a duplicate row (the unique constraint `studentId_classId` enforces this). The `currentEnrollment` counter is only incremented for brand-new rows.
- **Route ordering**: Named segment routes (`/student/:id`, `/class/:id`, `/transcript/:studentId`) are declared before the dynamic `/:id/drop` route to ensure Express 5 matches them correctly.
- **Error typing**: Controller catch blocks cast `unknown` to `Error` (no `any`) to comply with TypeScript strict mode, replacing the `error: any` pattern in the task spec.
- **Transcript computation**: Grade percentage is calculated from weighted assignment scores. If the enrollment already has `finalPercentage`/`finalGrade` persisted, those stored values take precedence over the computed ones.

## Database Changes
None. No schema changes or migrations required. All models used (`Enrollment`, `Class`, `Student`, `User`, `Course`, `Term`, `Teacher`, `Grade`, `Assignment`) already exist.

## Testing Notes
- **Enroll**: `POST /api/enrollments` with `{ studentId, classId }`. Requires Administrator or Teacher token.
  - Returns 201 on success.
  - Returns 400 if already enrolled or class is at capacity.
  - Returns 400 if `studentId`/`classId` are missing from the body.
- **Student enrollments**: `GET /api/enrollments/student/:id` — returns all enrollments for a student with class, course, term, and teacher details.
- **Class roster**: `GET /api/enrollments/class/:id` — returns all active (`Enrolled`) students in a class, sorted by last name.
- **Drop**: `PUT /api/enrollments/:id/drop` — sets status to `Dropped` and decrements counter. Returns 404 if not found, 400 if not currently active.
- **Transcript**: `GET /api/enrollments/transcript/:studentId` — returns `Completed` and `Enrolled` records with computed or stored final grade.
- Edge cases covered: duplicate enroll, re-enroll after drop, capacity full, drop of already-dropped enrollment, missing body fields.
