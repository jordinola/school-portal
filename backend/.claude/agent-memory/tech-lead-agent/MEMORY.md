# Tech Lead Agent Memory

## Branch Naming
- Format: `[feat|bug]-[3-digit-id]-[kebab-case-description]`
- Session counter starts at 001; increment per requirement

## Project Architecture

### Monorepo Root: `/Users/james.ordinola/Documents/Repos/shool-portal`
- Package manager: pnpm 9
- Workspaces: `backend`, `frontend`, `infrastructure`, `database`
- Root pnpm-lock.yaml is canonical (frontend also has its own pnpm-lock.yaml — known non-blocking warning)

### Backend (`/Users/james.ordinola/Documents/Repos/shool-portal/backend`)
- TypeScript 5.9.3, Express 5, Prisma 7.4.2, Node 20+
- `tsconfig.json`: strict mode, `skipLibCheck: true`, includes only `src/**/*`
- Tests: jest 30 + ts-jest 29 (version mismatch — works at runtime, but upgrade to ts-jest 30 when feasible)
- Test setup: `src/__tests__/setup.ts` mocks Prisma globally; 40 tests pass after bug-001 expansion

### Frontend (`/Users/james.ordinola/Documents/Repos/shool-portal/frontend`)
- Next.js 16, App Router, TypeScript, Tailwind v4
- Has its own `pnpm-lock.yaml` (non-blocking, kept for standalone installs)

## CI (`/.github/workflows/ci.yml`)
- GitHub Actions, pnpm 9, Node 20
- `backend-lint` job: install → prisma generate → tsc --noEmit
- `frontend-lint` job: install → tsc --noEmit
- `frontend-build` job: Next.js build
- `docker-build` job: docker compose build

## Critical Known Issues

### Prisma 7 — No Automatic postinstall Generate (RESOLVED)
- **Problem**: Prisma 7 does NOT run `prisma generate` automatically on `pnpm install`. The generated `.prisma/client/` directory must exist for `@prisma/client` types to be available. Without it, TypeScript fails with module-not-found errors.
- **Fix applied**:
  1. Added `"postinstall": "prisma generate"` to `backend/package.json` scripts
  2. Added explicit `pnpm exec prisma generate` step in CI before the `tsc --noEmit` step
- **Files changed**: `backend/package.json`, `.github/workflows/ci.yml`

### skipLibCheck false — Library Errors (Known, Not a Bug)
- Running `tsc --skipLibCheck false` surfaces errors in `engine.io` types (missing `@types/ws`)
- These are third-party library issues, not our code. `skipLibCheck: true` in tsconfig correctly suppresses them.
- Do NOT add `@types/ws` to silence these — it would be masking a transitive dependency issue.

## Subagent Delegation Patterns
- Frontend-only: `frontend-agent`
- Backend/database: `backend-agent`
- Both or 3+ workspaces: `fullstack-agent`

## Backend API Response Envelope
- ALL backend controllers respond with `res.json({ data })` — the payload is always wrapped in `{ data: T }`.
- Axios further wraps the HTTP response body in `res.data`.
- Therefore the actual TypeScript generic for any `axiosInstance.get<>()` call must be `{ data: T }`, not `T` directly.
- Correct extraction pattern: `axiosInstance.get<{ data: T[] }>(url)` then `res.data.data ?? []`.
- Wrong pattern that causes runtime crashes: `axiosInstance.get<T[]>(url)` then `res.data` (gives the envelope object instead of the array).
- Affected file confirmed: `frontend/src/components/dashboard/AdminDashboard.tsx` (fixed in bug-002).

## Branch Counter
- Last used: `feat-004` (add-student-full-form)
- Next session starts at: `005`

## Zod in Backend
- Zod v4 is now installed in `backend/package.json` as a production dependency.
- Use `z.object()`, `z.string().email()`, `z.array().min(n)` — all v4 compatible.
- Validators live in `backend/src/validators/` — one file per domain.
- When the validator replaces the service interface, define a separate lightweight `UpdateXInput` type in the service to keep the update endpoint functional without coupling it to the full Zod schema.

## Service Interface Pattern (after Zod refactor)
- Do NOT export `CreateXInput` from the service file once it is imported from the validator.
- Export a separate `UpdateXInput` interface from the service for PATCH/PUT endpoints.
- The controller casts `req.body` to `UpdateXInput` for update routes.

## StudentStatus Enum (extended)
- Now includes: Active, Inactive, Graduated, Transferred, Dropped, Suspended
- StudentTable.tsx STATUS_BADGE map must cover all enum values or TypeScript will error.
- New badge variants used: gray (Inactive), purple (Suspended).

## Known Hydration Patterns
- `suppressHydrationWarning` on `<html>` is the correct fix whenever the root element's attributes are mutated before hydration (dark mode class via inline script, lang attribute via Zustand persist + useEffect).
- This prop only suppresses mismatch warnings for that one element's attributes — child mismatches are still reported. It is safe to apply narrowly to `<html>`.
- Do NOT remove the inline theme script in `layout.tsx` — it is the dark mode flash prevention mechanism.
