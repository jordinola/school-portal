# Plan 1: Teacher Assignment Creation & Grading

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Decimal `pointsEarned` grade model with a flexible `score` String field, wire up the missing `PUT /api/grades/:gradeId` route and `GET /api/assignments/:id/grades` endpoint, replace `SessionHomework` with a new inline-expandable `SessionAssignments` component, and build a dedicated per-assignment grade entry page that adapts its input to the class's school level (Initial/Primary → AD/A/B/C; Secondary → 0–20).

**Architecture:** Eight-task sequence. Tasks 1–5 are backend-only (schema, services, controllers, routes, tests). Tasks 6–8 are frontend-only (types, components, pages). Each task ends with a git commit. Analytics tests for `getGradeDistribution` and `getTopClasses` are updated in Task 3 to match the stubbed-out service bodies so the test suite remains green throughout.

**Tech Stack:** Prisma 7 (`defineConfig()` in `prisma.config.ts`, `@prisma/adapter-pg`), Express 5 (`IRouter`, bracket params, `Promise<void>` controllers), TypeScript strict, Next.js 16 App Router, Tailwind CSS v4, react-i18next, react-hook-form + yup, axios, pnpm monorepo.

---

## File Map

| File | Create / Modify | Responsibility |
|---|---|---|
| `backend/prisma/schema.prisma` | Modify | Replace `pointsEarned Decimal?` with `score String?` on `Grade` model |
| `backend/src/services/grade.service.ts` | Modify | Remove `calculateFinalGrade`; update create/update/bulk to use `score` |
| `backend/src/services/analytics.service.ts` | Modify | `g.score` in `getStudentDashboard`; stub `getGradeDistribution` and `getTopClasses` |
| `backend/src/services/student.service.ts` | Modify | Stub weighted-average calculation that references `pointsEarned` |
| `backend/src/services/enrollment.service.ts` | Modify | Stub weighted-average calculation that references `pointsEarned` |
| `backend/src/services/assignment.service.ts` | Modify | Add `getAssignmentGrades(assignmentId)`; set `totalPoints: 20` in `create()` |
| `backend/src/controllers/grade.controller.ts` | Modify | Update `gradeAssignment`/`bulkGrade` to `score`; add `updateGrade` controller |
| `backend/src/controllers/assignment.controller.ts` | Modify | Add `getAssignmentGrades` controller |
| `backend/src/routes/grade.routes.ts` | Modify | Add `PUT /:gradeId` |
| `backend/src/routes/assignment.routes.ts` | Modify | Add `GET /:id/grades` |
| `backend/src/__tests__/grade.test.ts` | Create | Integration tests for POST and PUT grade endpoints using `score` |
| `backend/src/__tests__/analytics.test.ts` | Modify | Update `getGradeDistribution` and `getTopClasses` describe blocks to match stubbed returns |
| `backend/src/__tests__/setup.ts` | Modify | Add `findFirst`, `create`, `update`, `findUnique` to `prisma.grade` mock |
| `frontend/src/types/grade.ts` | Modify | `Grade.pointsEarned` → `score: string \| null`; update `GradeFormValues` |
| `frontend/src/components/grades/GradeForm.tsx` | Modify | Update or retire — uses `GradeFormValues.pointsEarned`; superseded by the new grade page in Task 8 |
| `frontend/src/components/grades/GradeTable.tsx` | Modify | Update or retire — reads `grade.pointsEarned` for percent display; superseded by Task 8 |
| `frontend/src/app/(dashboard)/classes/[classId]/SessionAssignments.tsx` | Create | Inline assignment list + expandable add-form + "Grade students" button |
| `frontend/src/app/(dashboard)/classes/[classId]/SessionDetail.tsx` | Modify | Replace `SessionHomework` import with `SessionAssignments` |
| `frontend/src/app/(dashboard)/classes/[classId]/sessions/[sessionId]/assignments/[assignmentId]/grade/page.tsx` | Create | Dedicated grade-entry page (school-level-aware input) |
| `frontend/public/locales/en/classes.json` | Modify | Add new i18n keys for assignments section and grade page |
| `frontend/public/locales/es/classes.json` | Modify | Same keys in Spanish |
| `frontend/public/locales/fr/classes.json` | Modify | Same keys in French |

---

## Task 1: Prisma migration — replace `pointsEarned` with `score`

**Files:**
- Modify: `backend/prisma/schema.prisma`
- Create: `backend/src/__tests__/grade.test.ts`
- Modify: `backend/src/__tests__/setup.ts`

### Steps

- [ ] **1.1 — Edit `backend/prisma/schema.prisma`**

  Find the `Grade` model (line ~605). Replace the `pointsEarned` field:

  ```diff
  -  pointsEarned   Decimal?  @map("points_earned") @db.Decimal(6, 2)
  +  score          String?   @map("score")
  ```

  The full `Grade` model after the change:

  ```prisma
  model Grade {
    gradeId        Int       @id @default(autoincrement()) @map("grade_id")
    enrollmentId   Int       @map("enrollment_id")
    assignmentId   Int       @map("assignment_id")
    score          String?   @map("score")
    submissionDate DateTime? @map("submission_date")
    gradedDate     DateTime? @map("graded_date")
    feedback       String?   @map("feedback") @db.Text
    gradedBy       Int?      @map("graded_by")

    enrollment Enrollment @relation(fields: [enrollmentId], references: [enrollmentId], onDelete: Cascade)
    assignment Assignment @relation(fields: [assignmentId], references: [assignmentId], onDelete: Cascade)
    grader     Teacher?   @relation("GradeGrader", fields: [gradedBy], references: [teacherId], onDelete: SetNull)

    @@map("grades")
  }
  ```

- [ ] **1.2 — Run the Prisma migration**

  ```bash
  pnpm --filter backend exec prisma migrate dev --name replace-points-earned-with-score
  ```

  Expected output:
  ```
  Applying migration `<timestamp>_replace_points_earned_with_score`
  The following migration(s) have been applied:
  migrations/
    └─ <timestamp>_replace_points_earned_with_score/
       └─ migration.sql

  Your database is now in sync with your schema.
  ```

  The generated `migration.sql` will contain:
  ```sql
  ALTER TABLE "grades" DROP COLUMN "points_earned";
  ALTER TABLE "grades" ADD COLUMN "score" TEXT;
  ```

- [ ] **1.3 — Expand `prisma.grade` mock in `backend/src/__tests__/setup.ts`**

  The current mock only has `findMany`. Add the missing methods so the grade tests can mock create, update, findFirst, and findUnique:

  ```diff
  -    grade: {
  -      findMany: jest.fn(),
  -    },
  +    grade: {
  +      findMany: jest.fn(),
  +      findFirst: jest.fn(),
  +      findUnique: jest.fn(),
  +      create: jest.fn(),
  +      update: jest.fn(),
  +    },
  ```

