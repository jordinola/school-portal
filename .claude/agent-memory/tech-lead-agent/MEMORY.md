# Tech Lead Agent Memory

## Branch Naming & ID Tracker
- Format: `[feat|bug]-[3-digit-id]-[kebab-case-description]`
- Last used ID: `002` (bug-002-fix-register-role-case-mismatch)
- Next ID: `003`

## Implementation Plan Progress
- Plan file: `/Users/james.ordinola/Documents/Repos/shool-portal/claude/school_portal_v2_implementation_plan.md`
- Total tasks: 17
- Task 1 (Prisma Schema & DB Setup): IN PROGRESS — branch `feat-001-prisma-schema-database-setup`
- Task 2+: Pending Task 1 completion

## Key Backend Facts
- Entry: `backend/src/index.ts` → imports from `backend/src/app.ts`
- `app.ts` exports `{ app, httpServer, io }` — Socket.io already scaffolded
- `config/env.ts` reads all env vars (DATABASE_URL, JWT_SECRET, etc.)
- `middleware/index.ts` — `applyMiddleware()` applies helmet, cors, morgan, body parsing
- `routes/health.ts` — only route currently registered at `/health`
- No `backend/prisma/` directory yet — Task 1 creates it
- Prisma packages already installed: `@prisma/client@^7.4.2`, `prisma@^7.4.2`
- Other deps installed: bcrypt, jsonwebtoken, multer, nodemailer, socket.io, pg, cors, helmet, morgan

## Key Frontend Facts
- See MEMORY.md in project root (auto-memory) for frontend structure

## Database Source of Truth
- Full PostgreSQL schema: `database/init/01_schema.sql`
- 27 core tables + 3 optional tables (library_books, book_issues, fees, timetable)
- All ENUMs defined in SQL — must be mirrored in Prisma schema
- `updated_at` triggers in SQL — Prisma handles via `@updatedAt`
- Composite unique constraints to mirror in Prisma `@@unique`

## Global Conventions (enforce on all agents)
- All DB access through Prisma — no raw SQL in application code
- `prisma.$transaction()` for multi-table writes
- Controllers thin; logic in service files
- API response shape: `{ data, message?, error? }`
- Pagination: `{ data, total, page, limit, hasMore }`
- TailwindCSS only — no inline styles, no Bootstrap
- Soft-delete: set `status` field, never hard delete user data
- `authenticate` middleware on all protected routes; `authorize(...roles)` for RBAC

## Delegation Patterns
- Backend-only tasks → backend-agent
- Frontend-only tasks → frontend-agent
- Cross-workspace tasks → fullstack-agent

## Known Bug Patterns
- Role case mismatch on register: frontend sends lowercase role values (`administrator`), DB seeds title-case (`Administrator`). Fix: normalise with `charAt(0).toUpperCase() + slice(1).toLowerCase()` in `auth.service.ts` before Prisma lookup. Fixed in bug-002.
- Frontend `ROLE_OPTIONS` values are intentionally lowercase — do not change them; normalise on the backend.

## Links to Detail Files
- (none yet — add as patterns emerge)
