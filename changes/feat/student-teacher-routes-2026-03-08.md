# Student and Teacher Route Registration

**Date**: 2026-03-08
**Type**: feat
**Scope**: backend

## Summary

Created route files for the student and teacher resources and registered them in `app.ts`. The controllers and services for both resources already existed; this change wires them into the Express application.

## Changes Made

- **Created** `backend/src/routes/student.routes.ts` — defines all student endpoints with correct authentication and authorization middleware
- **Created** `backend/src/routes/teacher.routes.ts` — defines all teacher endpoints with correct authentication and authorization middleware
- **Modified** `backend/src/app.ts` — imported both new routers and registered them under `/api/students` and `/api/teachers`

## Design Decisions

- Followed the established `IRouter` typing pattern from `class.routes.ts` to avoid the TS2742 deep-path inference error under Express 5.
- Placed `GET /search` before `GET /:id` in the student router so Express does not treat the literal string `search` as a dynamic `:id` segment.
- Sub-resource routes (`/:id/enrollments`, `/:id/report-card`, `/:id/classes`, `/:id/schedule`) are grouped after their parent `/:id` route for readability, which is safe because Express matches them in declaration order and they include additional path segments that differentiate them from `/:id`.
- Authorization levels match the task specification exactly:
  - Students: POST (Administrator), PUT (Administrator + Teacher), DELETE (Administrator)
  - Teachers: POST, PUT, DELETE all restricted to Administrator only

## Database Changes

None. No schema or migration changes were required.

## Testing Notes

- `GET /api/students` — requires valid Bearer token; returns paginated list
- `GET /api/students/search?q=<term>` — must resolve before `GET /api/students/:id`
- `GET /api/students/:id` — returns full student profile including parents and active enrollments
- `POST /api/students` — requires Administrator role; creates user + student atomically
- `PUT /api/students/:id` — requires Administrator or Teacher role
- `DELETE /api/students/:id` — soft-deletes (sets status = Dropped); requires Administrator role
- `GET /api/students/:id/enrollments` — all enrollments with class/course/teacher detail
- `GET /api/students/:id/report-card` — computed weighted grade percentage and letter grade per enrollment
- `GET /api/teachers` — paginated list with optional `search` and `department` query params
- `GET /api/teachers/:id` — full profile with recent classes
- `POST /api/teachers` — creates user + teacher atomically; requires Administrator role
- `PUT /api/teachers/:id` — requires Administrator role
- `DELETE /api/teachers/:id` — soft-deletes (sets status = Resigned); requires Administrator role
- `GET /api/teachers/:id/classes` — all classes taught by this teacher
- `GET /api/teachers/:id/schedule` — classes in the current term only
- TypeScript: `npx tsc --noEmit` passes with zero errors
