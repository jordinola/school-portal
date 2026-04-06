# School Portal

A comprehensive, full-stack school management platform built as a pnpm monorepo. It covers the full lifecycle of academic operations — from enrollment and scheduling to grading, attendance, real-time messaging, and learning materials — across Initial, Primary, and Secondary school levels.

---

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
  - [High-Level Diagram](#high-level-diagram)
  - [Architectural Decisions](#architectural-decisions)
- [Database Design](#database-design)
  - [Entity Relationship Diagram](#entity-relationship-diagram)
- [Project Structure](#project-structure)
- [Requirements](#requirements)
- [Running the Solution](#running-the-solution)
  - [Docker (recommended)](#docker-recommended)
  - [Local Development](#local-development)
- [Environment Variables](#environment-variables)
- [CI/CD](#cicd)

---

## Features

| Area | Capabilities |
|---|---|
| **Authentication** | JWT access + refresh tokens, role-based access control (Admin, Teacher, Student, Parent) |
| **Academic Structure** | School levels, grade levels, sections, academic years, terms |
| **People Management** | Students (with health records, emergency contacts), Teachers, Parents, Users |
| **Departments & Courses** | Department hierarchy, courses scoped per school level and grade level |
| **Classes & Scheduling** | Class creation, weekly schedule slots, individual class sessions |
| **Enrollment** | Manual and automatic enrollment when an academic year is active |
| **Assignments & Grading** | Homework, quizzes, exams, projects; per-assignment and per-period grades |
| **Attendance** | Daily attendance records with real-time Socket.io updates |
| **Learning Materials** | Upload/link materials per class, fine-grained access permissions, delivery tracking |
| **Communication** | Direct messages, system announcements, notification system |
| **Calendar** | School-wide event calendar |
| **Dashboards & Analytics** | Role-specific dashboards (student assistance chart, grades overview, etc.) |
| **Internationalization** | Full i18n in Spanish, English, and French |
| **API Documentation** | Auto-generated Swagger/OpenAPI UI at `/api/docs` |
| **Containerized** | Multi-stage Docker builds for both services, orchestrated via Docker Compose |

---

## Architecture

### High-Level Diagram

```mermaid
graph TB
    subgraph Client
        BR["Browser\nAdmin / Teacher / Student / Parent"]
    end

    subgraph DC["Docker Compose"]
        subgraph FE["Frontend Service :3000"]
            NX["Next.js 16 (App Router)\nTypeScript 5 · React 19 · Tailwind CSS 4"]
            ZU["Zustand Stores\nAuth · Language"]
            AX["Axios HTTP Client\n(JWT interceptors)"]
            SK_C["Socket.io-client"]
        end

        subgraph BE["Backend Service :4000"]
            EX["Express 5\nTypeScript 5"]
            MW["Middleware\nJWT Auth · RBAC · Multer"]
            RT["REST API Routes\n30+ resource endpoints"]
            SVC["Services\nBusiness Logic"]
            SK_S["Socket.io Server\nReal-time events"]
            PR["Prisma ORM"]
        end

        subgraph DB["Database :5432"]
            PG[("PostgreSQL 16\n41 models")]
        end
    end

    BR -- "HTTPS / HTTP" --> FE
    BR -. "WebSocket" .-> SK_S
    AX -- "REST :4000/api" --> RT
    SK_C -. "WebSocket" .-> SK_S
    RT --> MW --> SVC --> PR --> PG
    SK_S --> SVC
```

### Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| **Monorepo** | pnpm workspaces | Single lockfile, shared tooling, atomic commits across frontend and backend |
| **Backend framework** | Express 5 | Minimal, well-understood, easy to layer middleware and custom routing |
| **Frontend framework** | Next.js 16 (App Router) | SSR + static generation, file-based routing, standalone Docker output |
| **ORM** | Prisma 7 | Type-safe queries, migration management, Prisma Studio for inspection |
| **Database** | PostgreSQL 16 | Relational integrity critical for academic records; JSON column support for flexible metadata |
| **Auth** | JWT (access + refresh) | Stateless, easy horizontal scaling; short-lived access tokens limit exposure |
| **Real-time** | Socket.io | Room-based broadcast (per class, per user) with automatic WebSocket → polling fallback |
| **State management** | Zustand | Lightweight, no boilerplate; SSR-safe hydration pattern for Next.js |
| **Styling** | Tailwind CSS 4 | Utility-first keeps components self-contained, no context-switch to stylesheets |
| **Validation** | Zod (backend) + Yup (frontend) | Schema-first validation with TypeScript inference |
| **i18n** | i18next + react-i18next | Namespace-based JSON files, runtime language switching without full reload |
| **Containerization** | Docker multi-stage builds | Separate builder and runtime stages minimize final image size |
| **CI** | GitHub Actions | Lint → type-check → build → docker-build pipeline on every push |

#### Key Design Patterns

- **Layered backend:** `routes → controllers → services → Prisma`. Controllers only parse HTTP concerns; services hold all business logic.
- **Role-based access:** A `UserRole` join table allows a single user to hold multiple roles (e.g., a teacher who is also an admin).
- **Multi-level curriculum:** Courses and departments are scoped to school levels via junction tables (`CourseSchoolLevel`, `DepartmentSchoolLevel`), keeping data clean across Initial / Primary / Secondary.
- **Auto-enrollment:** When an academic year is marked active, students are automatically enrolled in the relevant classes for their grade level.
- **Material delivery tracking:** Each student has a `StudentMaterialDelivery` record per material, moving through `Pending → PartiallyDelivered → Delivered`.

---

## Database Design

The database has **41 models** organized into logical domains.

### Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o{ UserRole : has
    Role ||--o{ UserRole : assigned_via
    User ||--o| Student : "profile"
    User ||--o| Teacher : "profile"
    User ||--o| Parent : "profile"

    Student ||--o{ Enrollment : enrolled_in
    Student ||--o{ Attendance : tracked_by
    Student ||--o{ StudentSubmission : submits
    Student ||--o{ Grade : receives
    Student ||--o{ StudentParent : has
    Parent ||--o{ StudentParent : guardian_of

    SchoolLevel ||--o{ GradeLevel : contains
    GradeLevel ||--o{ Section : has
    GradeLevel ||--o{ CourseGradeLevel : offers

    AcademicYear ||--o{ Term : has
    AcademicYear ||--o{ StudentGradeLevelHistory : tracks

    Department ||--o{ DepartmentSchoolLevel : scoped_to
    Course ||--o{ CourseSchoolLevel : scoped_to
    Course ||--o{ CourseGradeLevel : taught_at

    SchoolClass ||--o{ ScheduleSlot : scheduled_via
    SchoolClass ||--o{ ClassSession : runs
    SchoolClass ||--o{ Enrollment : has
    SchoolClass ||--o{ ClassMaterial : contains

    ClassSession ||--o{ Assignment : has
    Assignment ||--o{ AssignmentMaterial : includes
    Assignment ||--o{ StudentSubmission : receives
    StudentSubmission ||--o| Grade : graded_as

    CourseMaterial ||--o{ ClassMaterial : used_in
    CourseMaterial ||--o{ StudentMaterialDelivery : tracked_by
    CourseMaterial ||--o{ MaterialAccessLog : audited_via

    User ||--o{ Message : sends
    User ||--o{ Notification : receives
    User ||--o{ Announcement : targets
    User ||--o{ Event : creates
```

> The full interactive database diagram is available at [`docs/superpowers/database_diagrams/database-diagram.html`](docs/superpowers/database_diagrams/database-diagram.html).
> The system architecture draw.io file is at [`docs/architecture.drawio`](docs/architecture.drawio).

#### Domain Summary

| Domain | Models |
|---|---|
| **Users & Auth** | `User`, `Role`, `UserRole` |
| **People** | `Student`, `Teacher`, `Parent`, `StudentParent`, `StudentHealth`, `EmergencyContact` |
| **Academic Structure** | `SchoolLevel`, `GradeLevel`, `Section`, `AcademicYear`, `Term`, `StudentGradeLevelHistory` |
| **Curriculum** | `Department`, `DepartmentSchoolLevel`, `Course`, `CourseSchoolLevel`, `CourseGradeLevel` |
| **Classes** | `Class`, `ScheduleSlot`, `ClassSession`, `Enrollment` |
| **Assessment** | `Assignment`, `AssignmentMaterial`, `StudentSubmission`, `Grade`, `PeriodGrade` |
| **Attendance** | `Attendance` |
| **Materials** | `CourseMaterial`, `ClassMaterial`, `StudentMaterialDelivery`, `MaterialCategory`, `ResourceCategory`, `MaterialPermission`, `MaterialAccessLog` |
| **Communication** | `Message`, `Notification`, `Announcement` |
| **Calendar** | `Event` |

---

## Project Structure

```
school-portal/
├── backend/              # Express 5 + TypeScript REST API
├── frontend/             # Next.js 16 web application
├── infrastructure/       # Deployment configuration (WIP)
├── docs/
│   ├── architecture.drawio              # Draw.io system architecture diagram
│   └── superpowers/
│       ├── database_diagrams/           # Interactive HTML database diagram
│       ├── plans/                       # Feature implementation plans
│       └── specs/                       # Feature design specs
├── changes/              # Changelog entries (feat / bug)
├── docker-compose.yml    # Local dev + production stack
├── .env.example          # Environment variable template
├── pnpm-workspace.yaml   # Monorepo workspace definition
└── package.json          # Root package (workspace scripts)
```

---

## Requirements

| Dependency | Minimum Version | Notes |
|---|---|---|
| Node.js | 20.x | Required by both services |
| pnpm | 9.x | Package manager (`npm i -g pnpm`) |
| Docker | 24.x | For containerized deployment |
| Docker Compose | 2.x (V2 plugin) | Bundled with Docker Desktop |
| PostgreSQL | 16.x | Only needed for local non-Docker development |

---

## Running the Solution

### Docker (recommended)

This is the simplest way to run the full stack (frontend + backend + database) in a single command.

**1. Clone and configure**
```bash
git clone https://github.com/jordinola/school-portal.git
cd school-portal
cp .env.example .env
# Edit .env with your actual secrets (JWT, DB password, SMTP, etc.)
```

**2. Start all services**
```bash
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:4000 |
| API Docs (Swagger) | http://localhost:4000/api/docs |

**3. Run database migrations** (first run only)
```bash
docker compose exec backend pnpm prisma:migrate
```

**4. Stop services**
```bash
docker compose down
# To also remove volumes (wipes the database):
docker compose down -v
```

---

### Local Development

Run each service independently for faster hot-reload cycles.

**1. Install dependencies**
```bash
pnpm install
```

**2. Configure environment**
```bash
cp .env.example .env
# Set DATABASE_URL to point to a local PostgreSQL instance
```

**3. Start PostgreSQL** (if not using Docker for the database)
```bash
docker compose up postgres -d
```

**4. Run migrations and generate Prisma client**
```bash
cd backend
pnpm prisma:migrate
pnpm prisma:generate
```

**5. Start backend**
```bash
# From the repo root
pnpm dev:backend
# API available at http://localhost:4000
```

**6. Start frontend** (in a separate terminal)
```bash
# From the repo root
pnpm dev:frontend
# App available at http://localhost:3000
```

**Useful development commands**

```bash
# Run backend tests
cd backend && pnpm test

# Run tests with coverage
cd backend && pnpm test:coverage

# Open Prisma Studio (database GUI)
cd backend && pnpm prisma:studio

# TypeScript type check (both services)
pnpm --filter backend tsc --noEmit
pnpm --filter frontend tsc --noEmit
```

---

## Environment Variables

Copy `.env.example` to `.env` and fill in all values before starting.

```env
# Database
POSTGRES_DB=school_portal
POSTGRES_USER=postgres
POSTGRES_PASSWORD=<secure_password>
DATABASE_URL=postgresql://postgres:<password>@localhost:5432/school_portal

# JWT
JWT_SECRET=<min_32_chars>
JWT_EXPIRES_IN=7d
JWT_REFRESH_SECRET=<min_32_chars>
JWT_REFRESH_EXPIRES_IN=30d

# Server
NODE_ENV=production
PORT=4000
CORS_ORIGIN=http://localhost:3000

# Email (optional — leave blank to disable)
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=no-reply@example.com
SMTP_PASS=<smtp_password>
EMAIL_FROM=School Portal <no-reply@example.com>

# File uploads
MAX_FILE_SIZE_MB=10
UPLOAD_DIR=uploads

# Frontend
NEXT_PUBLIC_API_URL=http://localhost:4000
```

---

## CI/CD

The GitHub Actions pipeline (`.github/workflows/ci.yml`) runs on every push and pull request:

```
backend-lint ──┐
               ├──► docker-build
frontend-lint ──► frontend-build ──┘
```

| Job | What it does |
|---|---|
| `backend-lint` | TypeScript type-check on the backend (`tsc --noEmit`) |
| `frontend-lint` | TypeScript type-check on the frontend |
| `frontend-build` | Full Next.js production build |
| `docker-build` | `docker compose build` to validate both Dockerfiles |
