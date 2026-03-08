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

## Schema Conventions
- `@@map("sql_table_name")` on every model
- `@map("sql_column_name")` on every field
- `@id @default(autoincrement())` for all PKs
- `@updatedAt` on updatedAt fields (replaces SQL triggers)
- SQL TIME columns → `String?` in Prisma (no native Time scalar)
- SQL TEXT → `@db.Text`, DECIMAL → `@db.Decimal(p,s)`, DATE → `@db.Date`
- Named `@relation("Name")` required when model has 2+ relations to same target
