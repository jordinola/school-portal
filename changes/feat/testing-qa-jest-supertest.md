# Testing & QA — Jest + Supertest Backend Test Suite

**Date**: 2026-03-08
**Type**: feat
**Scope**: backend

## Summary

Added a complete unit and integration test suite for the backend using Jest, ts-jest, and Supertest. Tests cover the auth HTTP layer (integration), the student service (unit), and the analytics service (unit). All 26 tests pass with no real database connection required.

## Changes Made

- `backend/package.json` — replaced placeholder `test` script with `jest`, added `test:coverage` and `test:watch` scripts; `jest`, `ts-jest`, `@types/jest`, `supertest`, `@types/supertest` were installed as devDependencies.
- `backend/jest.config.ts` — created Jest configuration: `ts-jest` preset, `node` environment, `testMatch` targeting `__tests__/**/*.test.ts`, `@/` alias mapper, `setupFiles` pointing to the global setup module, `clearMocks: true`.
- `backend/src/__tests__/setup.ts` — global setup file that sets minimal env vars (`DATABASE_URL`, `JWT_SECRET`, `NODE_ENV`) and mocks `../lib/prisma` entirely so all service tests run without a real Postgres connection.
- `backend/src/__tests__/auth.test.ts` — Supertest integration tests for `POST /api/auth/login`, `GET /api/auth/me`, and `POST /api/auth/logout` (9 tests).
- `backend/src/__tests__/student.test.ts` — unit tests for `student.service`: `findAll` pagination/search/filter logic, `findById` happy-path and not-found, `remove` (8 tests).
- `backend/src/__tests__/analytics.test.ts` — unit tests for `analytics.service`: `getAdminOverview`, `getGradeDistribution` bucket math, `getAttendanceSummary` rate calculation (9 tests).

## Design Decisions

### Mock-only approach (no test database)
All Prisma calls are intercepted by a single `jest.mock('../lib/prisma', ...)` in `setup.ts`. This avoids the need for a test Postgres instance, making tests runnable in CI with no external dependencies. The tradeoff is that the mock shapes must be kept in sync with the actual schema manually.

### `setupFiles` (not `setupFilesAfterFramework`)
The setup file runs *before* the Jest test framework is installed. This is intentional: `jest.mock()` in `setupFiles` applies globally across all test files without needing to repeat the mock call in every suite. The correct Jest config key is `setupFiles`.

### Auth test uses `username`, not `email`
The actual `loginUser` service accepts `{ username, password }` — the Prisma query is `findUnique({ where: { username } })`. Tests were written to match the real service contract, not the task specification which incorrectly assumed email-based login.

### `findById` throws, does not return null
`student.service.findById` throws `'Student not found'` when the student is missing. The student tests use `rejects.toThrow()` accordingly, not `expect(result).toBeNull()`.

### Per-test spies on `hashUtils` and `jwtUtils`
Auth integration tests spy on `comparePassword`, `signToken`, and `verifyToken` per test case (not globally) so each test controls its own outcome without affecting others. `clearMocks: true` in the Jest config resets spy state between tests.

### Analytics count mock ordering
`getAttendanceSummary` calls `prisma.attendance.count` five times in a `Promise.all`. Tests use `.mockResolvedValueOnce()` chaining to control each call's return value in order.

## Database Changes

None. This task adds test infrastructure only.

## Testing Notes

Run the full suite:
```bash
pnpm --filter backend test
```

Run with coverage report:
```bash
pnpm --filter backend test:coverage
```

Run in watch mode during development:
```bash
pnpm --filter backend test:watch
```

**All 26 tests pass. Test suites: 3. Time: ~3.7 s.**

### Edge cases exercised
- Auth: missing user, inactive user, wrong password, valid login, missing token, invalid token, valid token.
- Students: pagination skip calculation, default params, search filter shape, status filter, count/findMany where-clause parity, not-found throw, soft-delete Prisma call.
- Analytics: overview with real counts, zero-record case, enrollment status filter assertion, grade bucket math (A/C/F distribution), zero-grade case, attendance rate formula, zero-record attendance.