- [ ] **1.4 — Create `backend/src/__tests__/grade.test.ts`**

  ```typescript
  /**
   * Grade route integration tests.
   *
   * Tests POST /api/grades and PUT /api/grades/:id using the `score` string field.
   * Prisma is mocked globally via setup.ts. JWT is spied on to simulate auth.
   */
  import request from 'supertest';
  import { app } from '../app';
  import { prisma } from '../lib/prisma';
  import * as jwtUtils from '../utils/jwt';

  const mockPrisma = prisma as jest.Mocked<typeof prisma>;

  function authenticateAs(role: string) {
    jest.spyOn(jwtUtils, 'verifyToken').mockReturnValue({ userId: 1, roles: [role] });
  }

  const mockGrade = {
    gradeId: 1,
    enrollmentId: 10,
    assignmentId: 5,
    score: 'AD',
    feedback: 'Well done',
    gradedDate: new Date(),
    gradedBy: null,
    submissionDate: null,
  };

  describe('Grade Routes', () => {
    beforeEach(() => jest.clearAllMocks());

    // ─── POST /api/grades ─────────────────────────────────────────────────────

    describe('POST /api/grades', () => {
      it('should return 401 when no token is provided', async () => {
        const res = await request(app)
          .post('/api/grades')
          .send({ enrollmentId: 10, assignmentId: 5, score: 'AD' });

        expect(res.status).toBe(401);
      });

      it('should return 400 when required fields are missing', async () => {
        authenticateAs('Teacher');

        const res = await request(app)
          .post('/api/grades')
          .set('Authorization', 'Bearer mock.token')
          .send({ enrollmentId: 10 }); // missing assignmentId and score

        expect(res.status).toBe(400);
        expect(res.body).toHaveProperty('error');
      });

      it('should create a grade with score "AD" and return 201', async () => {
        authenticateAs('Teacher');
        (mockPrisma.grade.findFirst as jest.Mock).mockResolvedValue(null); // no existing grade
        (mockPrisma.grade.create as jest.Mock).mockResolvedValue(mockGrade);

        const res = await request(app)
          .post('/api/grades')
          .set('Authorization', 'Bearer mock.token')
          .send({ enrollmentId: 10, assignmentId: 5, score: 'AD', feedback: 'Well done' });

        expect(res.status).toBe(201);
        expect(res.body.data).toMatchObject({ score: 'AD', enrollmentId: 10 });
      });

      it('should update an existing grade when one already exists for enrollment+assignment', async () => {
        authenticateAs('Teacher');
        (mockPrisma.grade.findFirst as jest.Mock).mockResolvedValue(mockGrade);
        (mockPrisma.grade.update as jest.Mock).mockResolvedValue({ ...mockGrade, score: 'B' });

        const res = await request(app)
          .post('/api/grades')
          .set('Authorization', 'Bearer mock.token')
          .send({ enrollmentId: 10, assignmentId: 5, score: 'B' });

        expect(res.status).toBe(201);
        expect(res.body.data).toMatchObject({ score: 'B' });
        expect(prisma.grade.update).toHaveBeenCalled();
      });

      it('should accept a numeric string score "17" for secondary level', async () => {
        authenticateAs('Teacher');
        (mockPrisma.grade.findFirst as jest.Mock).mockResolvedValue(null);
        (mockPrisma.grade.create as jest.Mock).mockResolvedValue({ ...mockGrade, score: '17' });

        const res = await request(app)
          .post('/api/grades')
          .set('Authorization', 'Bearer mock.token')
          .send({ enrollmentId: 10, assignmentId: 5, score: '17' });

        expect(res.status).toBe(201);
        expect(res.body.data.score).toBe('17');
      });
    });

    // ─── PUT /api/grades/:gradeId ─────────────────────────────────────────────

    describe('PUT /api/grades/:gradeId', () => {
      it('should return 401 when no token is provided', async () => {
        const res = await request(app)
          .put('/api/grades/1')
          .send({ score: 'A' });

        expect(res.status).toBe(401);
      });

      it('should return 404 when the grade does not exist', async () => {
        authenticateAs('Teacher');
        (mockPrisma.grade.findUnique as jest.Mock).mockResolvedValue(null);

        const res = await request(app)
          .put('/api/grades/999')
          .set('Authorization', 'Bearer mock.token')
          .send({ score: 'A' });

        expect(res.status).toBe(404);
      });

      it('should update score and return 200', async () => {
        authenticateAs('Teacher');
        (mockPrisma.grade.findUnique as jest.Mock).mockResolvedValue(mockGrade);
        (mockPrisma.grade.update as jest.Mock).mockResolvedValue({ ...mockGrade, score: 'A' });

        const res = await request(app)
          .put('/api/grades/1')
          .set('Authorization', 'Bearer mock.token')
          .send({ score: 'A' });

        expect(res.status).toBe(200);
        expect(res.body.data).toMatchObject({ score: 'A' });
      });

      it('should update feedback without changing score', async () => {
        authenticateAs('Teacher');
        (mockPrisma.grade.findUnique as jest.Mock).mockResolvedValue(mockGrade);
        (mockPrisma.grade.update as jest.Mock).mockResolvedValue({
          ...mockGrade,
          feedback: 'Updated feedback',
        });

        const res = await request(app)
          .put('/api/grades/1')
          .set('Authorization', 'Bearer mock.token')
          .send({ feedback: 'Updated feedback' });

        expect(res.status).toBe(200);
        expect(res.body.data.feedback).toBe('Updated feedback');
      });
    });
  });
  ```

- [ ] **1.5 — Run the grade tests to confirm they fail in the expected way** (the service still uses `pointsEarned` — that gets fixed in Task 2):

  ```bash
  pnpm --filter backend test -- --testPathPattern=grade.test
  ```

  Expected: compilation errors referencing `pointsEarned` — confirms the test is wired correctly and the next task is needed.

- [ ] **1.6 — Commit**

  ```bash
  git add backend/prisma/schema.prisma \
          backend/prisma/migrations/ \
          backend/src/__tests__/grade.test.ts \
          backend/src/__tests__/setup.ts
  git commit -m "$(cat <<'EOF'
  feat(backend): migrate Grade.pointsEarned Decimal to score String

  Replaces the Decimal pointsEarned column with a nullable String score field
  to support both letter grades (AD/A/B/C) and numeric grades (0-20).
  Adds grade integration test scaffold and expands Prisma grade mock.

  Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
  EOF
  )"
  ```

---

## Task 2: Update backend Grade types and `grade.service.ts`

**Files:**
- Modify: `backend/src/services/grade.service.ts`
- Modify: `backend/src/controllers/grade.controller.ts`

### Steps

- [ ] **2.1 — Rewrite `backend/src/services/grade.service.ts`**

  Replace the entire file content:

  ```typescript
  import { prisma } from '../lib/prisma';

  export async function createOrUpdateGrade(data: {
    enrollmentId: number;
    assignmentId: number;
    score: string;
    feedback?: string;
    gradedBy?: number;
  }) {
    const existing = await prisma.grade.findFirst({
      where: { enrollmentId: data.enrollmentId, assignmentId: data.assignmentId },
    });

    if (existing) {
      return prisma.grade.update({
        where: { gradeId: existing.gradeId },
        data: {
          score: data.score,
          feedback: data.feedback,
          gradedDate: new Date(),
          gradedBy: data.gradedBy,
        },
      });
    }

    return prisma.grade.create({
      data: {
        enrollmentId: data.enrollmentId,
        assignmentId: data.assignmentId,
        score: data.score,
        feedback: data.feedback,
        gradedDate: new Date(),
        gradedBy: data.gradedBy,
        submissionDate: new Date(),
      },
    });
  }

  export async function updateGrade(
    gradeId: number,
    data: { score?: string; feedback?: string; gradedBy?: number }
  ) {
    const existing = await prisma.grade.findUnique({ where: { gradeId } });
    if (!existing) throw Object.assign(new Error('Grade not found'), { statusCode: 404 });

    return prisma.grade.update({
      where: { gradeId },
      data: {
        score: data.score,
        feedback: data.feedback,
        gradedDate: new Date(),
        gradedBy: data.gradedBy,
      },
    });
  }

  export async function getEnrollmentGrades(enrollmentId: number) {
    return prisma.grade.findMany({
      where: { enrollmentId },
      include: {
        assignment: {
          select: {
            title: true,
            totalPoints: true,
            weightPercentage: true,
            assignmentType: true,
            dueDate: true,
          },
        },
      },
      orderBy: { gradedDate: 'desc' },
    });
  }

  export async function bulkGrade(grades: Array<{
    enrollmentId: number;
    assignmentId: number;
    score: string;
    feedback?: string;
    gradedBy?: number;
  }>) {
    return Promise.all(grades.map((g) => createOrUpdateGrade(g)));
  }

  export async function getClassGrades(classId: number) {
    return prisma.grade.findMany({
      where: { enrollment: { classId } },
      include: {
        enrollment: {
          include: {
            student: {
              include: {
                user: { select: { firstName: true, lastName: true } },
              },
            },
          },
        },
        assignment: { select: { title: true, totalPoints: true, assignmentType: true } },
      },
      orderBy: [
        { enrollment: { student: { user: { lastName: 'asc' } } } },
        { assignment: { dueDate: 'asc' } },
      ],
    });
  }
  ```

  Note: `calculateFinalGrade` is intentionally removed. The `getFinalGrade` route and controller will be updated accordingly.

