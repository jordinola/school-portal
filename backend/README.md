# Backend — School Portal API

RESTful API server for the School Portal platform, built with Express 5 and TypeScript. Provides authentication, all academic-domain resources, file uploads, real-time events via Socket.io, and auto-generated API documentation.

---

## Table of Contents

- [Technologies & Versions](#technologies--versions)
- [Architecture](#architecture)
  - [Layer Diagram](#layer-diagram)
  - [Request Flow](#request-flow)
  - [Directory Structure](#directory-structure)
- [API Overview](#api-overview)
- [Real-time Events](#real-time-events)
- [Database](#database)
- [Running Locally](#running-locally)
- [Testing](#testing)

---

## Technologies & Versions

### Runtime & Framework

| Technology | Version | Role |
|---|---|---|
| **Node.js** | 20.x | JavaScript runtime |
| **TypeScript** | 5.9.3 | Type safety across the entire codebase |
| **Express** | 5.2.1 | HTTP server and routing framework |
| **Socket.io** | 4.8.3 | WebSocket-based real-time communication |

### Database & ORM

| Technology | Version | Role |
|---|---|---|
| **PostgreSQL** | 16 | Primary relational database |
| **Prisma** | 7.4.2 | Type-safe ORM, migration manager, schema source of truth |

### Authentication & Security

| Technology | Version | Role |
|---|---|---|
| **jsonwebtoken** | 9.x | JWT access and refresh token issuance and verification |
| **bcrypt** | 6.0.0 | Password hashing (cost factor 12) |
| **Zod** | 4.3.6 | Runtime schema validation for all request bodies and params |

### File Handling & Communication

| Technology | Version | Role |
|---|---|---|
| **Multer** | 2.1.1 | Multipart file upload middleware |
| **Nodemailer** | 8.0.1 | SMTP email delivery |

### Documentation & Observability

| Technology | Version | Role |
|---|---|---|
| **Swagger UI Express** | latest | Serves OpenAPI UI at `/api/docs` |
| **swagger-jsdoc** | latest | Generates OpenAPI spec from JSDoc comments |
| **Morgan** | 1.10.1 | HTTP request logging |

### Development & Testing

| Technology | Version | Role |
|---|---|---|
| **Jest** | 30.2.0 | Unit and integration test runner |
| **Supertest** | 7.2.2 | HTTP assertion library for integration tests |
| **Nodemon** | 3.1.14 | Auto-reload on file changes |
| **tsx / ts-node** | latest | Run TypeScript files directly in development |

---

## Architecture

### Layer Diagram

```mermaid
graph TB
    subgraph HTTP["HTTP / WebSocket Layer"]
        EX["Express 5\napp.ts"]
        SK["Socket.io Server"]
    end

    subgraph MW["Middleware Pipeline"]
        AUTH["authenticate.ts\nJWT verification"]
        AUTHZ["authorize.ts\nRole-based access (RBAC)"]
        VAL["Zod validators\nRequest schema validation"]
        UPL["Multer\nFile upload"]
        LOG["Morgan\nRequest logging"]
    end

    subgraph ROUTES["Routes (30+)"]
        R1["auth.routes"]
        R2["student.routes"]
        R3["class.routes"]
        R4["assignment.routes"]
        RN["... 26 more"]
    end

    subgraph CTRL["Controllers (30+)"]
        C1["Parse HTTP req/res\nDelegate to service"]
    end

    subgraph SVC["Services (30+)"]
        S1["Business logic\nOrchestration\nError handling"]
    end

    subgraph ORM["Data Layer"]
        PRI["Prisma Client\nType-safe queries"]
    end

    subgraph DB["Database"]
        PG[("PostgreSQL 16")]
    end

    EX --> MW --> ROUTES --> CTRL --> SVC --> ORM --> PG
    SK --> SVC
```

### Request Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant MW as Middleware
    participant RT as Router
    participant CT as Controller
    participant SV as Service
    participant PR as Prisma
    participant DB as PostgreSQL

    C->>MW: HTTP Request + JWT header
    MW->>MW: authenticate() — verify token
    MW->>MW: authorize() — check role
    MW->>MW: validate() — Zod schema
    MW->>RT: Validated request
    RT->>CT: Route handler
    CT->>SV: Call service method
    SV->>PR: Prisma query
    PR->>DB: SQL
    DB-->>PR: Result set
    PR-->>SV: Typed model objects
    SV-->>CT: Business result / error
    CT-->>C: JSON response
```

### Directory Structure

```
backend/
├── src/
│   ├── index.ts                  # Entry point — creates HTTP server, attaches Socket.io
│   ├── app.ts                    # Express app setup, global middleware, route mounting
│   ├── config/
│   │   ├── env.ts                # Environment variable loading and validation
│   │   └── swagger.ts            # OpenAPI/Swagger configuration
│   ├── middleware/
│   │   ├── authenticate.ts       # JWT token verification
│   │   ├── authorize.ts          # Role-based access control (RBAC)
│   │   ├── upload.middleware.ts  # Multer file upload setup
│   │   └── index.ts              # Middleware stack composition
│   ├── routes/                   # 30+ route files (one per resource)
│   ├── controllers/              # 30+ controller files (HTTP layer only)
│   ├── services/                 # 30+ service files (all business logic lives here)
│   ├── validators/               # Zod schemas for every request type
│   ├── types/                    # Shared TypeScript type definitions
│   ├── utils/                    # Helpers (JWT, response formatting, etc.)
│   ├── lib/                      # Shared singleton instances (Prisma client)
│   ├── socket/
│   │   └── index.ts              # Socket.io setup, room management, event handlers
│   └── __tests__/                # Jest test suites
├── prisma/
│   ├── schema.prisma             # Data model — single source of truth
│   └── migrations/               # 18 SQL migration files
├── Dockerfile                    # Multi-stage production image (Node 20 Alpine)
├── package.json
└── tsconfig.json
```

---

## API Overview

All endpoints are prefixed with `/api`. Full interactive documentation is available at `http://localhost:4000/api/docs` when the server is running.

| Prefix | Resource |
|---|---|
| `/api/auth` | Login, register, token refresh |
| `/api/users` | User management |
| `/api/students` | Student CRUD, health records, emergency contacts |
| `/api/teachers` | Teacher CRUD |
| `/api/school-levels` | School level configuration |
| `/api/grade-levels` | Grade level management |
| `/api/sections` | Section / cohort management |
| `/api/academic-years` | Academic year lifecycle |
| `/api/terms` | Term management within an academic year |
| `/api/departments` | Department hierarchy |
| `/api/courses` | Course management |
| `/api/classes` | Class instances (section + course + year) |
| `/api/class-sessions` | Individual class meetings |
| `/api/enrollments` | Enrollment management (manual + auto) |
| `/api/attendance` | Daily attendance records |
| `/api/assignments` | Homework, quizzes, exams, projects |
| `/api/submissions` | Student submission tracking |
| `/api/grades` | Per-assignment grade management |
| `/api/period-grades` | Term-level aggregated grades |
| `/api/materials` | Course material upload and management |
| `/api/class-materials` | Materials bundled per class |
| `/api/announcements` | Targeted announcements |
| `/api/messages` | Direct messaging (threaded) |
| `/api/notifications` | System notifications |
| `/api/calendar` | Calendar events |
| `/api/analytics` | Dashboard analytics data |
| `/api/student-grade-history` | Student grade level history per year |
| `/health` | Service health check |

---

## Real-time Events

Socket.io is initialized in `src/socket/index.ts` and shares the same HTTP server as Express.

**Authentication:** Clients must pass a valid JWT in the Socket.io handshake `auth.token` field.

**Rooms**

| Room | Purpose |
|---|---|
| `user:{userId}` | Per-user notifications and personal updates |
| `class:{classId}` | Class-scoped broadcasts (attendance, announcements) |

**Events**

| Client → Server | Server → Client | Description |
|---|---|---|
| `join:class` | — | Subscribe to a class room |
| `leave:class` | — | Unsubscribe from a class room |
| — | `attendance:updated` | Broadcast when attendance is recorded for a class session |

---

## Database

The Prisma schema (`prisma/schema.prisma`) is the single source of truth for the data model. There are **41 models** across 10 domains. See the [root README](../README.md#database-design) for the full ERD.

**Useful Prisma commands**

```bash
# Apply pending migrations to the database
pnpm prisma:migrate

# Generate / regenerate the Prisma client after schema changes
pnpm prisma:generate

# Open the Prisma Studio visual database browser
pnpm prisma:studio
```

---

## Running Locally

**Prerequisites:** Node.js 20, pnpm 9, PostgreSQL 16 running and accessible.

```bash
# 1. Install dependencies (from repo root)
pnpm install

# 2. Set up environment
cp ../.env.example ../.env
# Edit .env — set DATABASE_URL to your local PostgreSQL instance

# 3. Run migrations
pnpm prisma:migrate

# 4. Generate Prisma client
pnpm prisma:generate

# 5. Start in development mode (hot-reload)
pnpm dev
# Server available at http://localhost:4000
# Swagger UI at http://localhost:4000/api/docs
```

**Available scripts**

```bash
pnpm dev              # Start with Nodemon + tsx (hot-reload)
pnpm build            # Compile TypeScript → dist/
pnpm start            # Run compiled dist/index.js (production)
pnpm test             # Run Jest test suite
pnpm test:coverage    # Run tests with coverage report
pnpm test:watch       # Watch mode for TDD
pnpm prisma:migrate   # Apply database migrations
pnpm prisma:generate  # Regenerate Prisma client
pnpm prisma:studio    # Open Prisma Studio at http://localhost:5555
```

---

## Testing

Tests live in `src/__tests__/` and use Jest + Supertest.

```bash
pnpm test             # Run all tests once
pnpm test:coverage    # Generate HTML + lcov coverage report
pnpm test:watch       # Re-run affected tests on file save
```

The test environment spins up an in-memory or test-database instance (configured via `NODE_ENV=test` and a separate `DATABASE_URL` if desired). Each test file imports the Express `app` directly via Supertest — no server port binding required.
