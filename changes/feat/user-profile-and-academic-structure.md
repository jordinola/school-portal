# User Profile Management & Academic Structure APIs

**Date**: 2026-03-07
**Type**: feat
**Scope**: backend

## Summary

Implemented Task 3 (User Profile Management) and Task 4 (Academic Structure) for the School Portal backend. Added full CRUD endpoints for departments, courses, academic years, terms, and classes, plus user profile read/update and password change.

## Changes Made

### New Service Files
- `backend/src/services/user.service.ts` — `getUserProfile`, `updateUserProfile`, `changePassword`
- `backend/src/services/department.service.ts` — `findAll`, `findById`, `create`, `update`, `remove`
- `backend/src/services/course.service.ts` — `findAll` (with status/department filters), `findById`, `create`, `update`, `remove`, `findByDepartment`
- `backend/src/services/academicYear.service.ts` — `findAll`, `findCurrent`, `create`, `update`
- `backend/src/services/term.service.ts` — `findAll` (optional academicYearId filter), `findById`, `create`, `setCurrent` (transactional)
- `backend/src/services/class.service.ts` — `findAll` (with termId/teacherId/courseId filters), `findById`, `findByTeacher`, `getStudents`, `create`, `update`, `remove`

### New Controller Files
- `backend/src/controllers/user.controller.ts`
- `backend/src/controllers/department.controller.ts`
- `backend/src/controllers/course.controller.ts`
- `backend/src/controllers/academicYear.controller.ts`
- `backend/src/controllers/term.controller.ts`
- `backend/src/controllers/class.controller.ts`

### New Route Files
- `backend/src/routes/user.routes.ts` — `GET/PUT /api/users/profile`, `PUT /api/users/change-password`
- `backend/src/routes/department.routes.ts` — full CRUD on `/api/departments`
- `backend/src/routes/course.routes.ts` — full CRUD on `/api/courses` + `/api/courses/department/:dept`
- `backend/src/routes/academicYear.routes.ts` — `/api/academic-years` with `/current` special route
- `backend/src/routes/term.routes.ts` — `/api/terms` with `/:id/set-current`
- `backend/src/routes/class.routes.ts` — full CRUD on `/api/classes` + `/teacher/:teacherId` + `/:id/students`

### Modified Files
- `backend/src/app.ts` — registered all six new routers under their respective `/api/*` prefixes

## Design Decisions

### Route ordering (static before dynamic)
`/current`, `/department/:dept`, and `/teacher/:teacherId` routes are all declared before `/:id` within their respective routers to prevent Express matching the literal string as a param value.

### Separate term router
Terms are mounted at `/api/terms` via their own `term.routes.ts` rather than piggybacking on the academic year router. This keeps concerns cleanly separated and avoids confusing double-mount tricks.

### `IRouter` explicit annotation
Express 5 (`@types/express-serve-static-core@5.x`) triggers TS2742 when `router` type is inferred. All route files use `const router: IRouter = Router()` — matching the existing `auth.routes.ts` pattern.

### `req.params` bracket-cast pattern
Express 5 `ParamsDictionary` types values as `string | string[]`. All controllers use `req.params['id'] as string` to satisfy strict TypeScript without disabling checks.

### `setCurrent` uses a transaction
`term.service.ts#setCurrent` uses `prisma.$transaction` to atomically set `isCurrent: false` on all sibling terms then `isCurrent: true` on the target — preventing race conditions leaving multiple current terms.

### Department budget as `number` in input DTOs
Prisma maps `budget` to `Decimal`. The service accepts `number` in the input interface and passes it directly to Prisma, which handles the Decimal conversion internally.

### Explicit `select` shapes on course/class queries
`_count: { select: { classes: true } }` on courses and `_count: { select: { enrollments: true } }` on classes gives the API consumers class-count and enrollment-count without a separate query.

## Database Changes

No schema migrations — all models already exist in `backend/prisma/schema.prisma`.

## Testing Notes

- `GET /api/users/profile` — requires valid Bearer token; returns user object without passwordHash
- `PUT /api/users/change-password` with wrong `currentPassword` — returns 400 `{ error: 'Current password is incorrect' }`
- `GET /api/departments` — public (no auth required for reads on departments)
- `POST /api/departments` without Administrator role token — returns 403
- `GET /api/courses?status=Active` — returns only Active courses
- `GET /api/courses?department=Mathematics` — filters by department string
- `GET /api/academic-years/current` — returns academic year with nested terms array; 404 if none marked current
- `GET /api/classes/teacher/1` — returns classes for teacher ID 1 (must be defined before `/:id`)
- `GET /api/classes/1/students` — returns Enrolled enrollments with student+user for class 1
- `PUT /api/terms/1/set-current` — atomically sets term 1 as current, clears others in same year
- `npx tsc --noEmit` passes with zero errors from `backend/`
