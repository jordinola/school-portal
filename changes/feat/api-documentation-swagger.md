# API Documentation — Swagger/OpenAPI

**Date**: 2026-03-08
**Type**: feat
**Scope**: backend

## Summary
Integrated Swagger UI and OpenAPI 3.0 documentation into the backend. The interactive docs are served at `/api/docs` and the raw spec JSON is available at `/api/docs.json`. JSDoc annotations were added to the five most critical route files (auth, students, teachers, enrollments, attendance) covering all their endpoints.

## Changes Made
- `backend/src/config/swagger.ts` — **Created**: Swagger JSDoc configuration with OpenAPI 3.0 definition. Includes reusable component schemas (User, Student, Teacher, Course, Enrollment, AttendanceRecord, request/response DTOs, PaginatedResponse, Error), global bearerAuth security scheme, and all 16 API tags. The `apis` glob points to `./src/routes/*.ts` so any future `@swagger` JSDoc added to any route file is picked up automatically.
- `backend/src/app.ts` — **Updated**: Added `swagger-ui-express` and `./config/swagger` imports; mounted `GET /api/docs` (Swagger UI) and `GET /api/docs.json` (raw spec) before the API routes.
- `backend/src/routes/auth.routes.ts` — **Updated**: Added `@swagger` JSDoc annotations for POST `/register`, POST `/login`, POST `/logout`, GET `/me`.
- `backend/src/routes/student.routes.ts` — **Updated**: Added `@swagger` annotations for GET `/search`, GET `/`, POST `/`, GET `/:id`, PUT `/:id`, DELETE `/:id`, GET `/:id/enrollments`, GET `/:id/report-card`.
- `backend/src/routes/teacher.routes.ts` — **Updated**: Added `@swagger` annotations for GET `/`, POST `/`, GET `/:id`, PUT `/:id`, DELETE `/:id`, GET `/:id/classes`, GET `/:id/schedule`.
- `backend/src/routes/enrollment.routes.ts` — **Updated**: Added `@swagger` annotations for POST `/`, GET `/student/:id`, GET `/class/:id`, GET `/transcript/:studentId`, PUT `/:id/drop`.
- `backend/src/routes/attendance.routes.ts` — **Updated**: Added `@swagger` annotations for POST `/`, POST `/bulk`, GET `/class/:classId/date/:date`, GET `/student/:studentId`, GET `/reports/class/:classId`, GET `/reports/student/:studentId/term/:termId`, PUT `/:id`.

## Design Decisions
- **Separate config file** (`config/swagger.ts`): Keeps the OpenAPI definition self-contained and out of `app.ts`. The spec is built once at startup via `swaggerJsdoc()` and reused for both the UI and the raw JSON endpoint.
- **Component schemas defined centrally**: All reusable schemas (DTOs) are defined in `swagger.ts` under `components.schemas` rather than inline in each route, enabling `$ref` reuse and keeping annotations in route files concise.
- **Global `security: [{ bearerAuth: [] }]`**: Applied at the spec level so every endpoint requires a JWT by default. Individual public endpoints (login, register) override this with `security: []`.
- **`apis: ['./src/routes/*.ts']`**: Glob captures all route files, so any new route file with `@swagger` JSDoc is included without touching `swagger.ts`.
- **Raw spec endpoint** (`GET /api/docs.json`): Allows tooling (Postman, code generators) to import the spec directly without screen-scraping the UI.

## Database Changes
None.

## Testing Notes
- Install packages first (see install commands in task notes below).
- Start the dev server: `pnpm --filter backend dev`.
- Open `http://localhost:4000/api/docs` — Swagger UI should render with all 16 tag groups visible.
- Open `http://localhost:4000/api/docs.json` — raw OpenAPI JSON spec.
- Use the "Authorize" button in Swagger UI, paste a valid JWT, then try any protected endpoint (e.g., GET `/api/students`).
- Unauthenticated calls to login/register should work without a token (they declare `security: []`).

## Install Commands Required
The following packages are not yet in `backend/package.json` and must be installed:
```
pnpm --filter backend add swagger-jsdoc swagger-ui-express
pnpm --filter backend add -D @types/swagger-jsdoc @types/swagger-ui-express
```
