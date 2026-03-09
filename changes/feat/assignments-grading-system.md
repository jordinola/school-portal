# Assignments & Grading System

**Date**: 2026-03-08
**Type**: feat
**Scope**: backend

## Summary
Implemented a full assignments and grading system for the School Portal backend. This covers creating and managing assignments per class, student submissions with versioning and late-detection, per-assignment grading with upsert semantics, bulk grading, and weighted final grade calculation.

## Changes Made

### New Services
- `backend/src/services/assignment.service.ts` — CRUD for assignments, material linking via `AssignmentMaterial` upsert
- `backend/src/services/submission.service.ts` — Student submission creation with version tracking and automatic late detection, plus list endpoints by enrollment and by assignment
- `backend/src/services/grade.service.ts` — `createOrUpdateGrade` (find-first + create/update pattern due to no unique constraint on Grade), `bulkGrade`, `getEnrollmentGrades`, `getClassGrades`, `calculateFinalGrade` (weighted average, writes back to `enrollment.finalGrade` / `finalPercentage`)

### New Controllers
- `backend/src/controllers/assignment.controller.ts` — thin HTTP layer; delegates to assignment service; handles 404 on not-found, 400 on missing fields, 201 on create
- `backend/src/controllers/submission.controller.ts` — thin HTTP layer; delegates to submission service; handles 404, 400, 201 on submit
- `backend/src/controllers/grade.controller.ts` — thin HTTP layer; delegates to grade service; handles 400 validation, 201 on grade create/update

### New Routes
- `backend/src/routes/assignment.routes.ts` — `/api/assignments/:id` (GET, PUT, DELETE, POST /materials)
- `backend/src/routes/submission.routes.ts` — `/api/submissions` (POST, GET /enrollment/:id, GET /assignment/:id)
- `backend/src/routes/grade.routes.ts` — `/api/grades` (POST, POST /bulk, GET /enrollment/:id, GET /class/:id, GET /final/:id)

### Modified Files
- `backend/src/routes/class.routes.ts` — Added class-scoped assignment routes (`GET /:classId/assignments`, `POST /:classId/assignments`) and imported `assignmentController`
- `backend/src/app.ts` — Registered `assignmentRouter`, `submissionRouter`, and `gradeRouter` under `/api/assignments`, `/api/submissions`, `/api/grades`

## Design Decisions

- **No repository layer**: Consistent with the existing codebase pattern (Routes → Controllers → Services with Prisma directly in services).
- **Grade upsert workaround**: The `Grade` model has no unique constraint on `(enrollmentId, assignmentId)`, so the service uses `findFirst` followed by `update` or `create` rather than Prisma's `upsert` (which requires a unique where clause).
- **AssignmentType as enum import**: Used `AssignmentType` from `@prisma/client` to avoid `any` casting on the assignment type field, keeping strict TypeScript compliance.
- **StorageProvider as enum import**: Same approach for submission storage provider.
- **Late detection**: Submission service compares `new Date()` to `assignment.dueDate` at submission time and sets `isLate` and `submissionStatus` accordingly.
- **Version tracking**: Submissions query the last version for the same `(enrollmentId, assignmentId)` pair and increment, supporting resubmissions.
- **Weighted final grade**: `calculateFinalGrade` uses the `weightPercentage` on each assignment to compute a weighted average and writes back to the enrollment record. Falls back to 0% if no weight is defined.
- **Route ordering**: In all route files, named/specific paths (`/bulk`, `/enrollment/:id`, `/class/:id`, `/final/:id`) are registered before dynamic `/:id` patterns to prevent route shadowing — consistent with existing patterns (e.g., `enrollment.routes.ts`).
- **IRouter typing**: All route files declare `const router: IRouter = Router()` per established Express 5 pattern to avoid TS2742.

## Database Changes
No schema migrations required. All models (`Assignment`, `Grade`, `StudentSubmission`, `AssignmentMaterial`) were already present in `backend/prisma/schema.prisma`.

## Testing Notes
- `POST /api/classes/:classId/assignments` — create an assignment; verify 400 when `title` or `totalPoints` missing
- `GET /api/classes/:classId/assignments` — returns ordered list by `dueDate asc`
- `GET /api/assignments/:id` — 404 when ID does not exist
- `PUT /api/assignments/:id` — partial update; verify 404 on missing
- `DELETE /api/assignments/:id` — verify 404 on missing
- `POST /api/assignments/:id/materials` — requires `materialId` in body
- `POST /api/submissions` — submit with `enrollmentId`, `assignmentId`, `submissionUrl`; resubmit same pair to verify version increments; submit after due date to verify `isLate: true` and `submissionStatus: 'Late'`
- `GET /api/submissions/enrollment/:enrollmentId` — lists with assignment info
- `GET /api/submissions/assignment/:assignmentId` — lists with student info
- `POST /api/grades` — grade an assignment; re-POST same pair to verify upsert (update path)
- `POST /api/grades/bulk` — array of grade objects; verify count in response
- `GET /api/grades/enrollment/:enrollmentId` — grades with assignment detail
- `GET /api/grades/class/:classId` — all grades for all students in a class
- `GET /api/grades/final/:enrollmentId` — triggers weighted calculation, writes back to enrollment, returns `{ finalPercentage, letterGrade }`