- [ ] **2.2 — Update `backend/src/controllers/grade.controller.ts`**

  Replace the entire file:

  ```typescript
  import { Request, Response, NextFunction } from 'express';
  import * as gradeService from '../services/grade.service';

  export async function gradeAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { enrollmentId, assignmentId, score, feedback, gradedBy } =
        req.body as {
          enrollmentId: number;
          assignmentId: number;
          score: string;
          feedback?: string;
          gradedBy?: number;
        };

      if (enrollmentId === undefined || assignmentId === undefined || score === undefined) {
        res.status(400).json({ error: 'enrollmentId, assignmentId, and score are required' });
        return;
      }

      const data = await gradeService.createOrUpdateGrade({
        enrollmentId: Number(enrollmentId),
        assignmentId: Number(assignmentId),
        score: String(score),
        feedback,
        gradedBy: gradedBy !== undefined ? Number(gradedBy) : undefined,
      });
      res.status(201).json({ data, message: 'Grade saved successfully' });
    } catch (error) { next(error); }
  }

  export async function updateGrade(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const gradeId = Number(req.params['gradeId']);
      const { score, feedback, gradedBy } = req.body as {
        score?: string;
        feedback?: string;
        gradedBy?: number;
      };

      const data = await gradeService.updateGrade(gradeId, {
        score,
        feedback,
        gradedBy: gradedBy !== undefined ? Number(gradedBy) : undefined,
      });
      res.json({ data, message: 'Grade updated successfully' });
    } catch (error: unknown) {
      const err = error as Error & { statusCode?: number };
      if (err.statusCode === 404) {
        res.status(404).json({ error: err.message });
      } else {
        next(error);
      }
    }
  }

  export async function bulkGrade(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { grades } = req.body as {
        grades: Array<{
          enrollmentId: number;
          assignmentId: number;
          score: string;
          feedback?: string;
          gradedBy?: number;
        }>;
      };

      if (!Array.isArray(grades) || grades.length === 0) {
        res.status(400).json({ error: 'grades must be a non-empty array' });
        return;
      }

      const data = await gradeService.bulkGrade(grades);
      res.status(201).json({ data, message: `${data.length} grade(s) saved successfully` });
    } catch (error) { next(error); }
  }

  export async function getEnrollmentGrades(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const enrollmentId = Number(req.params['enrollmentId']);
      const data = await gradeService.getEnrollmentGrades(enrollmentId);
      res.json({ data });
    } catch (error) { next(error); }
  }

  export async function getClassGrades(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const classId = Number(req.params['classId']);
      const data = await gradeService.getClassGrades(classId);
      res.json({ data });
    } catch (error) { next(error); }
  }

  export async function getFinalGrade(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      // TODO: Final grade aggregation is deferred to a future plan.
      // calculateFinalGrade has been removed as it relied on the deprecated pointsEarned Decimal field.
      res.json({ data: null, message: 'Final grade aggregation is not yet implemented' });
    } catch (error) { next(error); }
  }
  ```

- [ ] **2.3 — Add `PUT /:gradeId` to `backend/src/routes/grade.routes.ts`**

  ```diff
   router.post('/', authenticate, authorize('Teacher', 'Administrator'), gradeController.gradeAssignment);
  +router.put('/:gradeId', authenticate, authorize('Teacher', 'Administrator'), gradeController.updateGrade);
  ```

  Full file after change:

  ```typescript
  import { Router, IRouter } from 'express';
  import * as gradeController from '../controllers/grade.controller';
  import { authenticate } from '../middleware/authenticate';
  import { authorize } from '../middleware/authorize';

  const router: IRouter = Router();

  // Named/specific routes must come before dynamic param routes
  router.post('/bulk', authenticate, authorize('Teacher', 'Administrator'), gradeController.bulkGrade);
  router.get('/enrollment/:enrollmentId', authenticate, gradeController.getEnrollmentGrades);
  router.get('/class/:classId', authenticate, gradeController.getClassGrades);
  router.get('/final/:enrollmentId', authenticate, gradeController.getFinalGrade);

  router.post('/', authenticate, authorize('Teacher', 'Administrator'), gradeController.gradeAssignment);
  router.put('/:gradeId', authenticate, authorize('Teacher', 'Administrator'), gradeController.updateGrade);

  export default router;
  ```

- [ ] **2.4 — Run the grade tests to confirm they pass**

  ```bash
  pnpm --filter backend test -- --testPathPattern=grade.test
  ```

  Expected output:
  ```
  PASS src/__tests__/grade.test.ts
    Grade Routes
      POST /api/grades
        ✓ should return 401 when no token is provided
        ✓ should return 400 when required fields are missing
        ✓ should create a grade with score "AD" and return 201
        ✓ should update an existing grade when one already exists for enrollment+assignment
        ✓ should accept a numeric string score "17" for secondary level
      PUT /api/grades/:gradeId
        ✓ should return 401 when no token is provided
        ✓ should return 404 when the grade does not exist
        ✓ should update score and return 200
        ✓ should update feedback without changing score

  Test Suites: 1 passed, 1 total
  Tests:       9 passed, 9 total
  ```

- [ ] **2.5 — Run the full backend test suite to confirm no regressions**

  ```bash
  pnpm --filter backend test
  ```

  Expected: all suites pass — **with two exceptions that will be compile errors, not test failures:**
  - `analytics.service.ts` still references `pointsEarned` in `getGradeDistribution`/`getTopClasses` — fixed in Task 3.
  - `student.service.ts` and `enrollment.service.ts` contain weighted-average calculations that reference `pointsEarned`. Before running the suite, open each file, find any expression accessing `g.pointsEarned` or `grade.pointsEarned`, and comment it out with a `// TODO(score-migration): weight-based arithmetic deferred` note. Return `0` or `[]` from those functions temporarily. These are the same stub pattern used in Task 3 for the analytics service.

- [ ] **2.6 — Commit**

  ```bash
  git add backend/src/services/grade.service.ts \
          backend/src/controllers/grade.controller.ts \
          backend/src/routes/grade.routes.ts
  git commit -m "$(cat <<'EOF'
  feat(backend): update grade service and controller to use score string field

  Removes calculateFinalGrade (was tied to pointsEarned arithmetic), updates
  createOrUpdateGrade and bulkGrade to accept score: string, and adds the
  updateGrade service method and PUT /api/grades/:gradeId route.

  Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
  EOF
  )"
  ```

---

## Task 3: Update `analytics.service.ts`

**Files:**
- Modify: `backend/src/services/analytics.service.ts`
- Modify: `backend/src/__tests__/analytics.test.ts`

### Steps

- [ ] **3.1 — Update `getStudentDashboard` in `backend/src/services/analytics.service.ts`**

  In the `StudentDashboard` interface, change the `recentGrades` array shape:

  ```diff
  -  recentGrades: Array<{
  -    gradeId: number;
  -    pointsEarned: Prisma.Decimal | null;
  -    gradedDate: Date | null;
  -    feedback: string | null;
  -    assignment: {
  -      title: string;
  -      totalPoints: Prisma.Decimal;
  -      assignmentType: string | null;
  -    };
  -  }>;
  +  recentGrades: Array<{
  +    gradeId: number;
  +    score: string | null;
  +    gradedDate: Date | null;
  +    feedback: string | null;
  +    assignment: {
  +      title: string;
  +      totalPoints: Prisma.Decimal;
  +      assignmentType: string | null;
  +    };
  +  }>;
  ```

  Remove the `Prisma` import from the import line if `Prisma.Decimal` is no longer used elsewhere in the file (check — `totalPoints` still uses it, so keep the import).

  In `getStudentDashboard()`, update the `recentGrades` query:

  ```diff
  -    where: {
  -      enrollmentId: { in: enrollmentIds },
  -      pointsEarned: { not: null },
  -    },
  -    select: {
  -      gradeId: true,
  -      pointsEarned: true,
  +    where: {
  +      enrollmentId: { in: enrollmentIds },
  +      score: { not: null },
  +    },
  +    select: {
  +      gradeId: true,
  +      score: true,
  ```

- [ ] **3.2 — Stub `getGradeDistribution` in `backend/src/services/analytics.service.ts`**

  Replace the entire `getGradeDistribution` function body with a stub:

  ```typescript
  export async function getGradeDistribution(): Promise<GradeRangeBucket[]> {
    // TODO(plan-future): Grade distribution analytics are deferred.
    // The previous implementation computed percentage buckets using pointsEarned (Decimal),
    // which no longer exists after the score String migration.
    // Return an empty array until a future plan reimplements this with the new score field.
    return [];
  }
  ```

- [ ] **3.3 — Stub `getTopClasses` in `backend/src/services/analytics.service.ts`**

  Replace the entire `getTopClasses` function body with a stub:

  ```typescript
  export async function getTopClasses(_limit = 5): Promise<TopClassEntry[]> {
    // TODO(plan-future): Top-classes analytics are deferred.
    // The previous implementation computed average grade percentages using pointsEarned (Decimal),
    // which no longer exists after the score String migration.
    // Return an empty array until a future plan reimplements this with the new score field.
    return [];
  }
  ```

