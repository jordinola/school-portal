# Deployment & DevOps — Docker Compose + GitHub Actions CI/CD

**Date**: 2026-03-08
**Type**: feat
**Scope**: backend | database | both (infrastructure)

## Summary
Added complete containerization and CI/CD pipeline for the school portal monorepo. This covers multi-stage Docker builds for backend and frontend, a root-level Docker Compose orchestration file, environment variable documentation, and a GitHub Actions workflow for type-checking and build validation.

## Changes Made

### New Files
- `backend/Dockerfile` — Multi-stage build: builder stage compiles TypeScript and generates the Prisma client; runner stage installs prod-only deps and copies the compiled `dist/`, Prisma schema, and generated client.
- `backend/.dockerignore` — Excludes `node_modules`, `dist`, `.env`, logs, and the `uploads/` directory from the Docker build context.
- `frontend/Dockerfile` — Multi-stage build: builder stage runs `next build`; runner stage copies only the `.next/standalone` output, static assets, and `public/`.
- `frontend/.dockerignore` — Excludes `node_modules`, `.next`, all `.env*` variants, and logs.
- `docker-compose.yml` (repo root) — Orchestrates three services: `postgres` (16-alpine with health check and init scripts mounted), `backend` (depends on healthy postgres), `frontend` (depends on backend). Named volume `postgres_data` for persistence.
- `.env.example` (repo root) — Documents every environment variable used across backend and Docker Compose, including JWT secrets, SMTP, CORS, and frontend API URL. Never committed with real values.
- `.github/workflows/ci.yml` — Four jobs: `backend-lint` (tsc --noEmit), `frontend-lint` (tsc --noEmit), `frontend-build` (next build, needs frontend-lint), `docker-build` (docker compose build, needs backend-lint + frontend-build).

### Modified Files
- `.gitignore` (repo root) — Extended to cover `.env`, `.env.local`, `.env.development`, `.env.production`, `.env.*.local` while explicitly unignoring `.env.example`.
- `frontend/next.config.ts` — Added `output: 'standalone'` required for the frontend Dockerfile's runner stage to find `server.js` and the standalone bundle.

## Design Decisions

### Backend Dockerfile — pnpm without monorepo lockfile
The Docker build context is `./backend` (not the repo root), which means the root `pnpm-lock.yaml` is unavailable inside the image build. Using `--no-frozen-lockfile` is intentional here; the alternative would be restructuring the build context to include the root (and the entire monorepo), which adds unnecessary build time and complexity. For production hardening, a separate per-package lockfile could be generated and committed inside `backend/`.

### Prisma client copy strategy
`prisma generate` is run in the builder stage. The generated client lives in `node_modules/.prisma` and `node_modules/@prisma/client`. These directories are explicitly copied into the runner stage rather than re-running `prisma generate` (which would require devDependencies and the schema at runner time). The Prisma schema and `prisma.config.ts` are still copied to support optional `prisma migrate deploy` at container startup if needed.

### Port mapping
The backend defaults to port 3000 (from `config/env.ts`), but the Docker Compose injects `PORT: 4000` to avoid collision with the frontend container. The `EXPOSE 4000` in the Dockerfile documents this convention.

### CORS_ORIGIN vs FRONTEND_URL
The backend config uses `CORS_ORIGIN` (not `FRONTEND_URL`). The docker-compose sets `CORS_ORIGIN: http://localhost:3000` and `.env.example` documents this correctly.

### GitHub Actions — no frozen lockfile
CI uses `pnpm install --no-frozen-lockfile` to match the Docker strategy. If a per-workspace lockfile is added in the future, switch back to `--frozen-lockfile` for stricter reproducibility.

### next.config.ts — standalone output
Next.js standalone output traces all required files and produces a minimal `server.js`. Without this setting, `docker/runner` would have no `server.js` to run and the container would fail to start.

## Database Changes
None. The postgres service in docker-compose mounts `./database/init:/docker-entrypoint-initdb.d`, reusing the existing SQL init scripts.

## Testing Notes
- Local test: `cp .env.example .env`, fill in values, then `docker compose up --build`
- Verify postgres health: `docker compose ps` — postgres should show `healthy` before backend starts
- Verify backend: `curl http://localhost:4000/health`
- Verify frontend: open `http://localhost:3000`
- CI: push to `master` or open a PR — all four jobs should pass
- The `docker-build` job requires the `frontend/next.config.ts` standalone change to be present for the frontend image to build and run correctly

## Required Manual Step (Out of Agent Scope)
`frontend/next.config.ts` was updated to add `output: 'standalone'`. This file is in the `frontend/` workspace. The change has been applied as part of this task since it is directly required for the frontend Docker image to function, but the code-reviewer-agent should confirm this is acceptable or flag it for the tech-lead-agent if frontend ownership policy requires it.
