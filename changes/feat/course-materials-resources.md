# Course Materials & Resources

**Date**: 2026-03-08
**Type**: feat
**Scope**: backend

## Summary
Implemented the Course Materials & Resources feature, exposing CRUD operations for `CourseMaterial` records, a read endpoint for `ResourceCategory` records, and an access-log endpoint for `MaterialAccessLog` records. All routes are protected by JWT authentication; mutation routes additionally require the Teacher or Administrator role.

## Changes Made
- `backend/src/services/material.service.ts` — **Created**. All business logic and Prisma calls: `getClassMaterials`, `getById`, `create`, `update`, `remove`, `getCategories`, `logAccess`.
- `backend/src/controllers/material.controller.ts` — **Created**. Thin HTTP layer delegating to the service. Handles 400/404 errors inline; passes unexpected errors to Express's global error handler.
- `backend/src/routes/material.routes.ts` — **Created**. Registers six routes under `/api/materials`. The `/categories` static route is declared before `/:id` to prevent shadowing.
- `backend/src/routes/class.routes.ts` — **Modified**. Added `GET /:classId/materials` route wired to `materialController.getClassMaterials`.
- `backend/src/app.ts` — **Modified**. Imported and registered `materialRouter` at `/api/materials`.

## Design Decisions
- **Layered architecture** (Routes → Controller → Service) followed strictly; no business logic lives in the controller.
- **Soft delete** via `status: 'Archived'` rather than a hard DELETE, preserving audit history and referential integrity.
- **View access logging on `getById`** is fired asynchronously (fire-and-forget with a silent catch) so that a log-write failure never degrades the read response.
- **`MaterialType` and `StorageProvider` enums** are imported from `@prisma/client` to avoid unsafe `any` casts. The service accepts a `string` from the caller and casts to the enum type at the Prisma boundary — keeping the public API flexible while remaining type-safe internally.
- **`/categories` route ordering**: declared before `/:id` in `material.routes.ts` so Express does not swallow the literal path segment as a dynamic parameter.
- **Triple-slash reference** (`/// <reference path="../types/express.d.ts" />`) added in the controller because it directly accesses `req.user`, following the established pattern in `authenticate.ts` and `authorize.ts`.

## Database Changes
No schema or migration changes. All models (`CourseMaterial`, `ResourceCategory`, `MaterialCategory`, `MaterialAccessLog`) already exist in `backend/prisma/schema.prisma`.

## Testing Notes
- `POST /api/materials` — requires `title`, `materialType`, `fileUrl` in body; authenticated as Teacher or Administrator. Returns 201.
- `GET /api/classes/:classId/materials` — returns only `Active` materials ordered by upload date descending.
- `GET /api/materials/categories` — must resolve before `GET /api/materials/:id` — verify route order is respected.
- `GET /api/materials/:id` — verify a `View` access log row is written to `material_access_log` after a successful fetch.
- `DELETE /api/materials/:id` — confirm row status changes to `Archived`, not physically deleted.
- `POST /api/materials/:id/access-log` — test with each of `View`, `Download`, `Edit`; confirm 400 for an invalid `accessType`.
- 404 responses expected when `materialId` does not exist on `GET`, `PUT`, and `DELETE`.