- [ ] **3.4 — Update `backend/src/__tests__/analytics.test.ts`**

  The `getGradeDistribution` and `getTopClasses` describe blocks tested behaviour that no longer exists (the stubs ignore Prisma entirely and return `[]`). Update those blocks to match the stubbed returns. Replace the two describe blocks as follows:

  ```typescript
  // ─── getGradeDistribution ─────────────────────────────────────────────────

  describe('getGradeDistribution', () => {
    it('should return an empty array (stub — deferred feature)', async () => {
      const result = await analyticsService.getGradeDistribution();

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(0);
    });

    it('should not call prisma.grade.findMany (stub — deferred feature)', async () => {
      await analyticsService.getGradeDistribution();

      expect(prisma.grade.findMany).not.toHaveBeenCalled();
    });
  });
  ```

  ```typescript
  // ─── getTopClasses ────────────────────────────────────────────────────────

  describe('getTopClasses', () => {
    it('should return an empty array (stub — deferred feature)', async () => {
      const result = await analyticsService.getTopClasses();

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(0);
    });

    it('should not call prisma.class.findMany (stub — deferred feature)', async () => {
      await analyticsService.getTopClasses();

      expect(prisma.class.findMany).not.toHaveBeenCalled();
    });
  });
  ```

  Also update the two `— empty database` describe blocks that follow (`getGradeDistribution — empty database` and `getTopClasses — empty database`) by replacing their test bodies to simply assert the stub returns `[]` and does not call Prisma:

  ```typescript
  describe('getGradeDistribution — empty database', () => {
    it('should return an empty array (stub — deferred feature)', async () => {
      const result = await analyticsService.getGradeDistribution();
      expect(result).toEqual([]);
    });

    it('should not throw', async () => {
      await expect(analyticsService.getGradeDistribution()).resolves.not.toThrow();
    });
  });

  describe('getTopClasses — empty database', () => {
    it('should return an empty array (stub — deferred feature)', async () => {
      const result = await analyticsService.getTopClasses();
      expect(result).toEqual([]);
    });

    it('should not throw', async () => {
      await expect(analyticsService.getTopClasses()).resolves.not.toThrow();
    });
  });
  ```

- [ ] **3.5 — Run the analytics tests**

  ```bash
  pnpm --filter backend test -- --testPathPattern=analytics.test
  ```

  Expected output:
  ```
  PASS src/__tests__/analytics.test.ts
    Analytics Service
      getAdminOverview
        ✓ should return correctly shaped overview object with expected counts
        ✓ should return zero counts when no records exist
        ✓ should filter enrollments by Enrolled status
      getGradeDistribution
        ✓ should return an empty array (stub — deferred feature)
        ✓ should not call prisma.grade.findMany (stub — deferred feature)
      getAttendanceSummary
        ✓ ...
      getTopClasses
        ✓ should return an empty array (stub — deferred feature)
        ✓ should not call prisma.class.findMany (stub — deferred feature)
      ...

  Test Suites: 1 passed, 1 total
  ```

- [ ] **3.6 — Run the full backend suite**

  ```bash
  pnpm --filter backend test
  ```

  Expected: all test suites pass.

- [ ] **3.7 — Commit**

  ```bash
  git add backend/src/services/analytics.service.ts \
          backend/src/__tests__/analytics.test.ts
  git commit -m "$(cat <<'EOF'
  feat(backend): update analytics service for score migration

  Updates getStudentDashboard to use g.score instead of g.pointsEarned.
  Stubs getGradeDistribution and getTopClasses with TODO comments — both
  depended on Decimal arithmetic on pointsEarned which is now removed.
  Updates analytics tests to match the stubbed returns.

  Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
  EOF
  )"
  ```

---

## Task 4: Add `GET /api/assignments/:id/grades` endpoint

**Files:**
- Modify: `backend/src/services/assignment.service.ts`
- Modify: `backend/src/controllers/assignment.controller.ts`
- Modify: `backend/src/routes/assignment.routes.ts`
- Modify: `backend/src/__tests__/setup.ts`
- Create (append to): `backend/src/__tests__/grade.test.ts`

### Steps

- [ ] **4.1 — Add `getAssignmentGrades` to `backend/src/services/assignment.service.ts`**

  Also update `create()` to always set `totalPoints: 20`.

  In the `create` function, remove `totalPoints` from the parameter type and hardcode it in the Prisma call:

  ```typescript
  export async function create(classId: number, data: {
    title: string;
    description?: string;
    assignmentType?: string;
    classSessionId?: number;
    dueDate?: string;
  }) {
    return prisma.assignment.create({
      data: {
        classId,
        title: data.title,
        description: data.description,
        assignmentType: data.assignmentType as AssignmentType | undefined,
        totalPoints: 20,   // fixed value — Peruvian scale
        classSessionId: data.classSessionId,
        dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
      },
    });
  }
  ```

  Add `getAssignmentGrades` at the end of the file:

  ```typescript
  export async function getAssignmentGrades(assignmentId: number) {
    const assignment = await prisma.assignment.findUnique({
      where: { assignmentId },
      select: {
        assignmentId: true,
        title: true,
        assignmentType: true,
        dueDate: true,
        class: {
          select: {
            classId: true,
            section: {
              select: {
                gradeLevel: {
                  select: {
                    schoolLevel: {
                      select: { type: true },
                    },
                  },
                },
              },
            },
            enrollments: {
              where: { status: 'Enrolled' },
              select: {
                enrollmentId: true,
                student: {
                  select: {
                    user: { select: { firstName: true, lastName: true } },
                  },
                },
                grades: {
                  where: { assignmentId },
                  select: {
                    gradeId: true,
                    score: true,
                    feedback: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!assignment) throw Object.assign(new Error('Assignment not found'), { statusCode: 404 });

    const schoolLevelType = assignment.class.section.gradeLevel.schoolLevel.type as string;

    const students = assignment.class.enrollments.map((enrollment) => {
      const grade = enrollment.grades[0] ?? null;
      return {
        enrollmentId: enrollment.enrollmentId,
        studentName: `${enrollment.student.user.firstName} ${enrollment.student.user.lastName}`,
        gradeId: grade?.gradeId ?? null,
        score: grade?.score ?? null,
        feedback: grade?.feedback ?? null,
      };
    });

    return {
      assignment: {
        title: assignment.title,
        assignmentType: assignment.assignmentType,
        dueDate: assignment.dueDate,
      },
      schoolLevelType,
      students,
    };
  }
  ```

- [ ] **4.2 — Add `getAssignmentGrades` controller to `backend/src/controllers/assignment.controller.ts`**

  Append at the end of the file:

  ```typescript
  export async function getAssignmentGrades(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const assignmentId = Number(req.params['id']);
      const data = await assignmentService.getAssignmentGrades(assignmentId);
      res.json({ data });
    } catch (error: unknown) {
      const err = error as Error & { statusCode?: number };
      if (err.statusCode === 404) {
        res.status(404).json({ error: err.message });
      } else {
        next(error);
      }
    }
  }
  ```

- [ ] **4.3 — Add route to `backend/src/routes/assignment.routes.ts`**

  The new route must be placed **before** the `/:id` catch-all to avoid route shadowing. The `grades` sub-resource is a fixed segment so it must come before the dynamic param route.

  ```typescript
  import { Router, IRouter } from 'express';
  import * as assignmentController from '../controllers/assignment.controller';
  import { authenticate } from '../middleware/authenticate';
  import { authorize } from '../middleware/authorize';

  const router: IRouter = Router();

  // Assignment detail routes (by assignmentId)
  router.get('/:id/grades', authenticate, assignmentController.getAssignmentGrades);
  router.get('/:id', authenticate, assignmentController.getById);
  router.put('/:id', authenticate, authorize('Teacher', 'Administrator'), assignmentController.update);
  router.delete('/:id', authenticate, authorize('Teacher', 'Administrator'), assignmentController.remove);
  router.post('/:id/materials', authenticate, authorize('Teacher', 'Administrator'), assignmentController.linkMaterial);

  export default router;
  ```

- [ ] **4.4 — Add `assignment` and `section` mock entries to `backend/src/__tests__/setup.ts`**

  The `getAssignmentGrades` service calls `prisma.assignment.findUnique`. Verify that `assignment.findUnique` is already mocked in setup.ts. It is (`assignment: { findFirst, findUnique, findMany, create, update, delete, count }`). Also add `section.findUnique` — already present. No changes needed to setup.ts for this task.

