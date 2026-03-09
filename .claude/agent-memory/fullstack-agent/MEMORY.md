# Fullstack Agent Memory — School Portal

## Project Root
`/Users/james.ordinola/Documents/Repos/shool-portal`

## Key File Locations
- Prisma schema: `backend/prisma/schema.prisma`
- Backend entry: `backend/src/app.ts`
- Frontend axios client: `frontend/src/lib/axios.ts`
- Auth store: `frontend/src/store/authStore.ts`
- Sidebar nav: `frontend/src/components/layout/Sidebar.tsx`
- Change docs: `changes/feat/` and `changes/bug/`
- Agent memory: `.claude/agent-memory/fullstack-agent/`

## Backend Conventions
- Router type: `const router: IRouter = Router()` (Express 5)
- Param access: bracket notation `req.params['id']`
- Controller return type: `Promise<void>`
- Static routes (e.g. `/upcoming`, `/my`) must be registered BEFORE `/:id`
- Auth: `authenticate` middleware on all protected routes; `authorize('Role1', 'Role2')` for write ops
- Response shape: `{ data: ... }` for single/list, `{ message: '...' }` for delete
- Error: throw `new Error('Model not found')` in service; controller catches and returns 404
- Service functions: `findAll`, `findById`, `create`, `update`, `remove`, plus domain-specific methods
- Prisma: use `prisma.model.findMany/findUnique/create/update/delete` — no raw SQL

## Frontend Conventions
- Route groups: `(auth)/` for login/register, `(dashboard)/` for app pages
- Interactive components: must have `'use client'` directive
- API calls: always use `apiClient` from `@/lib/axios` (never raw fetch)
- Forms: React Hook Form + Yup (`yupResolver`)
- State: Zustand via `useAuthStore` from `@/store/authStore`
- Role check: `user?.roles?.some((r) => ['Administrator', 'Teacher'].includes(r))`
- Common components: `Badge`, `EmptyState`, `Spinner`, `Alert`, `Pagination` in `src/components/`
- No external UI libraries; TailwindCSS v4 only

## Prisma Schema Notes
- `Event` model exists (mapped to `events` table) — has `eventId`, `title`, `description`, `eventType`, `startDate`, `endDate`, `location`, `createdBy`, `isAllDay`, `createdAt`. No `classId` — class-scoped events need a schema migration.
- No soft-delete on `Event` — use hard delete.
- `NotificationType` enum includes `Event` — future notification wiring hook.
- Field mapping pattern: Prisma camelCase (`eventType`, `isAllDay`) — normalize to frontend names at page level, not in components.

## API Route Inventory (registered in app.ts)
All under `/api/`: auth, users, departments, courses, academic-years, terms, classes,
students, teachers, enrollments, attendance, materials, assignments, submissions,
grades, announcements, messages, notifications, analytics, calendar

## Patterns Confirmed
- Services are pure functions (no class), exported individually
- Controllers import `* as service` and spread request body for create/update
- `/// <reference path="../types/express.d.ts" />` at top of every controller (for `req.user`)
- Change docs always go in `changes/feat/<kebab-name>.md`
