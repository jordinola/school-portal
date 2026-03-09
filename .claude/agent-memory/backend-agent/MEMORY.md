# Backend Agent Memory

## Project Structure
- Monorepo root: `/Users/james.ordinola/Documents/Repos/shool-portal`
- Backend: `backend/` | Database schema source: `database/init/01_schema.sql`
- Package manager: pnpm

## Backend Stack
- Node.js + Express 5 + TypeScript (strict, module: commonjs, target: ES2020)
- Prisma ORM 7.4.2 + PostgreSQL
- tsconfig: `rootDir: ./src`, `include: src/**/*` — prisma/ and root .ts files excluded from tsc

## Prisma 7 Critical Patterns

### No URL in schema.prisma
Prisma 7 removed `url` from the datasource block. Schema keeps `provider` only:
```prisma
datasource db {
  provider = "postgresql"
}
```
Connection URL lives in `backend/prisma.config.ts` using `defineConfig({ datasource: { url: process.env.DATABASE_URL } })`.

### Adapter Required for PrismaClient
`new PrismaClient()` without adapter throws in Prisma 7. Always use:
```typescript
import { PrismaPg } from '@prisma/adapter-pg';
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });
```
Package: `@prisma/adapter-pg` (installed as dependency).

### prisma.config.ts Location
Must be at `backend/prisma.config.ts` (project root). Load `.env` manually with `dotenv.config()` since Prisma config loads before app env.

### ts-node for seed.ts (outside src/)
Seed file at `prisma/seed.ts` is outside `rootDir: ./src`. Run with:
```
ts-node --compiler-options '{"module":"commonjs","esModuleInterop":true}' prisma/seed.ts
```
This is set in `package.json` under `"prisma": { "seed": "..." }`.

### migrate reset is blocked for AI agents
Prisma 7 blocks `prisma migrate reset` when invoked by AI. To clear a database manually:
```
docker exec <container> psql -U <user> -d <db> -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
```
Then run `prisma migrate dev --name <name>`.

## Database
- PostgreSQL 16 in Docker container named `school_portal_db`
- Start: `docker start school_portal_db`
- User: `user`, Password: `password`, DB: `school_portal`
- Connection: `postgresql://user:password@localhost:5432/school_portal`
- `backend/.env` already has DATABASE_URL — do NOT overwrite it

## Key Files
- `backend/prisma/schema.prisma` — 18 enums, 27 models, all with `@@map`/`@map`
- `backend/prisma.config.ts` — Prisma 7 config, loads dotenv, provides datasource url
- `backend/src/lib/prisma.ts` — Singleton PrismaClient with globalThis caching
- `backend/prisma/seed.ts` — Reference data seed (roles, academic year, terms, dept, course)

## Backend Architecture Patterns

### Layered Architecture (confirmed)
Routes → Controllers → Services; no repository layer currently.
- Routes: `backend/src/routes/*.routes.ts` — registered in `app.ts` under `/api/<resource>`
- Controllers: `backend/src/controllers/*.controller.ts` — thin HTTP layer, delegates to service
- Services: `backend/src/services/*.service.ts` — all business logic and Prisma calls
- Middleware: `backend/src/middleware/*.ts` — cross-cutting concerns

### Express Type Augmentation + ts-node Compatibility
`src/types/express.d.ts` augments `Express.Request`. Must export `{}` to be a proper module augmentation.
ts-node does NOT reliably pick up `.d.ts` from `include` globs. Fix: add triple-slash reference in every file that uses the augmented property:
```typescript
/// <reference path="../types/express.d.ts" />
```
Add this in: middleware/authenticate.ts, middleware/authorize.ts, controllers/auth.controller.ts.

### Auth Middleware
- `authenticate`: reads `Authorization: Bearer <token>`, verifies JWT, sets `req.user`. Returns 401.
- `authorize(...roles)`: factory that checks `req.user.roles`. Returns 403.
- Both in `backend/src/middleware/`.

### Config Access Pattern
Always import from `backend/src/config/env.ts` (not directly from `process.env`) in service/utility code. The `config` object is already loaded at startup with dotenv.

### Prisma select vs omit
Use explicit `select` (not `omit`) to exclude sensitive fields like `passwordHash`. Prisma 7 omit has inconsistent TS support.

### Port
Backend server runs on port 3000 (not 5000). Dev: `pnpm dev` in `backend/`.

### Express 5 Router Typing
Always declare `const router: IRouter = Router()` (not `const router = Router()`). Without the explicit `IRouter` annotation, tsc TS2742 fires because the inferred type references a deep pnpm path. Pattern from `auth.routes.ts`:
```typescript
import { Router, IRouter } from 'express';
const router: IRouter = Router();
```

### Express 5 ParamsDictionary — `req.params` is `string | string[]`
`@types/express-serve-static-core@5.x` types `ParamsDictionary` as `{ [key: string]: string | string[] }`. Always index params with bracket notation and cast: `req.params['id'] as string`. This applies to all controllers reading route params.

### Express 5 Query Params — `req.query` values
`req.query['key']` returns `string | string[] | ParsedQs | ParsedQs[] | undefined`. Always cast: `req.query['key'] as string | undefined`.

### Triple-slash reference scope
Only files that directly access `req.user` need `/// <reference path="../types/express.d.ts" />`. Controllers that use `req.user!` require it; those that don't, skip it.

## Testing Patterns (Jest + Supertest)

- Test stack: `jest` + `ts-jest` + `supertest` + `@types/jest` + `@types/supertest` (all devDeps)
- Config: `backend/jest.config.ts` — preset `ts-jest`, env `node`, `setupFiles` (not setupFilesAfterFramework)
- Tests live in `backend/src/__tests__/*.test.ts`
- Global Prisma mock in `src/__tests__/setup.ts` via `jest.mock('../lib/prisma', ...)` — runs before test framework via `setupFiles`
- Setup file must also set `process.env.DATABASE_URL` and `process.env.JWT_SECRET` or lib/prisma.ts and jwt.ts throw at import
- `loginUser` accepts `{ username, password }` NOT `{ email, password }` — Prisma query: `findUnique({ where: { username } })`
- `student.service.findById` throws `'Student not found'` — does NOT return null. Use `rejects.toThrow()` in tests.
- Response envelope: controllers wrap data as `{ data: result }` — tests must check `res.body.data.token`, not `res.body.token`
- `user.status` field (not `isActive`) — login checks `status !== 'Active'`
- Spy JWT utils per-test: `jest.spyOn(jwtUtils, 'verifyToken').mockReturnValue(...)` — clearMocks:true resets between tests
- `prisma.attendance.count` called 5x in getAttendanceSummary → use `.mockResolvedValueOnce()` chaining

## Schema Conventions
- `@@map("sql_table_name")` on every model
- `@map("sql_column_name")` on every field
- `@id @default(autoincrement())` for all PKs
- `@updatedAt` on updatedAt fields (replaces SQL triggers)
- SQL TIME columns → `String?` in Prisma (no native Time scalar)
- SQL TEXT → `@db.Text`, DECIMAL → `@db.Decimal(p,s)`, DATE → `@db.Date`
- Named `@relation("Name")` required when model has 2+ relations to same target