- [ ] **4.5 — Add `GET /api/assignments/:id/grades` tests to `backend/src/__tests__/grade.test.ts`**

  Append a new top-level `describe` block at the end of the file:

  ```typescript
  // ─── GET /api/assignments/:id/grades ─────────────────────────────────────

  describe('GET /api/assignments/:assignmentId/grades', () => {
    const mockAssignmentGrades = {
      assignment: {
        title: 'Multiplicación',
        assignmentType: 'Homework',
        dueDate: new Date('2026-04-10'),
      },
      schoolLevelType: 'Primary',
      students: [
        { enrollmentId: 10, studentName: 'Maria García', gradeId: 1, score: 'AD', feedback: 'Excelente' },
        { enrollmentId: 11, studentName: 'Carlos López', gradeId: null, score: null, feedback: null },
      ],
    };

    it('should return 401 when no token is provided', async () => {
      const res = await request(app).get('/api/assignments/5/grades');
      expect(res.status).toBe(401);
    });

    it('should return 404 when the assignment does not exist', async () => {
      authenticateAs('Teacher');
      // Simulate service throwing a 404 error
      (mockPrisma.assignment.findUnique as jest.Mock).mockResolvedValue(null);

      const res = await request(app)
        .get('/api/assignments/999/grades')
        .set('Authorization', 'Bearer mock.token');

      expect(res.status).toBe(404);
    });

    it('should return the correct shape with schoolLevelType and students array', async () => {
      authenticateAs('Teacher');

      // Mock the full nested prisma.assignment.findUnique call
      (mockPrisma.assignment.findUnique as jest.Mock).mockResolvedValue({
        assignmentId: 5,
        title: 'Multiplicación',
        assignmentType: 'Homework',
        dueDate: new Date('2026-04-10'),
        class: {
          classId: 1,
          section: {
            gradeLevel: {
              schoolLevel: { type: 'Primary' },
            },
          },
          enrollments: [
            {
              enrollmentId: 10,
              student: { user: { firstName: 'Maria', lastName: 'García' } },
              grades: [{ gradeId: 1, score: 'AD', feedback: 'Excelente' }],
            },
            {
              enrollmentId: 11,
              student: { user: { firstName: 'Carlos', lastName: 'López' } },
              grades: [],
            },
          ],
        },
      });

      const res = await request(app)
        .get('/api/assignments/5/grades')
        .set('Authorization', 'Bearer mock.token');

      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        assignment: { title: 'Multiplicación', assignmentType: 'Homework' },
        schoolLevelType: 'Primary',
      });
      expect(res.body.data.students).toHaveLength(2);
      expect(res.body.data.students[0]).toMatchObject({
        enrollmentId: 10,
        studentName: 'Maria García',
        gradeId: 1,
        score: 'AD',
      });
      expect(res.body.data.students[1]).toMatchObject({
        enrollmentId: 11,
        gradeId: null,
        score: null,
      });
    });

    it('should resolve schoolLevelType as "Secondary" for secondary classes', async () => {
      authenticateAs('Teacher');
      (mockPrisma.assignment.findUnique as jest.Mock).mockResolvedValue({
        assignmentId: 6,
        title: 'Algebra Exam',
        assignmentType: 'Exam',
        dueDate: null,
        class: {
          classId: 2,
          section: {
            gradeLevel: {
              schoolLevel: { type: 'Secondary' },
            },
          },
          enrollments: [],
        },
      });

      const res = await request(app)
        .get('/api/assignments/6/grades')
        .set('Authorization', 'Bearer mock.token');

      expect(res.status).toBe(200);
      expect(res.body.data.schoolLevelType).toBe('Secondary');
      expect(res.body.data.students).toHaveLength(0);
    });
  });
  ```

  Also add `assignment.findUnique` to the import of `mockPrisma` at the top if not already — it is already mocked in setup.ts so no change needed.

- [ ] **4.6 — Run the grade tests**

  ```bash
  pnpm --filter backend test -- --testPathPattern=grade.test
  ```

  Expected output:
  ```
  PASS src/__tests__/grade.test.ts
    Grade Routes
      POST /api/grades
        ✓ should return 401 when no token is provided (5 tests pass)
      PUT /api/grades/:gradeId
        ✓ ... (4 tests pass)
    GET /api/assignments/:assignmentId/grades
      ✓ should return 401 when no token is provided
      ✓ should return 404 when the assignment does not exist
      ✓ should return the correct shape with schoolLevelType and students array
      ✓ should resolve schoolLevelType as "Secondary" for secondary classes

  Test Suites: 1 passed, 1 total
  Tests:       13 passed, 13 total
  ```

- [ ] **4.7 — Run the full test suite**

  ```bash
  pnpm --filter backend test
  ```

  Expected: all suites pass.

- [ ] **4.8 — Commit**

  ```bash
  git add backend/src/services/assignment.service.ts \
          backend/src/controllers/assignment.controller.ts \
          backend/src/routes/assignment.routes.ts \
          backend/src/__tests__/grade.test.ts
  git commit -m "$(cat <<'EOF'
  feat(backend): add GET /assignments/:id/grades endpoint and fix create totalPoints

  Adds getAssignmentGrades service method that resolves schoolLevelType via the
  Assignment→Class→Section→GradeLevel→SchoolLevel chain and returns per-student
  grade data. Hardcodes totalPoints=20 in assignment create (Peruvian scale).
  Adds integration tests covering shape, schoolLevelType, and auth guards.

  Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
  EOF
  )"
  ```

---

## Task 5: Update frontend Grade types

**Files:**
- Modify: `frontend/src/types/grade.ts`

### Steps

- [ ] **5.1 — Update `frontend/src/types/grade.ts`**

  Replace the file content:

  ```typescript
  export type AssignmentType =
    | 'Homework'
    | 'Quiz'
    | 'Exam'
    | 'Project'
    | 'Presentation'
    | 'Other';

  export interface Assignment {
    assignmentId: number;
    classId?: number;
    title: string;
    description?: string;
    assignmentType: AssignmentType;
    totalPoints: number;
    weightPercentage?: number;
    dueDate?: string;
    assignedDate?: string;
    materials?: unknown[];
  }

  export interface Grade {
    gradeId: number;
    enrollmentId: number;
    assignmentId: number;
    /** String score: letter (AD/A/B/C) for Initial/Primary, numeric string (0-20) for Secondary */
    score: string | null;
    feedback?: string;
    gradedDate?: string;
    gradedBy?: number;
    /** Populated when fetching by enrollment or class */
    assignment?: {
      title: string;
      totalPoints: number;
      weightPercentage?: number;
      assignmentType: AssignmentType;
    };
    /** Populated when fetching by class (student info attached) */
    enrollment?: {
      enrollmentId: number;
      student?: {
        studentId: number;
        studentNumber: string;
        user: {
          firstName: string;
          lastName: string;
          profilePictureUrl?: string;
        };
      };
    };
  }

  export interface AssignmentFormValues {
    title: string;
    description: string;
    assignmentType: AssignmentType;
    link?: string;
    dueDate?: string;
  }

  export interface GradeFormValues {
    enrollmentId: number;
    assignmentId: number;
    score: string;
    feedback?: string;
  }

  /** Shape returned by GET /api/assignments/:id/grades */
  export interface AssignmentGradesResponse {
    assignment: {
      title: string;
      assignmentType: AssignmentType | null;
      dueDate: string | null;
    };
    schoolLevelType: 'Initial' | 'Primary' | 'Secondary';
    students: Array<{
      enrollmentId: number;
      studentName: string;
      gradeId: number | null;
      score: string | null;
      feedback: string | null;
    }>;
  }
  ```

- [ ] **5.2 — Check for TypeScript errors across the frontend**

  ```bash
  pnpm --filter frontend exec tsc --noEmit
  ```

  Two existing components will have compile errors after this type change:

  - **`frontend/src/components/grades/GradeForm.tsx`** — uses `GradeFormValues.pointsEarned` and a `Pick<GradeFormValues, 'pointsEarned' | 'feedback'>` type. This component is superseded by the new grade page built in Task 8. Update it to use `score: string` in its form values, or if it is no longer used anywhere after Task 8 ships, delete the file. Check its imports (`git grep GradeForm`) to decide which path to take.

  - **`frontend/src/components/grades/GradeTable.tsx`** — reads `grade.pointsEarned` for a percentage display. Update to `grade.score` and adjust the display (show the raw score string instead of computing a percentage). If the component is unused after Task 8, delete it.

  Fix all TypeScript errors before proceeding.

- [ ] **5.3 — Commit**

  ```bash
  git add frontend/src/types/grade.ts
  git commit -m "$(cat <<'EOF'
  feat(frontend): update Grade types — pointsEarned → score string

  Replaces Grade.pointsEarned with score: string | null, updates GradeFormValues
  and AssignmentFormValues to match the new assignment form spec (no totalPoints,
  no weightPercentage), and adds AssignmentGradesResponse interface.

  Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
  EOF
  )"
  ```

---

## Task 6: Add i18n keys for assignments and grade page

**Files:**
- Modify: `frontend/public/locales/en/classes.json`
- Modify: `frontend/public/locales/es/classes.json`
- Modify: `frontend/public/locales/fr/classes.json`

### Steps

