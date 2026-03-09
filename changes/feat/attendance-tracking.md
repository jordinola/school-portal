# Attendance Tracking

**Date**: 2026-03-08
**Type**: feat
**Scope**: backend

## Summary
Implements a full attendance tracking API allowing teachers and administrators to mark, bulk-mark, update, and report on student attendance per class and term. Students can also query their own attendance history.

## Changes Made
- `backend/src/services/attendance.service.ts` — Created. All business logic and Prisma queries for attendance operations.
- `backend/src/controllers/attendance.controller.ts` — Created. Thin HTTP layer delegating entirely to the service; includes triple-slash reference for Express type augmentation.
- `backend/src/routes/attendance.routes.ts` — Created. Route definitions with `authenticate` and `authorize` middleware applied per endpoint.
- `backend/src/app.ts` — Registered `attendanceRouter` at `/api/attendance`.

## Design Decisions
- **Upsert for idempotency**: `markAttendance` uses Prisma `upsert` on the unique composite index `(enrollmentId, classId, attendanceDate)`, making repeated marks safe without duplicates.
- **Typed `where` clause**: The `getStudentAttendance` service function replaces the `any`-typed `where` object from the spec with a properly-typed local interface, preserving strict-mode compliance.
- **`AttendanceStatus` enum import**: The service imports the Prisma-generated `AttendanceStatus` enum instead of using `as any` casts, making status assignments fully type-safe.
- **`instanceof Error` guard**: The `update` controller narrows the caught error using `instanceof Error` instead of `error.message` on `unknown`, following strict-mode best practices.
- **Static routes before dynamic**: All named path segments (`/class/`, `/student/`, `/reports/`) are registered before the generic `/:id` PUT route to prevent Express 5 route shadowing.
- **`Promise<void>` return types**: All controller functions explicitly return `Promise<void>` as required by Express 5 async handler typings.
- **Layered architecture**: Routes -> Controllers -> Services. No direct Prisma calls in controllers or routes.
- **Authorization**: POST and PUT routes are restricted to `Teacher` and `Administrator` roles; GET routes require only authentication (students can view their own data).

## Database Changes
No schema or migration changes. The `Attendance` model with its composite unique constraint `@@unique([enrollmentId, classId, attendanceDate])` was already present in `backend/prisma/schema.prisma`.

## Testing Notes
- POST `/api/attendance` with a valid `enrollmentId`, `classId`, `attendanceDate`, and `status` should create a record; repeating the same call with a different `status` should update it (upsert).
- POST `/api/attendance/bulk` accepts `{ records: [...] }` and returns all saved records.
- GET `/api/attendance/class/:classId/date/:date` — verify student names appear in ascending last-name order.
- GET `/api/attendance/student/:studentId?classId=<id>` — `classId` query param is optional; omitting it returns all classes.
- GET `/api/attendance/reports/class/:classId` — verify percentage calculation: present+late / total.
- GET `/api/attendance/reports/student/:studentId/term/:termId` — verify records are scoped to the given term.
- PUT `/api/attendance/:id` with a non-existent ID should return 404.
- All write endpoints should return 403 when called with a Student-role token.
