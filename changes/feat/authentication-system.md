# Authentication System

**Date**: 2026-03-07
**Type**: feat
**Scope**: backend

## Summary

Implemented a complete JWT-based authentication system for the school portal backend. Provides user registration, login, logout, and current-user retrieval endpoints. Includes reusable `authenticate` and `authorize` middleware for protecting future routes.

## Changes Made

- **Created** `backend/src/utils/jwt.ts` — JWT sign/verify utilities using `jsonwebtoken`. Reads `JWT_SECRET` and `JWT_EXPIRES_IN` from `config/env.ts`.
- **Created** `backend/src/utils/hash.ts` — bcrypt password hashing and comparison with 12 salt rounds.
- **Created** `backend/src/types/express.d.ts` — Express `Request` type augmentation to add `user?: JwtPayload`. Uses `export {}` to make it a proper module augmentation file. Triple-slash references are added in consuming files for `ts-node` compatibility.
- **Created** `backend/src/middleware/authenticate.ts` — Reads `Authorization: Bearer <token>`, verifies JWT, attaches `req.user`. Returns 401 on missing/invalid token.
- **Created** `backend/src/middleware/authorize.ts` — Factory middleware `authorize(...roles)` that checks `req.user.roles` against required roles. Returns 403 on mismatch.
- **Created** `backend/src/services/auth.service.ts` — Business logic for `registerUser`, `loginUser`, and `getCurrentUser`. Uses `select` (not `omit`) to exclude `passwordHash` from the `getCurrentUser` response for Prisma 7 compatibility.
- **Created** `backend/src/controllers/auth.controller.ts` — Thin HTTP layer delegating to auth service. Maps service errors to appropriate HTTP status codes (409 for duplicates, 401 for bad credentials).
- **Created** `backend/src/routes/auth.routes.ts` — Router defining `POST /register`, `POST /login`, `POST /logout` (auth-guarded), `GET /me` (auth-guarded).
- **Modified** `backend/src/app.ts` — Added `authRouter` import + `app.use('/api/auth', authRouter)`. Added global error handler middleware after all routes.
- **Modified** `backend/.env` — Set `JWT_SECRET` to a real secret value (was placeholder `your_jwt_secret_here`).

## Design Decisions

- **Layered architecture**: Routes → Controller → Service, matching the existing codebase pattern established by `health.ts`.
- **`select` over `omit` in getCurrentUser**: Prisma 7's `omit` API has inconsistent TypeScript support in some query forms; explicit `select` is safer and more portable.
- **Triple-slash references for `ts-node`**: `ts-node` compiles files in isolation and doesn't always resolve `.d.ts` augmentation files from `include` globs. Adding `/// <reference path="../types/express.d.ts" />` in files that read/write `req.user` ensures both `tsc` and `ts-node` see the augmented type.
- **Config-based JWT secrets**: `jwt.ts` reads from `config/env.ts` rather than `process.env` directly, consistent with how the rest of the codebase accesses configuration.
- **Stateless logout**: JWT logout is client-side only (token deletion). No token blacklisting — that's a future enhancement if session invalidation is needed.
- **Error discrimination by message**: Service throws plain `Error` with specific messages; the controller catches known messages and maps them to 409/401 without a custom error class hierarchy. This is sufficient for this phase; a custom `AppError` class can be introduced when more endpoints are added.

## Database Changes

No schema changes. Uses existing `users`, `roles`, and `user_roles` tables created in Task 1.

## Testing Notes

All six acceptance criteria verified manually with `curl`:

1. `POST /api/auth/register` with `role: "Administrator"` — returns 201 with `{ data: { token, user } }`
2. Duplicate registration — returns 409
3. `POST /api/auth/login` with correct credentials — returns 200 with `{ data: { token, user } }`
4. Login with wrong password — returns 401 `{ error: "Invalid credentials" }`
5. `GET /api/auth/me` with valid Bearer token — returns 200 with user object (no passwordHash)
6. `GET /api/auth/me` without token — returns 401
7. `npx tsc --noEmit` passes with zero errors

Edge cases covered:
- Invalid JWT format returns 401
- Expired JWT returns 401
- Role not found during registration returns 400
- Inactive user cannot log in (status check in `loginUser`)