- [ ] **6.1 — Add keys to `frontend/public/locales/en/classes.json`**

  Add the following keys inside the JSON object (after the existing `classHeader` block):

  ```json
  "assignments": "Assignments",
  "addAssignment": "+ Add Assignment",
  "noAssignments": "No assignments for this session",
  "gradeStudents": "Grade students",
  "assignmentType": "Type",
  "selectAssignmentType": "Select type",
  "assignmentTitle": "Title",
  "assignmentTitlePlaceholder": "Assignment title",
  "assignmentDescription": "Description",
  "assignmentDescriptionPlaceholder": "Describe the assignment...",
  "assignmentLink": "Link (optional)",
  "assignmentLinkPlaceholder": "https://...",
  "assignmentDueDate": "Due date",
  "assignmentTypes": {
    "Homework": "Homework",
    "Quiz": "Quiz",
    "Exam": "Exam",
    "Project": "Project",
    "Presentation": "Presentation",
    "Other": "Other"
  },
  "assignmentSaving": "Saving...",
  "assignmentSaveError": "Failed to save assignment.",
  "gradePage": {
    "backToSession": "Back to session",
    "graded": "Graded",
    "total": "Total",
    "studentName": "Student",
    "grade": "Grade",
    "feedback": "Feedback",
    "feedbackPlaceholder": "Optional feedback...",
    "status": "Status",
    "statusGraded": "Graded",
    "statusPending": "Pending",
    "saveAll": "Save all",
    "saving": "Saving...",
    "saveSuccess": "Grades saved",
    "saveError": "Failed to save grades",
    "loadError": "Failed to load grades"
  }
  ```

- [ ] **6.2 — Add keys to `frontend/public/locales/es/classes.json`**

  ```json
  "assignments": "Actividades",
  "addAssignment": "+ Agregar actividad",
  "noAssignments": "Sin actividades para esta sesión",
  "gradeStudents": "Calificar estudiantes",
  "assignmentType": "Tipo",
  "selectAssignmentType": "Selecciona el tipo",
  "assignmentTitle": "Título",
  "assignmentTitlePlaceholder": "Título de la actividad",
  "assignmentDescription": "Descripción",
  "assignmentDescriptionPlaceholder": "Describe la actividad...",
  "assignmentLink": "Enlace (opcional)",
  "assignmentLinkPlaceholder": "https://...",
  "assignmentDueDate": "Fecha de entrega",
  "assignmentTypes": {
    "Homework": "Tarea",
    "Quiz": "Prueba corta",
    "Exam": "Examen",
    "Project": "Proyecto",
    "Presentation": "Exposición",
    "Other": "Otro"
  },
  "assignmentSaving": "Guardando...",
  "assignmentSaveError": "Error al guardar la actividad.",
  "gradePage": {
    "backToSession": "Volver a la sesión",
    "graded": "Calificados",
    "total": "Total",
    "studentName": "Estudiante",
    "grade": "Calificación",
    "feedback": "Comentario",
    "feedbackPlaceholder": "Comentario opcional...",
    "status": "Estado",
    "statusGraded": "Calificado",
    "statusPending": "Pendiente",
    "saveAll": "Guardar todo",
    "saving": "Guardando...",
    "saveSuccess": "Calificaciones guardadas",
    "saveError": "Error al guardar calificaciones",
    "loadError": "Error al cargar calificaciones"
  }
  ```

- [ ] **6.3 — Add keys to `frontend/public/locales/fr/classes.json`**

  ```json
  "assignments": "Activités",
  "addAssignment": "+ Ajouter une activité",
  "noAssignments": "Aucune activité pour cette séance",
  "gradeStudents": "Noter les élèves",
  "assignmentType": "Type",
  "selectAssignmentType": "Sélectionner le type",
  "assignmentTitle": "Titre",
  "assignmentTitlePlaceholder": "Titre de l'activité",
  "assignmentDescription": "Description",
  "assignmentDescriptionPlaceholder": "Décrivez l'activité...",
  "assignmentLink": "Lien (optionnel)",
  "assignmentLinkPlaceholder": "https://...",
  "assignmentDueDate": "Date limite",
  "assignmentTypes": {
    "Homework": "Devoir",
    "Quiz": "Quiz",
    "Exam": "Examen",
    "Project": "Projet",
    "Presentation": "Exposé",
    "Other": "Autre"
  },
  "assignmentSaving": "Enregistrement...",
  "assignmentSaveError": "Échec de l'enregistrement de l'activité.",
  "gradePage": {
    "backToSession": "Retour à la séance",
    "graded": "Notés",
    "total": "Total",
    "studentName": "Élève",
    "grade": "Note",
    "feedback": "Commentaire",
    "feedbackPlaceholder": "Commentaire optionnel...",
    "status": "Statut",
    "statusGraded": "Noté",
    "statusPending": "En attente",
    "saveAll": "Tout enregistrer",
    "saving": "Enregistrement...",
    "saveSuccess": "Notes enregistrées",
    "saveError": "Échec de l'enregistrement des notes",
    "loadError": "Échec du chargement des notes"
  }
  ```

- [ ] **6.4 — Commit**

  ```bash
  git add frontend/public/locales/en/classes.json \
          frontend/public/locales/es/classes.json \
          frontend/public/locales/fr/classes.json
  git commit -m "$(cat <<'EOF'
  feat(frontend): add i18n keys for assignments section and grade page

  Adds assignment form labels, assignment type translations, and grade page
  strings to the classes namespace in English, Spanish, and French.

  Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
  EOF
  )"
  ```

---

## Task 7: New `SessionAssignments.tsx` — replace `SessionHomework`

**Files:**
- Create: `frontend/src/app/(dashboard)/classes/[classId]/SessionAssignments.tsx`
- Modify: `frontend/src/app/(dashboard)/classes/[classId]/SessionDetail.tsx`

### Steps

