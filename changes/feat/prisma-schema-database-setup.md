# Prisma Schema & Database Setup

**Date**: 2026-03-07
**Type**: feat
**Scope**: backend | database

## Summary

Implemented the full Prisma ORM setup for the school portal backend using Prisma 7.4.2 with PostgreSQL. Created the complete schema mirroring all 27 tables and 18 enums from `database/init/01_schema.sql`, configured the adapter-based client connection (Prisma 7 requirement), ran the initial migration, seeded reference data, and verified zero TypeScript errors.

## Changes Made

- **`backend/prisma/schema.prisma`** — Created: Full Prisma schema with 18 enums and 27 models, all mapped to SQL table/column names via `@@map` and `@map`. Includes all constraints, unique indexes, relations, and correct native types for PostgreSQL.
- **`backend/prisma.config.ts`** — Created: Prisma 7 configuration file using `defineConfig`, loads `.env` via `dotenv`, provides `datasource.url` from `DATABASE_URL`.
- **`backend/prisma/seed.ts`** — Created: Seed script that uses `@prisma/adapter-pg` to initialize `PrismaClient`, upserts roles, academic year, terms, department, and course.
- **`backend/src/lib/prisma.ts`** — Created: Singleton `PrismaClient` using `@prisma/adapter-pg`, with query/error logging in development mode and global instance caching for hot-reload safety.
- **`backend/package.json`** — Modified: Added `"prisma": { "seed": "ts-node --compiler-options '{\"module\":\"commonjs\",\"esModuleInterop\":true}' prisma/seed.ts" }` and added `@prisma/adapter-pg` dependency.
- **`backend/prisma/migrations/20260308013904_init/migration.sql`** — Created by Prisma migrate: Initial migration SQL applying all 27 tables and 18 enums.

## Design Decisions

### Prisma 7 Breaking Changes Handled
Prisma 7 introduced two major breaking changes from v6:
1. **No `url` in `schema.prisma` datasource block**: The connection URL moved to `prisma.config.ts`. The schema retains `datasource db { provider = "postgresql" }` for native type dialect awareness.
2. **`PrismaClient` requires an adapter**: `new PrismaClient()` without an adapter throws. All client instances now use `new PrismaPg({ connectionString })` from `@prisma/adapter-pg`.

### StudentSubmission — No Direct Student Relation
The `student_submissions` SQL table has no `student_id` FK — only `enrollment_id` and `assignment_id`. Following the task spec, the `Student` model has no `submissions` relation. To access a student from a submission, you traverse `submission.enrollment.student`.

### Time Columns as String
SQL `TIME` columns (`start_time`, `end_time`, `check_in_time`) are mapped as `String?` in Prisma since there is no native `Time` scalar. This preserves the original format (e.g., `"09:00:00"`).

### `@updatedAt` Replaces SQL Triggers
The SQL schema uses `update_updated_at_column()` triggers. Prisma's `@updatedAt` attribute on `updatedAt` fields replaces these triggers at the ORM layer — Prisma sets the value automatically on every update.

### Singleton Pattern for Hot-Reload Safety
`src/lib/prisma.ts` caches the `PrismaClient` instance on `globalThis` to prevent connection pool exhaustion during nodemon hot-reloads in development.

## Database Changes

**Migration name**: `20260308013904_init`

**Tables created** (27):
`users`, `roles`, `user_roles`, `students`, `teachers`, `parents`, `student_parents`, `departments`, `courses`, `academic_years`, `terms`, `classes`, `enrollments`, `assignments`, `grades`, `attendance`, `announcements`, `messages`, `notifications`, `events`, `course_materials`, `assignment_materials`, `student_submissions`, `resource_categories`, `material_categories`, `material_permissions`, `material_access_log`

**Enums created** (18):
`UserStatus`, `GenderType`, `StudentStatus`, `TeacherStatus`, `EmploymentType`, `EnrollmentStatus`, `AssignmentType`, `AttendanceStatus`, `AcademicYearStatus`, `CourseStatus`, `AnnouncementTarget`, `AnnouncementPriority`, `NotificationType`, `MaterialType`, `MaterialStatus`, `StorageProvider`, `RelationshipType`, `SubmissionStatus`

## Testing Notes

- Run `docker start school_portal_db` to ensure the PostgreSQL container is up before testing.
- `npx prisma migrate dev` — run from `backend/` to apply schema changes.
- `npx prisma db seed` — run from `backend/` to re-seed reference data.
- Seed is idempotent — uses `upsert` throughout, safe to run multiple times.
- `npx tsc --noEmit` from `backend/` confirms zero TypeScript errors.
- Verify seed: `docker exec school_portal_db psql -U user -d school_portal -c "SELECT role_name FROM roles;"`