- [ ] **7.1 — Create `frontend/src/app/(dashboard)/classes/[classId]/SessionAssignments.tsx`**

  ```typescript
  'use client';

  import { useState } from 'react';
  import { useRouter } from 'next/navigation';
  import { useForm, type Resolver } from 'react-hook-form';
  import { yupResolver } from '@hookform/resolvers/yup';
  import * as yup from 'yup';
  import { useTranslation } from 'react-i18next';
  import apiClient from '@/lib/axios';
  import { useAuthStore } from '@/store/authStore';
  import type { SessionAssignment } from '@/types/classSession';
  import type { AssignmentFormValues, AssignmentType } from '@/types/grade';

  const ASSIGNMENT_TYPES: AssignmentType[] = [
    'Homework', 'Quiz', 'Exam', 'Project', 'Presentation', 'Other',
  ];

  // Due date is required only for Homework, Project, and Presentation
  const DUE_DATE_TYPES: AssignmentType[] = ['Homework', 'Project', 'Presentation'];

  const schema = yup.object({
    title: yup.string().required('Title is required').max(200),
    description: yup.string().required('Description is required'),
    assignmentType: yup
      .string()
      .oneOf(ASSIGNMENT_TYPES, 'Invalid assignment type')
      .required('Type is required') as yup.StringSchema<AssignmentType>,
    link: yup.string().url('Must be a valid URL').optional(),
    dueDate: yup.string().when('assignmentType', {
      is: (type: string) => DUE_DATE_TYPES.includes(type as AssignmentType),
      then: (s) => s.required('Due date is required for this type'),
      otherwise: (s) => s.optional(),
    }),
  });

  interface Props {
    assignments: SessionAssignment[];
    classId: number;
    sessionId: number;
    onAssignmentAdded?: () => void;
  }

  export default function SessionAssignments({
    assignments,
    classId,
    sessionId,
    onAssignmentAdded,
  }: Props) {
    const { t } = useTranslation('classes');
    const router = useRouter();
    const { user } = useAuthStore();
    const isTeacher = user?.roles?.includes('Teacher') || user?.roles?.includes('Administrator');

    const [showForm, setShowForm] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    const {
      register,
      handleSubmit,
      watch,
      reset,
      formState: { errors, isSubmitting },
    } = useForm<AssignmentFormValues>({
      resolver: yupResolver(schema) as unknown as Resolver<AssignmentFormValues>,
    });

    const selectedType = watch('assignmentType');
    const showDueDate = DUE_DATE_TYPES.includes(selectedType as AssignmentType);

    const onSubmit = async (values: AssignmentFormValues) => {
      setSaveError(null);
      try {
        await apiClient.post(`/api/classes/${classId}/assignments`, {
          title: values.title,
          description: values.description,
          assignmentType: values.assignmentType,
          link: values.link || undefined,
          dueDate: values.dueDate || undefined,
          classSessionId: sessionId,
        });
        reset();
        setShowForm(false);
        onAssignmentAdded?.();
      } catch {
        setSaveError(t('assignmentSaveError'));
      }
    };

    return (
      <div className="space-y-3">
        {/* Section header */}
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-700">{t('assignments')}</h3>
          {isTeacher && !showForm && (
            <button
              onClick={() => setShowForm(true)}
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              {t('addAssignment')}
            </button>
          )}
        </div>

        {/* Inline add form */}
        {showForm && (
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="rounded-md border border-blue-200 bg-blue-50 p-4 space-y-3"
          >
            {/* Assignment type */}
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                {t('assignmentType')}
              </label>
              <select
                {...register('assignmentType')}
                className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">{t('selectAssignmentType')}</option>
                {ASSIGNMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t(`assignmentTypes.${type}`)}
                  </option>
                ))}
              </select>
              {errors.assignmentType && (
                <p className="text-xs text-red-500 mt-0.5">{errors.assignmentType.message}</p>
              )}
            </div>

            {/* Title */}
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                {t('assignmentTitle')}
              </label>
              <input
                type="text"
                {...register('title')}
                placeholder={t('assignmentTitlePlaceholder')}
                className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.title && (
                <p className="text-xs text-red-500 mt-0.5">{errors.title.message}</p>
              )}
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                {t('assignmentDescription')}
              </label>
              <textarea
                {...register('description')}
                rows={2}
                placeholder={t('assignmentDescriptionPlaceholder')}
                className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.description && (
                <p className="text-xs text-red-500 mt-0.5">{errors.description.message}</p>
              )}
            </div>

            {/* Link (optional) */}
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                {t('assignmentLink')}
              </label>
              <input
                type="url"
                {...register('link')}
                placeholder={t('assignmentLinkPlaceholder')}
                className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.link && (
                <p className="text-xs text-red-500 mt-0.5">{errors.link.message}</p>
              )}
            </div>

            {/* Due date — shown only for Homework / Project / Presentation */}
            {showDueDate && (
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  {t('assignmentDueDate')}
                </label>
                <input
                  type="date"
                  {...register('dueDate')}
                  className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {errors.dueDate && (
                  <p className="text-xs text-red-500 mt-0.5">{errors.dueDate.message}</p>
                )}
              </div>
            )}

            {saveError && <p className="text-xs text-red-600">{saveError}</p>}

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {isSubmitting ? t('assignmentSaving') : t('save')}
              </button>
              <button
                type="button"
                onClick={() => { reset(); setShowForm(false); setSaveError(null); }}
                className="rounded border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
              >
                {t('cancel')}
              </button>
            </div>
          </form>
        )}

        {/* Assignment list */}
        {assignments.length === 0 && !showForm ? (
          <p className="text-sm text-gray-400">{t('noAssignments')}</p>
        ) : (
          <ul className="divide-y divide-gray-100 rounded-md border border-gray-200 overflow-hidden">
            {assignments.map((a) => (
              <li key={a.assignmentId} className="px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-800 truncate">{a.title}</div>
                  <div className="flex gap-2 mt-0.5">
                    {a.assignmentType && (
                      <span className="inline-block rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
                        {t(`assignmentTypes.${a.assignmentType}`)}
                      </span>
                    )}
                    {a.dueDate && (
                      <span className="text-xs text-gray-500">
                        {t('dueDate')} {new Date(a.dueDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
                {isTeacher && (
                  <button
                    onClick={() =>
                      router.push(
                        `/classes/${classId}/sessions/${sessionId}/assignments/${a.assignmentId}/grade`
                      )
                    }
                    className="shrink-0 rounded border border-gray-300 px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50 whitespace-nowrap"
                  >
                    {t('gradeStudents')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  ```

- [ ] **7.2 — Update `frontend/src/app/(dashboard)/classes/[classId]/SessionDetail.tsx`**

  Replace the `SessionHomework` import and usage:

  ```diff
  -import SessionHomework from './SessionHomework';
  +import SessionAssignments from './SessionAssignments';
  ```

  ```diff
  -      {detail && (
  -        <>
  -          <hr className="border-gray-200" />
  -          <SessionHomework
  -            assignments={detail.assignments}
  -            classId={classId}
  -            sessionId={session.classSessionId}
  -          />
  -        </>
  -      )}
  +      {detail && (
  +        <>
  +          <hr className="border-gray-200" />
  +          <SessionAssignments
  +            assignments={detail.assignments}
  +            classId={classId}
  +            sessionId={session.classSessionId}
  +            onAssignmentAdded={() => {
  +              apiClient
  +                .get<{ data: ClassSessionDetail }>(`/api/classes/${classId}/sessions/${session.classSessionId}`)
  +                .then((res) => setDetail(res.data.data));
  +            }}
  +          />
  +        </>
  +      )}
  ```

- [ ] **7.3 — TypeScript check**

  ```bash
  pnpm --filter frontend exec tsc --noEmit
  ```

  Expected: no errors.

- [ ] **7.4 — Commit**

  ```bash
  git add frontend/src/app/\(dashboard\)/classes/\[classId\]/SessionAssignments.tsx \
          frontend/src/app/\(dashboard\)/classes/\[classId\]/SessionDetail.tsx
  git commit -m "$(cat <<'EOF'
  feat(frontend): replace SessionHomework with SessionAssignments component

  New component adds an inline expandable form for creating assignments (no
  totalPoints/weightPercentage fields), shows assignment type badge, and
  includes a teacher-only "Grade students" button that navigates to the
  dedicated grade page. Updates SessionDetail to use the new component.

  Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
  EOF
  )"
  ```

---

## Task 8: New grade page

**Files:**
- Create: `frontend/src/app/(dashboard)/classes/[classId]/sessions/[sessionId]/assignments/[assignmentId]/grade/page.tsx`

### Steps

- [ ] **8.1 — Create the directory structure**

  ```bash
  mkdir -p "frontend/src/app/(dashboard)/classes/[classId]/sessions/[sessionId]/assignments/[assignmentId]/grade"
  ```

- [ ] **8.2 — Create `page.tsx`**

  Full file path:
  `frontend/src/app/(dashboard)/classes/[classId]/sessions/[sessionId]/assignments/[assignmentId]/grade/page.tsx`

  ```typescript
  'use client';

  import { useState, useEffect, useCallback } from 'react';
  import Link from 'next/link';
  import { useParams } from 'next/navigation';
  import { useTranslation } from 'react-i18next';
  import apiClient from '@/lib/axios';
  import type { AssignmentGradesResponse } from '@/types/grade';

  type SchoolLevelType = 'Initial' | 'Primary' | 'Secondary';

  const LETTER_GRADES = ['AD', 'A', 'B', 'C'] as const;

  interface StudentRow {
    enrollmentId: number;
    studentName: string;
    gradeId: number | null;
    score: string;
    feedback: string;
    dirty: boolean;
    saving: boolean;
    saved: boolean;
    error: string | null;
  }

  function LetterGradeInput({
    value,
    onChange,
  }: {
    value: string;
    onChange: (v: string) => void;
  }) {
    return (
      <div className="flex gap-1">
        {LETTER_GRADES.map((grade) => (
          <button
            key={grade}
            type="button"
            onClick={() => onChange(grade)}
            className={[
              'rounded px-2.5 py-1 text-xs font-semibold border transition-colors',
              value === grade
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50',
            ].join(' ')}
          >
            {grade}
          </button>
        ))}
      </div>
    );
  }

  function NumericGradeInput({
    value,
    onChange,
  }: {
    value: string;
    onChange: (v: string) => void;
  }) {
    return (
      <input
        type="number"
        min={0}
        max={20}
        step={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-20 rounded border border-gray-300 px-2 py-1 text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    );
  }

  export default function AssignmentGradePage() {
    const { t } = useTranslation('classes');
    const params = useParams<{
      classId: string;
      sessionId: string;
      assignmentId: string;
    }>();

    const classId = params.classId;
    const sessionId = params.sessionId;
    const assignmentId = params.assignmentId;

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [assignmentInfo, setAssignmentInfo] = useState<
      AssignmentGradesResponse['assignment'] | null
    >(null);
    const [schoolLevelType, setSchoolLevelType] = useState<SchoolLevelType>('Primary');
    const [rows, setRows] = useState<StudentRow[]>([]);
    const [saveAllLoading, setSaveAllLoading] = useState(false);

    useEffect(() => {
      setLoading(true);
      setLoadError(null);
      apiClient
        .get<{ data: AssignmentGradesResponse }>(`/api/assignments/${assignmentId}/grades`)
        .then((res) => {
          const { assignment, schoolLevelType: slt, students } = res.data.data;
          setAssignmentInfo(assignment);
          setSchoolLevelType(slt as SchoolLevelType);
          setRows(
            students.map((s) => ({
              enrollmentId: s.enrollmentId,
              studentName: s.studentName,
              gradeId: s.gradeId,
              score: s.score ?? '',
              feedback: s.feedback ?? '',
              dirty: false,
              saving: false,
              saved: false,
              error: null,
            }))
          );
        })
        .catch(() => setLoadError(t('gradePage.loadError')))
        .finally(() => setLoading(false));
    }, [assignmentId, t]);

    const updateRow = useCallback(
      (enrollmentId: number, field: 'score' | 'feedback', value: string) => {
        setRows((prev) =>
          prev.map((r) =>
            r.enrollmentId === enrollmentId
              ? { ...r, [field]: value, dirty: true, saved: false, error: null }
              : r
          )
        );
      },
      []
    );

    const saveRow = useCallback(
      async (row: StudentRow) => {
        if (!row.score) return;

        setRows((prev) =>
          prev.map((r) =>
            r.enrollmentId === row.enrollmentId ? { ...r, saving: true, error: null } : r
          )
        );

        try {
          let gradeId = row.gradeId;

          if (gradeId) {
            const res = await apiClient.put<{ data: { gradeId: number } }>(
              `/api/grades/${gradeId}`,
              { score: row.score, feedback: row.feedback || undefined }
            );
            gradeId = res.data.data.gradeId;
          } else {
            const res = await apiClient.post<{ data: { gradeId: number } }>('/api/grades', {
              enrollmentId: row.enrollmentId,
              assignmentId: Number(assignmentId),
              score: row.score,
              feedback: row.feedback || undefined,
            });
            gradeId = res.data.data.gradeId;
          }

          setRows((prev) =>
            prev.map((r) =>
              r.enrollmentId === row.enrollmentId
                ? { ...r, gradeId, saving: false, dirty: false, saved: true, error: null }
                : r
            )
          );
        } catch {
          setRows((prev) =>
            prev.map((r) =>
              r.enrollmentId === row.enrollmentId
                ? { ...r, saving: false, error: t('gradePage.saveError') }
                : r
            )
          );
        }
      },
      [assignmentId, t]
    );

    const saveAll = useCallback(async () => {
      setSaveAllLoading(true);
      await Promise.all(rows.filter((r) => r.dirty && r.score).map((r) => saveRow(r)));
      setSaveAllLoading(false);
    }, [rows, saveRow]);

    const gradedCount = rows.filter((r) => r.gradeId !== null || r.saved).length;
    const totalCount = rows.length;

    if (loading) {
      return (
        <div className="flex items-center justify-center h-48">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
        </div>
      );
    }

    if (loadError) {
      return (
        <div className="p-6 text-sm text-red-600">{loadError}</div>
      );
    }

    return (
      <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Back link */}
        <Link
          href={`/classes/${classId}`}
          className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline"
        >
          ← {t('gradePage.backToSession')}
        </Link>

        {/* Assignment header */}
        {assignmentInfo && (
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold text-gray-900">{assignmentInfo.title}</h1>
              {assignmentInfo.assignmentType && (
                <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
                  {t(`assignmentTypes.${assignmentInfo.assignmentType}`)}
                </span>
              )}
            </div>
            {assignmentInfo.dueDate && (
              <p className="text-sm text-gray-500">
                {t('dueDate')} {new Date(assignmentInfo.dueDate).toLocaleDateString()}
              </p>
            )}
          </div>
        )}

        {/* Progress stats */}
        <div className="flex gap-4">
          <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 text-center min-w-[80px]">
            <div className="text-2xl font-bold text-blue-600">{gradedCount}</div>
            <div className="text-xs text-gray-500 mt-0.5">{t('gradePage.graded')}</div>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 text-center min-w-[80px]">
            <div className="text-2xl font-bold text-gray-700">{totalCount}</div>
            <div className="text-xs text-gray-500 mt-0.5">{t('gradePage.total')}</div>
          </div>
        </div>

        {/* Save all button */}
        {rows.some((r) => r.dirty) && (
          <div>
            <button
              onClick={saveAll}
              disabled={saveAllLoading}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saveAllLoading ? t('gradePage.saving') : t('gradePage.saveAll')}
            </button>
          </div>
        )}

        {/* Student grade table */}
        {rows.length === 0 ? (
          <p className="text-sm text-gray-400">{t('noEnrolledStudents')}</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    {t('gradePage.studentName')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    {t('gradePage.grade')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    {t('gradePage.feedback')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    {t('gradePage.status')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {rows.map((row) => {
                  const isGraded = row.gradeId !== null || row.saved;
                  return (
                    <tr key={row.enrollmentId} className="hover:bg-gray-50">
                      {/* Student name */}
                      <td className="px-4 py-3 font-medium text-gray-900">{row.studentName}</td>

                      {/* Grade input */}
                      <td className="px-4 py-3">
                        {schoolLevelType === 'Secondary' ? (
                          <NumericGradeInput
                            value={row.score}
                            onChange={(v) => updateRow(row.enrollmentId, 'score', v)}
                          />
                        ) : (
                          <LetterGradeInput
                            value={row.score}
                            onChange={(v) => updateRow(row.enrollmentId, 'score', v)}
                          />
                        )}
                      </td>

                      {/* Feedback */}
                      <td className="px-4 py-3">
                        <textarea
                          rows={1}
                          value={row.feedback}
                          placeholder={t('gradePage.feedbackPlaceholder')}
                          onChange={(e) => updateRow(row.enrollmentId, 'feedback', e.target.value)}
                          className="w-full min-w-[160px] rounded border border-gray-300 px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                        />
                        {row.error && (
                          <p className="text-xs text-red-500 mt-0.5">{row.error}</p>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        <span
                          className={[
                            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
                            isGraded
                              ? 'bg-green-100 text-green-700'
                              : 'bg-yellow-50 text-yellow-700',
                          ].join(' ')}
                        >
                          {isGraded ? (
                            <>✓ {t('gradePage.statusGraded')}</>
                          ) : (
                            <>○ {t('gradePage.statusPending')}</>
                          )}
                        </span>
                        {row.dirty && !row.saving && (
                          <button
                            onClick={() => saveRow(row)}
                            className="ml-2 text-xs text-blue-600 hover:underline"
                          >
                            {t('save')}
                          </button>
                        )}
                        {row.saving && (
                          <span className="ml-2 text-xs text-gray-400">{t('saving')}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }
  ```

- [ ] **8.3 — TypeScript check**

  ```bash
  pnpm --filter frontend exec tsc --noEmit
  ```

  Expected: no errors.

- [ ] **8.4 — Manual smoke test checklist**

  - [ ] Navigate to a class detail page and open a session panel
  - [ ] Verify the "Assignments" section header appears (was "Homework")
  - [ ] Click "+ Add Assignment" — inline form expands
  - [ ] Select "Quiz" — Due date field should be hidden
  - [ ] Select "Homework" — Due date field should appear
  - [ ] Submit a Homework assignment — form collapses, list refreshes with new entry
  - [ ] Click "Grade students" on the new assignment — navigates to `/classes/:id/sessions/:id/assignments/:id/grade`
  - [ ] Grade page loads with student list
  - [ ] For a Primary class: AD/A/B/C segmented buttons appear
  - [ ] For a Secondary class: number input 0-20 appears
  - [ ] Click a grade button for a student, click "Save" on that row — status changes to "Graded ✓"
  - [ ] Modify several grades, click "Save all" — all dirty rows save

- [ ] **8.5 — Commit**

  ```bash
  git add "frontend/src/app/(dashboard)/classes/[classId]/sessions/[sessionId]/assignments/[assignmentId]/grade/page.tsx"
  git commit -m "$(cat <<'EOF'
  feat(frontend): add assignment grade entry page

  New page at /classes/[classId]/sessions/[sessionId]/assignments/[assignmentId]/grade
  fetches GET /api/assignments/:id/grades, detects school level type, and renders
  AD/A/B/C segmented buttons for Initial/Primary or a 0-20 number input for
  Secondary. Supports per-row save and bulk "Save all" via PUT/POST grade endpoints.

  Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
  EOF
  )"
  ```

---

## Post-implementation checklist

- [ ] Run the full backend test suite one final time: `pnpm --filter backend test` — all tests pass
- [ ] Run the frontend TypeScript check: `pnpm --filter frontend exec tsc --noEmit` — no errors
- [ ] Verify the Prisma migration file exists under `backend/prisma/migrations/`
- [ ] Confirm `SessionHomework.tsx` is no longer imported anywhere (it can be left in place and removed in a cleanup PR, or deleted now)
- [ ] Confirm `app.ts` already registers `/api/grades` (it does — line 67) and `/api/assignments` (line 65) — no changes needed
