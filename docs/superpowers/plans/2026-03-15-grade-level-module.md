# Grade Level Module Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a full Grade Level management module where admins can create/edit/delete grade levels, manage sections per academic year, and assign/reassign students to sections.

**Architecture:** Two-level routing (`/grade-levels` list, `/grade-levels/[id]` detail). Academic year is selected via URL param (`?year=<academicYearId>`) on both pages. Section assignment creates/updates `StudentGradeLevelHistory` records. The `/sections` page and sidebar entry are replaced by `/grade-levels`.

**Tech Stack:** Express 5 + Prisma 7 + TypeScript (backend); Next.js 16 App Router + react-hook-form + yup + Tailwind CSS v4 (frontend).

---

## Important notes before starting

- Backend uses `req.params['id']` (bracket notation, not dot notation)
- All controllers return `Promise<void>` and call `next(err)` in catch blocks
- Router type is `IRouter` from express, declared as `const router: IRouter = Router()`
- Yup + react-hook-form requires the cast: `yupResolver(schema) as unknown as Resolver<FormType>`
- Tests mock Prisma via `jest.mock('../lib/prisma', ...)` in `setup.ts` — no real DB needed
- `StudentGradeLevelHistory` has `@@unique([studentId, academicYearId])` — one section assignment per student per year
- Grade level is inferred from `section.gradeLevelId` (not stored directly on history)
- Eligible students = active students without any history record for the target `academicYearId` (full grade-level matching deferred to enrollment module)

---

## File Map

### Backend — modified files
| File | Change |
|---|---|
| `backend/src/services/gradeLevel.service.ts` | Add `create`, `update`, `remove`, `findEligibleStudents`; update `findAll` to accept `academicYearId` for section count |
| `backend/src/controllers/gradeLevel.controller.ts` | Add `create`, `update`, `remove`, `getEligibleStudents`; update `getAll` |
| `backend/src/routes/gradeLevel.routes.ts` | Add POST, PUT, DELETE, GET `/:id/eligible-students` |
| `backend/src/services/section.service.ts` | Add `findStudents`, `assignStudent`, `reassignStudent`, `unassignStudent`; guard `remove` against assigned students |
| `backend/src/controllers/section.controller.ts` | Add `getStudents`, `assignStudent`, `reassignStudent`, `unassignStudent` |
| `backend/src/routes/section.routes.ts` | Add `/api/sections/:id/students` routes |
| `backend/src/__tests__/gradeLevel.test.ts` | Add tests for `create`, `update`, `remove`, `findEligibleStudents`, updated `findAll` |
| `backend/src/__tests__/section.test.ts` | Add tests for `findStudents`, `assignStudent`, `reassignStudent`, `unassignStudent`, guarded `remove` |

### Frontend — new files
| File | Purpose |
|---|---|
| `frontend/src/types/gradeLevel.ts` | TypeScript interfaces for GradeLevel, GradeLevelDetail, Section, SectionDetail, SectionStudent |
| `frontend/src/app/(dashboard)/grade-levels/page.tsx` | List page: academic year selector + grade level cards |
| `frontend/src/app/(dashboard)/grade-levels/GradeLevelCard.tsx` | Card: name, school level badge, section count, edit/delete actions |
| `frontend/src/app/(dashboard)/grade-levels/GradeLevelForm.tsx` | Create/Edit modal with Yup validation |
| `frontend/src/app/(dashboard)/grade-levels/DeleteGradeLevelModal.tsx` | Confirmation modal with 409 error handling |
| `frontend/src/app/(dashboard)/grade-levels/[id]/page.tsx` | Detail page: grade level header + year selector + sections |
| `frontend/src/app/(dashboard)/grade-levels/[id]/SectionList.tsx` | Expandable section rows with student counts |
| `frontend/src/app/(dashboard)/grade-levels/[id]/SectionForm.tsx` | Create/Edit section modal |
| `frontend/src/app/(dashboard)/grade-levels/[id]/StudentAssignmentModal.tsx` | Debounced search + assign eligible students |
| `frontend/src/app/(dashboard)/grade-levels/[id]/AssignedStudentRow.tsx` | Student row with reassign action |

### Frontend — modified files
| File | Change |
|---|---|
| `frontend/src/components/layout/Sidebar.tsx` | Replace `/sections` nav item with `/grade-levels` |
| `frontend/public/locales/en/nav.json` | Replace `sections` key with `gradeLevels` |
| `frontend/public/locales/es/nav.json` | Same |
| `frontend/public/locales/fr/nav.json` | Same |
| `frontend/src/app/(dashboard)/sections/page.tsx` | Delete — replaced by `/grade-levels` |

---

## Chunk 1: Backend — Grade Level CRUD

### Task 1: Extend gradeLevel.service.ts

**Files:**
- Modify: `backend/src/services/gradeLevel.service.ts`

- [ ] **Step 1: Write failing tests first**

Add the following `describe` blocks to `backend/src/__tests__/gradeLevel.test.ts` **inside the existing outer `describe('GradeLevel Service', ...)` block, before its closing `}`**:

```typescript
describe('findAll with academicYearId', () => {
  it('should include filtered section count when academicYearId provided', async () => {
    (prisma.gradeLevel.findMany as jest.Mock).mockResolvedValue([]);
    await gradeLevelService.findAll({ academicYearId: 5 });
    expect(prisma.gradeLevel.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          _count: { select: { sections: { where: { academicYearId: 5 } } } },
        }),
      })
    );
  });
});

describe('create', () => {
  it('should create a grade level with required fields', async () => {
    const mock = { gradeLevelId: 1, schoolLevelId: 1, levelNumber: 1, levelName: '1st Grade' };
    (prisma.gradeLevel.create as jest.Mock).mockResolvedValue(mock);

    const result = await gradeLevelService.create({ schoolLevelId: 1, levelNumber: 1, levelName: '1st Grade' });

    expect(result).toEqual(mock);
    expect(prisma.gradeLevel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { schoolLevelId: 1, levelNumber: 1, levelName: '1st Grade' },
      })
    );
  });
});

describe('update', () => {
  it('should update levelName', async () => {
    const mock = { gradeLevelId: 1, schoolLevelId: 1, levelNumber: 1, levelName: 'First Grade' };
    (prisma.gradeLevel.update as jest.Mock).mockResolvedValue(mock);

    const result = await gradeLevelService.update(1, { levelName: 'First Grade' });

    expect(result.levelName).toBe('First Grade');
    expect(prisma.gradeLevel.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { gradeLevelId: 1 } })
    );
  });
});

describe('remove', () => {
  it('should delete grade level when no sections exist', async () => {
    (prisma.section.count as jest.Mock).mockResolvedValue(0);
    (prisma.gradeLevel.delete as jest.Mock).mockResolvedValue({ gradeLevelId: 1 });

    await gradeLevelService.remove(1);

    expect(prisma.gradeLevel.delete).toHaveBeenCalledWith({ where: { gradeLevelId: 1 } });
  });

  it('should throw 409 when sections exist', async () => {
    (prisma.section.count as jest.Mock).mockResolvedValue(2);

    await expect(gradeLevelService.remove(1)).rejects.toMatchObject({ statusCode: 409 });
  });
});

describe('findEligibleStudents', () => {
  it('should return active students without a history record for the given academicYearId', async () => {
    const mockStudents = [{ studentId: 1, studentNumber: 'STU-001', status: 'Active', user: { firstName: 'Ana', lastName: 'Lopez' } }];
    (prisma.student.findMany as jest.Mock).mockResolvedValue(mockStudents);

    const result = await gradeLevelService.findEligibleStudents(1, 3);

    expect(result).toEqual(mockStudents);
    expect(prisma.student.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'Active',
          gradeLevelHistories: { none: { academicYearId: 3 } },
        }),
      })
    );
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd backend && pnpm test -- --testPathPattern=gradeLevel --no-coverage 2>&1 | tail -20
```

Expected: FAIL — `gradeLevelService.create is not a function` (and similar)

- [ ] **Step 3: Implement the service changes**

Replace the full content of `backend/src/services/gradeLevel.service.ts`:

```typescript
import { prisma } from '../lib/prisma';

export interface GradeLevelFilters {
  schoolLevelId?: number;
  academicYearId?: number;
}

export interface CreateGradeLevelInput {
  schoolLevelId: number;
  levelNumber: number;
  levelName: string;
}

export interface UpdateGradeLevelInput {
  levelNumber?: number;
  levelName?: string;
}

export async function findAll(filters: GradeLevelFilters = {}) {
  const where: { schoolLevelId?: number } = {};
  if (filters.schoolLevelId) where.schoolLevelId = filters.schoolLevelId;

  if (filters.academicYearId) {
    return prisma.gradeLevel.findMany({
      where,
      include: {
        schoolLevel: true,
        _count: { select: { sections: { where: { academicYearId: filters.academicYearId } } } },
      },
      orderBy: [{ schoolLevelId: 'asc' }, { levelNumber: 'asc' }],
    });
  }

  return prisma.gradeLevel.findMany({
    where,
    include: { schoolLevel: true, _count: { select: { sections: true } } },
    orderBy: [{ schoolLevelId: 'asc' }, { levelNumber: 'asc' }],
  });
}

export async function findById(id: number) {
  return prisma.gradeLevel.findUnique({
    where: { gradeLevelId: id },
    include: { schoolLevel: true, sections: { orderBy: { sectionName: 'asc' } } },
  });
}

export async function create(data: CreateGradeLevelInput) {
  return prisma.gradeLevel.create({
    data: {
      schoolLevelId: data.schoolLevelId,
      levelNumber: data.levelNumber,
      levelName: data.levelName,
    },
    include: { schoolLevel: true },
  });
}

export async function update(id: number, data: UpdateGradeLevelInput) {
  return prisma.gradeLevel.update({
    where: { gradeLevelId: id },
    data: {
      levelNumber: data.levelNumber,
      levelName: data.levelName,
    },
    include: { schoolLevel: true },
  });
}

export async function remove(id: number) {
  const sectionCount = await prisma.section.count({ where: { gradeLevelId: id } });
  if (sectionCount > 0) {
    const err = new Error('Grade level has sections and cannot be deleted');
    (err as Error & { statusCode: number }).statusCode = 409;
    throw err;
  }
  return prisma.gradeLevel.delete({ where: { gradeLevelId: id } });
}

export async function findEligibleStudents(gradeLevelId: number, academicYearId: number) {
  // gradeLevelId reserved for when enrollment module enforces grade-level matching
  void gradeLevelId;
  return prisma.student.findMany({
    where: {
      status: 'Active',
      gradeLevelHistories: { none: { academicYearId } },
    },
    include: {
      user: { select: { firstName: true, lastName: true } },
    },
    orderBy: [{ user: { lastName: 'asc' } }, { user: { firstName: 'asc' } }],
  });
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd backend && pnpm test -- --testPathPattern=gradeLevel --no-coverage 2>&1 | tail -20
```

Expected: PASS — all gradeLevel tests green

- [ ] **Step 5: Commit**

```bash
cd backend && git add src/services/gradeLevel.service.ts src/__tests__/gradeLevel.test.ts
git commit -m "feat(grade-levels): add create/update/remove/findEligibleStudents to service"
```

---

### Task 2: Extend gradeLevel.controller.ts and routes

**Files:**
- Modify: `backend/src/controllers/gradeLevel.controller.ts`
- Modify: `backend/src/routes/gradeLevel.routes.ts`

- [ ] **Step 1: Update the controller**

Replace full content of `backend/src/controllers/gradeLevel.controller.ts`:

```typescript
import { Request, Response, NextFunction } from 'express';
import * as gradeLevelService from '../services/gradeLevel.service';

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const schoolLevelId = req.query['schoolLevelId'] ? parseInt(req.query['schoolLevelId'] as string, 10) : undefined;
    const academicYearId = req.query['academicYearId'] ? parseInt(req.query['academicYearId'] as string, 10) : undefined;
    const data = await gradeLevelService.findAll({ schoolLevelId, academicYearId });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid grade level id' }); return; }
    const data = await gradeLevelService.findById(id);
    if (!data) { res.status(404).json({ message: 'Grade level not found' }); return; }
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { schoolLevelId, levelNumber, levelName } = req.body as gradeLevelService.CreateGradeLevelInput;
    if (!schoolLevelId || !levelNumber || !levelName?.trim()) {
      res.status(400).json({ error: 'schoolLevelId, levelNumber, and levelName are required' });
      return;
    }
    const data = await gradeLevelService.create({ schoolLevelId, levelNumber, levelName: levelName.trim() });
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid grade level id' }); return; }
    const data = await gradeLevelService.update(id, req.body as gradeLevelService.UpdateGradeLevelInput);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid grade level id' }); return; }
    await gradeLevelService.remove(id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function getEligibleStudents(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid grade level id' }); return; }
    const academicYearId = req.query['academicYearId'] ? parseInt(req.query['academicYearId'] as string, 10) : undefined;
    if (!academicYearId) { res.status(400).json({ error: 'academicYearId is required' }); return; }
    const data = await gradeLevelService.findEligibleStudents(id, academicYearId);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 2: Update the routes**

Replace full content of `backend/src/routes/gradeLevel.routes.ts`:

```typescript
import { Router, IRouter } from 'express';
import * as gradeLevelController from '../controllers/gradeLevel.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/', authenticate, gradeLevelController.getAll);
router.get('/:id', authenticate, gradeLevelController.getById);
router.get('/:id/eligible-students', authenticate, authorize('Administrator'), gradeLevelController.getEligibleStudents);
router.post('/', authenticate, authorize('Administrator'), gradeLevelController.create);
router.put('/:id', authenticate, authorize('Administrator'), gradeLevelController.update);
router.delete('/:id', authenticate, authorize('Administrator'), gradeLevelController.remove);

export default router;
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd backend && pnpm typecheck 2>&1 | tail -20
```

Expected: no errors

- [ ] **Step 4: Commit**

```bash
cd backend && git add src/controllers/gradeLevel.controller.ts src/routes/gradeLevel.routes.ts
git commit -m "feat(grade-levels): add create/update/remove/eligible-students endpoints"
```

---

## Chunk 2: Backend — Section Student Assignment

### Task 3: Extend section.service.ts

**Files:**
- Modify: `backend/src/services/section.service.ts`

- [ ] **Step 1: Write failing tests**

Add to `backend/src/__tests__/section.test.ts`:

```typescript
describe('remove (guarded)', () => {
  it('should throw 409 when students are assigned to the section', async () => {
    (prisma.studentGradeLevelHistory.count as jest.Mock).mockResolvedValue(3);

    await expect(sectionService.remove(1)).rejects.toMatchObject({ statusCode: 409 });
  });

  it('should delete section when no students are assigned', async () => {
    (prisma.studentGradeLevelHistory.count as jest.Mock).mockResolvedValue(0);
    (prisma.section.delete as jest.Mock).mockResolvedValue({ sectionId: 1 });

    await sectionService.remove(1);

    expect(prisma.section.delete).toHaveBeenCalledWith({ where: { sectionId: 1 } });
  });
});

describe('findStudents', () => {
  it('should return history records with student info for the section', async () => {
    const mock = [{ historyId: 1, studentId: 1, sectionId: 2, student: { studentNumber: 'STU-001', user: { firstName: 'Ana', lastName: 'Lopez' } } }];
    (prisma.studentGradeLevelHistory.findMany as jest.Mock).mockResolvedValue(mock);

    const result = await sectionService.findStudents(2);

    expect(result).toEqual(mock);
    expect(prisma.studentGradeLevelHistory.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { sectionId: 2 } })
    );
  });
});

describe('assignStudent', () => {
  it('should create a history record for the student in the section', async () => {
    const mockSection = { sectionId: 2, academicYearId: 1 };
    (prisma.section.findUnique as jest.Mock).mockResolvedValue(mockSection);
    (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(null);
    const mockHistory = { historyId: 1, studentId: 5, sectionId: 2, academicYearId: 1, status: 'InProgress' };
    (prisma.studentGradeLevelHistory.create as jest.Mock).mockResolvedValue(mockHistory);

    const result = await sectionService.assignStudent(2, 5);

    expect(result).toEqual(mockHistory);
    expect(prisma.studentGradeLevelHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ studentId: 5, sectionId: 2, status: 'InProgress' }),
      })
    );
  });

  it('should throw 409 if student already has a history record for that academic year', async () => {
    const mockSection = { sectionId: 2, academicYearId: 1 };
    (prisma.section.findUnique as jest.Mock).mockResolvedValue(mockSection);
    (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue({ historyId: 99 });

    await expect(sectionService.assignStudent(2, 5)).rejects.toMatchObject({ statusCode: 409 });
  });

  it('should throw 404 if section not found', async () => {
    (prisma.section.findUnique as jest.Mock).mockResolvedValue(null);

    await expect(sectionService.assignStudent(99, 5)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('reassignStudent', () => {
  it('should update sectionId on existing history record', async () => {
    const existing = { historyId: 1, studentId: 5, sectionId: 2, academicYearId: 1 };
    (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(existing);
    const updated = { ...existing, sectionId: 3 };
    (prisma.studentGradeLevelHistory.update as jest.Mock).mockResolvedValue(updated);

    const result = await sectionService.reassignStudent(2, 5, 3);

    expect(result.sectionId).toBe(3);
    expect(prisma.studentGradeLevelHistory.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { historyId: 1 },
        data: { sectionId: 3 },
      })
    );
  });

  it('should throw 404 if no history record found for student in section', async () => {
    (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(sectionService.reassignStudent(2, 5, 3)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('unassignStudent', () => {
  it('should delete the history record for the student in the section', async () => {
    const existing = { historyId: 7 };
    (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(existing);
    (prisma.studentGradeLevelHistory.delete as jest.Mock).mockResolvedValue(existing);

    await sectionService.unassignStudent(2, 5);

    expect(prisma.studentGradeLevelHistory.delete).toHaveBeenCalledWith({ where: { historyId: 7 } });
  });

  it('should throw 404 if no assignment exists', async () => {
    (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(sectionService.unassignStudent(2, 5)).rejects.toMatchObject({ statusCode: 404 });
  });
});
```

Also note: the existing `describe('remove')` block in `section.test.ts` (lines 59–65) must be **replaced** — it calls `sectionService.remove` without mocking `prisma.studentGradeLevelHistory.count`, which will conflict with the new guarded `remove`. Replace that entire `describe('remove')` block with the new `describe('remove (guarded)')` block above.

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd backend && pnpm test -- --testPathPattern=section --no-coverage 2>&1 | tail -20
```

Expected: FAIL — `sectionService.findStudents is not a function` (and similar)

- [ ] **Step 3: Implement service additions**

Replace full content of `backend/src/services/section.service.ts`:

```typescript
import { prisma } from '../lib/prisma';

export interface CreateSectionInput {
  gradeLevelId: number;
  academicYearId: number;
  sectionName: string;
  tutorId?: number;
}

export interface UpdateSectionInput {
  sectionName?: string;
  tutorId?: number | null;
}

export interface SectionFilters {
  gradeLevelId?: number;
  academicYearId?: number;
}

const sectionInclude = {
  gradeLevel: { include: { schoolLevel: true } },
  academicYear: true,
  tutor: { include: { user: { select: { firstName: true, lastName: true } } } },
  _count: { select: { classes: true, studentHistories: true } },
} as const;

const studentHistoryInclude = {
  student: {
    select: {
      studentId: true,
      studentNumber: true,
      status: true,
      user: { select: { firstName: true, lastName: true } },
    },
  },
} as const;

function makeError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode: number };
  err.statusCode = statusCode;
  return err;
}

export async function findAll(filters: SectionFilters = {}) {
  const where: { gradeLevelId?: number; academicYearId?: number } = {};
  if (filters.gradeLevelId) where.gradeLevelId = filters.gradeLevelId;
  if (filters.academicYearId) where.academicYearId = filters.academicYearId;

  return prisma.section.findMany({
    where,
    include: sectionInclude,
    orderBy: [{ gradeLevel: { levelNumber: 'asc' } }, { sectionName: 'asc' }],
  });
}

export async function findById(id: number) {
  return prisma.section.findUnique({
    where: { sectionId: id },
    include: sectionInclude,
  });
}

export async function create(data: CreateSectionInput) {
  return prisma.section.create({
    data: {
      gradeLevelId: data.gradeLevelId,
      academicYearId: data.academicYearId,
      sectionName: data.sectionName,
      tutorId: data.tutorId ?? null,
    },
    include: sectionInclude,
  });
}

export async function update(id: number, data: UpdateSectionInput) {
  return prisma.section.update({
    where: { sectionId: id },
    data: {
      sectionName: data.sectionName,
      tutorId: data.tutorId,
    },
    include: sectionInclude,
  });
}

export async function remove(id: number) {
  const assignedCount = await prisma.studentGradeLevelHistory.count({ where: { sectionId: id } });
  if (assignedCount > 0) {
    throw makeError('Section has students assigned and cannot be deleted', 409);
  }
  return prisma.section.delete({ where: { sectionId: id } });
}

export async function findStudents(sectionId: number) {
  return prisma.studentGradeLevelHistory.findMany({
    where: { sectionId },
    include: studentHistoryInclude,
    orderBy: [{ student: { user: { lastName: 'asc' } } }, { student: { user: { firstName: 'asc' } } }],
  });
}

export async function assignStudent(sectionId: number, studentId: number) {
  const section = await prisma.section.findUnique({ where: { sectionId } });
  if (!section) throw makeError('Section not found', 404);

  const existing = await prisma.studentGradeLevelHistory.findFirst({
    where: { studentId, academicYearId: section.academicYearId },
  });
  if (existing) throw makeError('Student already assigned to a section for this academic year', 409);

  return prisma.studentGradeLevelHistory.create({
    data: {
      studentId,
      sectionId,
      academicYearId: section.academicYearId,
      status: 'InProgress',
    },
    include: studentHistoryInclude,
  });
}

export async function reassignStudent(fromSectionId: number, studentId: number, toSectionId: number) {
  const existing = await prisma.studentGradeLevelHistory.findFirst({
    where: { studentId, sectionId: fromSectionId },
  });
  if (!existing) throw makeError('Student assignment not found', 404);

  return prisma.studentGradeLevelHistory.update({
    where: { historyId: existing.historyId },
    data: { sectionId: toSectionId },
    include: studentHistoryInclude,
  });
}

export async function unassignStudent(sectionId: number, studentId: number) {
  const existing = await prisma.studentGradeLevelHistory.findFirst({
    where: { studentId, sectionId },
  });
  if (!existing) throw makeError('Student assignment not found', 404);

  return prisma.studentGradeLevelHistory.delete({ where: { historyId: existing.historyId } });
}
```

- [ ] **Step 4: Add `count` to `studentGradeLevelHistory` mock in setup.ts**

In `backend/src/__tests__/setup.ts`, find the `studentGradeLevelHistory` mock object (around line 106) and add `count: jest.fn(),` after `upsert: jest.fn(),`. This is required for the guarded `remove` tests to work — `prisma.studentGradeLevelHistory.count` must exist as a mock function. Note: the `studentGradeLevelHistory` mock currently has `findMany`, `findUnique`, `findFirst`, `create`, `update`, `delete`, `upsert` — `count` is the only missing method needed by these tests.

- [ ] **Step 5: Run tests to verify they pass**

```bash
cd backend && pnpm test -- --testPathPattern=section --no-coverage 2>&1 | tail -20
```

Expected: PASS — all section tests green

- [ ] **Step 6: Commit**

```bash
cd backend && git add src/services/section.service.ts src/__tests__/section.test.ts src/__tests__/setup.ts
git commit -m "feat(sections): add student assignment service methods and guard remove"
```

---

### Task 4: Extend section.controller.ts and routes

**Files:**
- Modify: `backend/src/controllers/section.controller.ts`
- Modify: `backend/src/routes/section.routes.ts`

- [ ] **Step 1: Update the controller**

Replace full content of `backend/src/controllers/section.controller.ts`:

```typescript
import { Request, Response, NextFunction } from 'express';
import * as sectionService from '../services/section.service';

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const gradeLevelId = req.query['gradeLevelId'] ? parseInt(req.query['gradeLevelId'] as string, 10) : undefined;
    const academicYearId = req.query['academicYearId'] ? parseInt(req.query['academicYearId'] as string, 10) : undefined;
    const data = await sectionService.findAll({ gradeLevelId, academicYearId });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await sectionService.findById(id);
    if (!data) { res.status(404).json({ message: 'Section not found' }); return; }
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function createSection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await sectionService.create(req.body as sectionService.CreateSectionInput);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateSection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await sectionService.update(id, req.body as sectionService.UpdateSectionInput);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function deleteSection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    await sectionService.remove(id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function getStudents(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid section id' }); return; }
    const data = await sectionService.findStudents(id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function assignStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sectionId = parseInt(req.params['id'] as string, 10);
    const { studentId } = req.body as { studentId: number };
    if (!studentId) { res.status(400).json({ error: 'studentId is required' }); return; }
    const data = await sectionService.assignStudent(sectionId, studentId);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function reassignStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sectionId = parseInt(req.params['id'] as string, 10);
    const studentId = parseInt(req.params['studentId'] as string, 10);
    const { newSectionId } = req.body as { newSectionId: number };
    if (!newSectionId) { res.status(400).json({ error: 'newSectionId is required' }); return; }
    const data = await sectionService.reassignStudent(sectionId, studentId, newSectionId);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function unassignStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sectionId = parseInt(req.params['id'] as string, 10);
    const studentId = parseInt(req.params['studentId'] as string, 10);
    await sectionService.unassignStudent(sectionId, studentId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 2: Update the routes**

Replace full content of `backend/src/routes/section.routes.ts`:

```typescript
import { Router, IRouter } from 'express';
import * as sectionController from '../controllers/section.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/', authenticate, sectionController.getAll);
router.get('/:id', authenticate, sectionController.getById);
router.post('/', authenticate, authorize('Administrator'), sectionController.createSection);
router.put('/:id', authenticate, authorize('Administrator'), sectionController.updateSection);
router.delete('/:id', authenticate, authorize('Administrator'), sectionController.deleteSection);

router.get('/:id/students', authenticate, sectionController.getStudents);
router.post('/:id/students', authenticate, authorize('Administrator'), sectionController.assignStudent);
router.put('/:id/students/:studentId', authenticate, authorize('Administrator'), sectionController.reassignStudent);
router.delete('/:id/students/:studentId', authenticate, authorize('Administrator'), sectionController.unassignStudent);

export default router;
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd backend && pnpm typecheck 2>&1 | tail -20
```

Expected: no errors

- [ ] **Step 4: Run all backend tests**

```bash
cd backend && pnpm test --no-coverage 2>&1 | tail -30
```

Expected: all tests pass

- [ ] **Step 5: Commit**

```bash
cd backend && git add src/controllers/section.controller.ts src/routes/section.routes.ts
git commit -m "feat(sections): add student assignment controller and routes"
```

---

## Chunk 3: Frontend — Types + Grade Level List Page

### Task 5: Create gradeLevel types

**Files:**
- Create: `frontend/src/types/gradeLevel.ts`

- [ ] **Step 1: Create the types file**

```typescript
// frontend/src/types/gradeLevel.ts

export interface GradeLevelSchoolLevel {
  schoolLevelId: number;
  name: string;
  type: string;
}

export interface GradeLevel {
  gradeLevelId: number;
  levelNumber: number;
  levelName: string;
  schoolLevel: GradeLevelSchoolLevel;
  _count: { sections: number };
}

export interface GradeLevelSection {
  sectionId: number;
  sectionName: string;
  tutor: { teacherId: number; user: { firstName: string; lastName: string } } | null;
  _count: { studentHistories: number };
}

export interface GradeLevelDetail {
  gradeLevelId: number;
  levelNumber: number;
  levelName: string;
  schoolLevel: GradeLevelSchoolLevel;
  sections: GradeLevelSection[];
}

export interface SectionStudent {
  historyId: number;
  studentId: number;
  student: {
    studentId: number;
    studentNumber: string;
    status: string;
    user: { firstName: string; lastName: string };
  };
}

export interface EligibleStudent {
  studentId: number;
  studentNumber: string;
  status: string;
  user: { firstName: string; lastName: string };
}

export interface AcademicYear {
  academicYearId: number;
  yearName: string;
  isCurrent: boolean;
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && pnpm typecheck 2>&1 | tail -20
```

Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add frontend/src/types/gradeLevel.ts
git commit -m "feat(grade-levels): add frontend TypeScript types"
```

---

### Task 6: Update sidebar and nav translations

**Files:**
- Modify: `frontend/src/components/layout/Sidebar.tsx`
- Modify: `frontend/public/locales/en/nav.json`
- Modify: `frontend/public/locales/es/nav.json`
- Modify: `frontend/public/locales/fr/nav.json`
- Delete: `frontend/src/app/(dashboard)/sections/page.tsx`

- [ ] **Step 1: Update nav.json files**

In `frontend/public/locales/en/nav.json`, replace:
```json
"sections": "Sections",
```
with:
```json
"gradeLevels": "Grade Levels",
```

In `frontend/public/locales/es/nav.json`, replace:
```json
"sections": "Secciones",
```
with:
```json
"gradeLevels": "Niveles de Grado",
```

In `frontend/public/locales/fr/nav.json`, replace:
```json
"sections": "Sections",
```
with:
```json
"gradeLevels": "Niveaux Scolaires",
```

- [ ] **Step 2: Update Sidebar.tsx**

In `frontend/src/components/layout/Sidebar.tsx`, replace:
```typescript
{ href: "/sections", label: t('sections'), icon: "🏷️" },
```
with:
```typescript
{ href: "/grade-levels", label: t('gradeLevels'), icon: "🏷️" },
```

- [ ] **Step 3: Delete the old sections page**

```bash
rm frontend/src/app/(dashboard)/sections/page.tsx
```

> **Note:** In Step 5, use `git rm` (not `git add`) to stage the deleted file — `git rm` deletes the file AND stages the deletion in one command. If you already deleted it with `rm` in this step, `git rm` will still work to stage the already-deleted file.

- [ ] **Step 4: Verify TypeScript compiles**

```bash
cd frontend && pnpm typecheck 2>&1 | tail -20
```

Expected: no errors

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/layout/Sidebar.tsx \
  frontend/public/locales/en/nav.json \
  frontend/public/locales/es/nav.json \
  frontend/public/locales/fr/nav.json
git rm frontend/src/app/(dashboard)/sections/page.tsx
git commit -m "feat(grade-levels): replace /sections nav with /grade-levels"
```

---

### Task 7: GradeLevelCard component

**Files:**
- Create: `frontend/src/app/(dashboard)/grade-levels/GradeLevelCard.tsx`

- [ ] **Step 1: Create the component**

```typescript
// frontend/src/app/(dashboard)/grade-levels/GradeLevelCard.tsx
'use client';

import Link from 'next/link';
import type { GradeLevel } from '@/types/gradeLevel';

interface Props {
  gradeLevel: GradeLevel;
  selectedYearId: number | null;
  isAdmin: boolean;
  onEdit: (gradeLevel: GradeLevel) => void;
  onDelete: (gradeLevel: GradeLevel) => void;
}

export default function GradeLevelCard({ gradeLevel, selectedYearId, isAdmin, onEdit, onDelete }: Props) {
  const detailHref = selectedYearId
    ? `/grade-levels/${gradeLevel.gradeLevelId}?year=${selectedYearId}`
    : `/grade-levels/${gradeLevel.gradeLevelId}`;

  return (
    <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-lg font-semibold text-text-primary">{gradeLevel.levelName}</span>
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
            {gradeLevel.schoolLevel.name}
          </span>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(gradeLevel)}
              className="text-xs px-2 py-1 rounded text-text-secondary hover:bg-bg-subtle transition-colors"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(gradeLevel)}
              className="text-xs px-2 py-1 rounded text-red-500 hover:bg-red-50 transition-colors"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      <div className="text-sm text-text-secondary">
        <span className="font-medium text-text-primary">{gradeLevel._count.sections}</span>{' '}
        {gradeLevel._count.sections === 1 ? 'section' : 'sections'}
        {selectedYearId ? ' this year' : ''}
      </div>

      <Link
        href={detailHref}
        className="text-sm font-medium text-primary hover:underline mt-auto"
      >
        Manage sections →
      </Link>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && pnpm typecheck 2>&1 | tail -20
```

Expected: no errors

> **Note:** Tasks 7, 8, and 9 are committed together as a batch in Task 10's commit step. No individual commits needed.

---

### Task 8: GradeLevelForm component

> **Note:** Committed as part of the Task 10 batch commit. No individual commit needed.

**Files:**
- Create: `frontend/src/app/(dashboard)/grade-levels/GradeLevelForm.tsx`

- [ ] **Step 1: Create the component**

```typescript
// frontend/src/app/(dashboard)/grade-levels/GradeLevelForm.tsx
'use client';

import { useEffect, useState, useMemo } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import apiClient from '@/lib/axios';
import { Alert } from '@/components/ui/Alert';
import type { GradeLevel } from '@/types/gradeLevel';

interface SchoolLevel {
  schoolLevelId: number;
  name: string;
}

type FormValues = {
  schoolLevelId: number;
  levelNumber: number;
  levelName: string;
};

interface Props {
  gradeLevel?: GradeLevel;
  onSuccess: () => void;
  onClose: () => void;
}

export default function GradeLevelForm({ gradeLevel, onSuccess, onClose }: Props) {
  const isEdit = !!gradeLevel;
  const [schoolLevels, setSchoolLevels] = useState<SchoolLevel[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      yup.object({
        schoolLevelId: yup.number().required('School level is required').positive(),
        levelNumber: yup.number().required('Level number is required').positive().integer(),
        levelName: yup.string().required('Level name is required').trim(),
      }),
    []
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      schoolLevelId: gradeLevel?.schoolLevel.schoolLevelId ?? undefined,
      levelNumber: gradeLevel?.levelNumber ?? undefined,
      levelName: gradeLevel?.levelName ?? '',
    },
  });

  useEffect(() => {
    apiClient
      .get<{ data: SchoolLevel[] }>('/api/school-levels')
      .then((res) => setSchoolLevels(res.data.data))
      .catch(() => setErrorMessage('Failed to load school levels'));
  }, []);

  const onSubmit = async (values: FormValues) => {
    setErrorMessage(null);
    try {
      if (isEdit) {
        await apiClient.put(`/api/grade-levels/${gradeLevel.gradeLevelId}`, values);
      } else {
        await apiClient.post('/api/grade-levels', values);
      }
      onSuccess();
    } catch (err) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setErrorMessage(axiosError.response?.data?.error ?? 'An error occurred. Please try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-bg-surface rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">
            {isEdit ? 'Edit Grade Level' : 'Add Grade Level'}
          </h2>
          <button type="button" onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors" aria-label="Close">
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="px-6 py-5 space-y-4">
          {errorMessage && <Alert variant="error" message={errorMessage} />}

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">
              School Level <span className="text-red-500">*</span>
            </label>
            <select
              {...register('schoolLevelId', { valueAsNumber: true })}
              disabled={isEdit}
              className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
            >
              <option value="">Select school level</option>
              {schoolLevels.map((sl) => (
                <option key={sl.schoolLevelId} value={sl.schoolLevelId}>{sl.name}</option>
              ))}
            </select>
            {errors.schoolLevelId && <p className="text-xs text-red-500 mt-1">{errors.schoolLevelId.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">
              Level Number <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              {...register('levelNumber', { valueAsNumber: true })}
              placeholder="e.g. 1"
              className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {errors.levelNumber && <p className="text-xs text-red-500 mt-1">{errors.levelNumber.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">
              Level Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              {...register('levelName')}
              placeholder="e.g. 1st Grade"
              className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {errors.levelName && <p className="text-xs text-red-500 mt-1">{errors.levelName.message}</p>}
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors disabled:opacity-50">
              {isSubmitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && pnpm typecheck 2>&1 | tail -20
```

Expected: no errors

---

### Task 9: DeleteGradeLevelModal component

> **Note:** Committed as part of the Task 10 batch commit. No individual commit needed.

**Files:**
- Create: `frontend/src/app/(dashboard)/grade-levels/DeleteGradeLevelModal.tsx`

- [ ] **Step 1: Create the component**

```typescript
// frontend/src/app/(dashboard)/grade-levels/DeleteGradeLevelModal.tsx
'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import { Alert } from '@/components/ui/Alert';
import type { GradeLevel } from '@/types/gradeLevel';

interface Props {
  gradeLevel: GradeLevel;
  onSuccess: () => void;
  onClose: () => void;
}

export default function DeleteGradeLevelModal({ gradeLevel, onSuccess, onClose }: Props) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      await apiClient.delete(`/api/grade-levels/${gradeLevel.gradeLevelId}`);
      onSuccess();
    } catch (err) {
      const axiosError = err as { response?: { status?: number; data?: { error?: string } } };
      if (axiosError.response?.status === 409) {
        setErrorMessage('Cannot delete — sections exist for this grade level.');
      } else {
        setErrorMessage(axiosError.response?.data?.error ?? 'An error occurred. Please try again.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Delete Grade Level</h2>

        {errorMessage && <Alert variant="error" message={errorMessage} />}

        <p className="text-sm text-text-secondary">
          Are you sure you want to delete <span className="font-semibold text-text-primary">{gradeLevel.levelName}</span>? This cannot be undone.
        </p>

        <div className="flex gap-3">
          <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isDeleting}
            className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors disabled:opacity-50"
          >
            {isDeleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && pnpm typecheck 2>&1 | tail -20
```

Expected: no errors

---

### Task 10: Grade Level list page

**Files:**
- Create: `frontend/src/app/(dashboard)/grade-levels/page.tsx`

- [ ] **Step 1: Create the page**

```typescript
// frontend/src/app/(dashboard)/grade-levels/page.tsx
'use client';

import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import GradeLevelCard from './GradeLevelCard';
import GradeLevelForm from './GradeLevelForm';
import DeleteGradeLevelModal from './DeleteGradeLevelModal';
import type { GradeLevel, AcademicYear } from '@/types/gradeLevel';

export default function GradeLevelsPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [gradeLevels, setGradeLevels] = useState<GradeLevel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<GradeLevel | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GradeLevel | null>(null);

  const selectedYearId = searchParams.get('year') ? parseInt(searchParams.get('year')!, 10) : null;

  const setYear = (yearId: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('year', String(yearId));
    router.replace(`${pathname}?${params.toString()}`);
  };

  const load = useCallback(async (yearId: number | null) => {
    setIsLoading(true);
    setError(null);
    try {
      const [yearsRes, levelsRes] = await Promise.all([
        apiClient.get<{ data: AcademicYear[] }>('/api/academic-years'),
        apiClient.get<{ data: GradeLevel[] }>('/api/grade-levels', {
          params: yearId ? { academicYearId: yearId } : {},
        }),
      ]);
      const years = yearsRes.data.data;
      setAcademicYears(years);
      setGradeLevels(levelsRes.data.data);

      // Default to current year if no year in URL
      if (!yearId) {
        const current = years.find((y) => y.isCurrent);
        if (current) setYear(current.academicYearId);
      }
    } catch {
      setError('Failed to load grade levels. Please try again.');
    } finally {
      setIsLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load(selectedYearId);
  }, [selectedYearId, load]);

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditTarget(null);
    load(selectedYearId);
  };

  const handleDeleteSuccess = () => {
    setDeleteTarget(null);
    load(selectedYearId);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Grade Levels</h1>
          <p className="text-sm text-text-muted mt-0.5">Manage grade levels and their sections</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedYearId ?? ''}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="">Select year</option>
            {academicYears.map((y) => (
              <option key={y.academicYearId} value={y.academicYearId}>
                {y.yearName}{y.isCurrent ? ' (Current)' : ''}
              </option>
            ))}
          </select>
          {isAdmin && (
            <button
              type="button"
              onClick={() => { setEditTarget(null); setShowForm(true); }}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
            >
              + Add Grade Level
            </button>
          )}
        </div>
      </div>

      {error && <Alert variant="error" message={error} />}

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : gradeLevels.length === 0 ? (
        <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-12 text-center">
          <p className="text-text-muted">No grade levels found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {gradeLevels.map((gl) => (
            <GradeLevelCard
              key={gl.gradeLevelId}
              gradeLevel={gl}
              selectedYearId={selectedYearId}
              isAdmin={isAdmin}
              onEdit={(g) => { setEditTarget(g); setShowForm(true); }}
              onDelete={(g) => setDeleteTarget(g)}
            />
          ))}
        </div>
      )}

      {showForm && (
        <GradeLevelForm
          gradeLevel={editTarget ?? undefined}
          onSuccess={handleFormSuccess}
          onClose={() => { setShowForm(false); setEditTarget(null); }}
        />
      )}

      {deleteTarget && (
        <DeleteGradeLevelModal
          gradeLevel={deleteTarget}
          onSuccess={handleDeleteSuccess}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && pnpm typecheck 2>&1 | tail -20
```

Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/(dashboard)/grade-levels/page.tsx \
  frontend/src/app/(dashboard)/grade-levels/GradeLevelCard.tsx \
  frontend/src/app/(dashboard)/grade-levels/GradeLevelForm.tsx \
  frontend/src/app/(dashboard)/grade-levels/DeleteGradeLevelModal.tsx
git commit -m "feat(grade-levels): add list page with CRUD and academic year selector"
```

---

## Chunk 4: Frontend — Grade Level Detail Page

### Task 11: SectionForm component

**Files:**
- Create: `frontend/src/app/(dashboard)/grade-levels/[id]/SectionForm.tsx`

- [ ] **Step 1: Create the component**

```typescript
// frontend/src/app/(dashboard)/grade-levels/[id]/SectionForm.tsx
'use client';

import { useEffect, useState, useMemo } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import apiClient from '@/lib/axios';
import { Alert } from '@/components/ui/Alert';
import type { GradeLevelSection } from '@/types/gradeLevel';

interface Teacher {
  teacherId: number;
  user: { firstName: string; lastName: string };
}

type FormValues = {
  sectionName: string;
  tutorId?: number | null;
};

interface Props {
  gradeLevelId: number;
  academicYearId: number;
  section?: GradeLevelSection;
  onSuccess: () => void;
  onClose: () => void;
}

export default function SectionForm({ gradeLevelId, academicYearId, section, onSuccess, onClose }: Props) {
  const isEdit = !!section;
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      yup.object({
        sectionName: yup.string().required('Section name is required').trim(),
        tutorId: yup.number().nullable().optional(),
      }),
    []
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      sectionName: section?.sectionName ?? '',
      tutorId: section?.tutor?.teacherId ?? null,
    },
  });

  useEffect(() => {
    apiClient
      .get<{ data: Teacher[] }>('/api/teachers')
      .then((res) => setTeachers(res.data.data))
      .catch(() => setErrorMessage('Failed to load teachers'));
  }, []);

  const onSubmit = async (values: FormValues) => {
    setErrorMessage(null);
    try {
      if (isEdit) {
        await apiClient.put(`/api/sections/${section.sectionId}`, {
          sectionName: values.sectionName,
          tutorId: values.tutorId || null,
        });
      } else {
        await apiClient.post('/api/sections', {
          gradeLevelId,
          academicYearId,
          sectionName: values.sectionName,
          tutorId: values.tutorId || undefined,
        });
      }
      onSuccess();
    } catch (err) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setErrorMessage(axiosError.response?.data?.error ?? 'An error occurred. Please try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-bg-surface rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">
            {isEdit ? 'Edit Section' : 'Add Section'}
          </h2>
          <button type="button" onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors" aria-label="Close">
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="px-6 py-5 space-y-4">
          {errorMessage && <Alert variant="error" message={errorMessage} />}

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">
              Section Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              {...register('sectionName')}
              placeholder="e.g. A, B, Alpha"
              className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {errors.sectionName && <p className="text-xs text-red-500 mt-1">{errors.sectionName.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Tutor (optional)</label>
            <select
              {...register('tutorId', { valueAsNumber: true })}
              className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">No tutor assigned</option>
              {teachers.map((t) => (
                <option key={t.teacherId} value={t.teacherId}>
                  {t.user.firstName} {t.user.lastName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors disabled:opacity-50">
              {isSubmitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Section'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && pnpm typecheck 2>&1 | tail -20
```

Expected: no errors

> **Note:** Tasks 11–14 are committed together as a batch in Task 15's commit step.

---

### Task 12: AssignedStudentRow component

> **Note:** Committed as part of the Task 15 batch commit. No individual commit needed.
> **Dependency:** The reassign action calls `PUT /api/sections/:id/students/:studentId` — implemented in Chunk 2, Task 4.

**Files:**
- Create: `frontend/src/app/(dashboard)/grade-levels/[id]/AssignedStudentRow.tsx`

- [ ] **Step 1: Create the component**

```typescript
// frontend/src/app/(dashboard)/grade-levels/[id]/AssignedStudentRow.tsx
'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import type { SectionStudent, GradeLevelSection } from '@/types/gradeLevel';

interface Props {
  record: SectionStudent;
  currentSectionId: number;
  otherSections: GradeLevelSection[];
  isAdmin: boolean;
  onReassigned: () => void;
  onUnassigned: () => void;
}

export default function AssignedStudentRow({
  record,
  currentSectionId,
  otherSections,
  isAdmin,
  onReassigned,
  onUnassigned,
}: Props) {
  const [showReassign, setShowReassign] = useState(false);
  const [targetSectionId, setTargetSectionId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { student } = record;

  const handleReassign = async () => {
    if (!targetSectionId) return;
    setIsLoading(true);
    setError(null);
    try {
      await apiClient.put(`/api/sections/${currentSectionId}/students/${student.studentId}`, {
        newSectionId: targetSectionId,
      });
      setShowReassign(false);
      onReassigned();
    } catch (err) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setError(axiosError.response?.data?.error ?? 'Failed to reassign student');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUnassign = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await apiClient.delete(`/api/sections/${currentSectionId}/students/${student.studentId}`);
      onUnassigned();
    } catch (err) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setError(axiosError.response?.data?.error ?? 'Failed to unassign student');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <tr className="hover:bg-bg-subtle transition-colors">
      <td className="px-4 py-2.5 text-sm font-medium text-text-primary">
        {student.user.firstName} {student.user.lastName}
      </td>
      <td className="px-4 py-2.5 text-sm text-text-secondary">{student.studentNumber}</td>
      <td className="px-4 py-2.5 text-sm text-text-secondary">
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
          student.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
        }`}>
          {student.status}
        </span>
      </td>
      {isAdmin && (
        <td className="px-4 py-2.5 text-sm">
          {error && <p className="text-xs text-red-500 mb-1">{error}</p>}
          {showReassign ? (
            <div className="flex items-center gap-2">
              <select
                value={targetSectionId ?? ''}
                onChange={(e) => setTargetSectionId(Number(e.target.value))}
                className="rounded border border-border-subtle bg-bg-surface px-2 py-1 text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">Move to…</option>
                {otherSections.map((s) => (
                  <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleReassign}
                disabled={!targetSectionId || isLoading}
                className="text-xs px-2 py-1 rounded bg-primary text-white hover:bg-primary-hover transition-colors disabled:opacity-50"
              >
                Move
              </button>
              <button
                type="button"
                onClick={() => setShowReassign(false)}
                className="text-xs px-2 py-1 rounded border border-border-subtle text-text-secondary hover:bg-bg-subtle transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {otherSections.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowReassign(true)}
                  disabled={isLoading}
                  className="text-xs text-text-secondary hover:text-primary transition-colors"
                >
                  Reassign
                </button>
              )}
              <button
                type="button"
                onClick={handleUnassign}
                disabled={isLoading}
                className="text-xs text-red-500 hover:text-red-700 transition-colors"
              >
                Remove
              </button>
            </div>
          )}
        </td>
      )}
    </tr>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && pnpm typecheck 2>&1 | tail -20
```

Expected: no errors

---

### Task 13: StudentAssignmentModal component

> **Note:** Committed as part of the Task 15 batch commit. No individual commit needed.

**Files:**
- Create: `frontend/src/app/(dashboard)/grade-levels/[id]/StudentAssignmentModal.tsx`

- [ ] **Step 1: Create the component**

```typescript
// frontend/src/app/(dashboard)/grade-levels/[id]/StudentAssignmentModal.tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import apiClient from '@/lib/axios';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import type { EligibleStudent } from '@/types/gradeLevel';

interface Props {
  gradeLevelId: number;
  sectionId: number;
  academicYearId: number;
  onSuccess: () => void;
  onClose: () => void;
}

export default function StudentAssignmentModal({
  gradeLevelId,
  sectionId,
  academicYearId,
  onSuccess,
  onClose,
}: Props) {
  const [search, setSearch] = useState('');
  const [students, setStudents] = useState<EligibleStudent[]>([]);
  const [filtered, setFiltered] = useState<EligibleStudent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [assigningId, setAssigningId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setIsLoading(true);
    apiClient
      .get<{ data: EligibleStudent[] }>(`/api/grade-levels/${gradeLevelId}/eligible-students`, {
        params: { academicYearId },
      })
      .then((res) => {
        setStudents(res.data.data);
        setFiltered(res.data.data);
      })
      .catch(() => setError('Failed to load eligible students'))
      .finally(() => setIsLoading(false));
  }, [gradeLevelId, academicYearId]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const q = search.toLowerCase();
      setFiltered(
        students.filter(
          (s) =>
            s.user.firstName.toLowerCase().includes(q) ||
            s.user.lastName.toLowerCase().includes(q) ||
            s.studentNumber.toLowerCase().includes(q)
        )
      );
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [search, students]);

  const handleAssign = async (student: EligibleStudent) => {
    setAssigningId(student.studentId);
    setError(null);
    try {
      await apiClient.post(`/api/sections/${sectionId}/students`, { studentId: student.studentId });
      onSuccess();
    } catch (err) {
      const axiosError = err as { response?: { status?: number; data?: { error?: string } } };
      if (axiosError.response?.status === 409) {
        setError('Student was already assigned — refreshing list');
        // Refresh eligible list
        const res = await apiClient.get<{ data: EligibleStudent[] }>(`/api/grade-levels/${gradeLevelId}/eligible-students`, { params: { academicYearId } });
        setStudents(res.data.data);
        setFiltered(res.data.data);
      } else {
        setError(axiosError.response?.data?.error ?? 'Failed to assign student');
      }
    } finally {
      setAssigningId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg max-h-[80vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">Assign Student</h2>
          <button type="button" onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors" aria-label="Close">
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        <div className="px-6 py-3 border-b border-border-subtle">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or student number…"
            className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
            autoFocus
          />
        </div>

        <div className="flex-1 overflow-y-auto">
          {error && <div className="px-6 py-3"><Alert variant="error" message={error} /></div>}
          {isLoading ? (
            <div className="flex justify-center py-10"><Spinner size="md" /></div>
          ) : filtered.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-text-muted">
              No eligible enrolled students for this grade level and year.
            </div>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {filtered.map((student) => (
                <li key={student.studentId} className="flex items-center justify-between px-6 py-3 hover:bg-bg-subtle transition-colors">
                  <div>
                    <p className="text-sm font-medium text-text-primary">
                      {student.user.firstName} {student.user.lastName}
                    </p>
                    <p className="text-xs text-text-muted">{student.studentNumber}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAssign(student)}
                    disabled={assigningId === student.studentId}
                    className="text-sm font-medium text-primary hover:underline disabled:opacity-50"
                  >
                    {assigningId === student.studentId ? 'Assigning…' : 'Assign'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && pnpm typecheck 2>&1 | tail -20
```

Expected: no errors

---

### Task 14: SectionList component

> **Note:** Committed as part of the Task 15 batch commit. No individual commit needed.

**Files:**
- Create: `frontend/src/app/(dashboard)/grade-levels/[id]/SectionList.tsx`

- [ ] **Step 1: Create the component**

```typescript
// frontend/src/app/(dashboard)/grade-levels/[id]/SectionList.tsx
'use client';

import { useState, useCallback } from 'react';
import apiClient from '@/lib/axios';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import AssignedStudentRow from './AssignedStudentRow';
import StudentAssignmentModal from './StudentAssignmentModal';
import type { GradeLevelSection, SectionStudent } from '@/types/gradeLevel';

interface Props {
  gradeLevelId: number;
  academicYearId: number;
  sections: GradeLevelSection[];
  isAdmin: boolean;
  onEditSection: (section: GradeLevelSection) => void;
  onDeleteSection: (section: GradeLevelSection) => void;
  onRefresh: () => void;
}

interface SectionStudentsState {
  [sectionId: number]: { students: SectionStudent[]; isLoading: boolean; error: string | null };
}

export default function SectionList({
  gradeLevelId,
  academicYearId,
  sections,
  isAdmin,
  onEditSection,
  onDeleteSection,
  onRefresh,
}: Props) {
  const [expandedSections, setExpandedSections] = useState<Set<number>>(new Set());
  const [sectionStudents, setSectionStudents] = useState<SectionStudentsState>({});
  const [assignModal, setAssignModal] = useState<{ sectionId: number } | null>(null);

  const loadStudents = useCallback(async (sectionId: number) => {
    setSectionStudents((prev) => ({
      ...prev,
      [sectionId]: { students: prev[sectionId]?.students ?? [], isLoading: true, error: null },
    }));
    try {
      const res = await apiClient.get<{ data: SectionStudent[] }>(`/api/sections/${sectionId}/students`);
      setSectionStudents((prev) => ({
        ...prev,
        [sectionId]: { students: res.data.data, isLoading: false, error: null },
      }));
    } catch {
      setSectionStudents((prev) => ({
        ...prev,
        [sectionId]: { students: [], isLoading: false, error: 'Failed to load students' },
      }));
    }
  }, []);

  const toggleSection = (sectionId: number) => {
    const next = new Set(expandedSections);
    if (next.has(sectionId)) {
      next.delete(sectionId);
    } else {
      next.add(sectionId);
      if (!sectionStudents[sectionId]) {
        loadStudents(sectionId);
      }
    }
    setExpandedSections(next);
  };

  const handleStudentAction = (sectionId: number) => {
    loadStudents(sectionId);
    onRefresh(); // refresh section counts
  };

  if (sections.length === 0) {
    return (
      <div className="bg-bg-surface rounded-xl border border-border-subtle p-10 text-center">
        <p className="text-text-muted text-sm">No sections for this year. Add one to get started.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {sections.map((section) => {
        const isExpanded = expandedSections.has(section.sectionId);
        const state = sectionStudents[section.sectionId];
        const otherSections = sections.filter((s) => s.sectionId !== section.sectionId);

        return (
          <div key={section.sectionId} className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm overflow-hidden">
            {/* Section header row */}
            <div
              className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-bg-subtle transition-colors"
              onClick={() => toggleSection(section.sectionId)}
            >
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-text-primary">{section.sectionName}</span>
                {section.tutor && (
                  <span className="text-xs text-text-muted">
                    Tutor: {section.tutor.user.firstName} {section.tutor.user.lastName}
                  </span>
                )}
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-bg-subtle text-text-secondary">
                  {section._count.studentHistories} students
                </span>
              </div>
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onEditSection(section); }}
                      className="text-xs px-2 py-1 rounded text-text-secondary hover:bg-bg-surface border border-transparent hover:border-border-subtle transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onDeleteSection(section); }}
                      className="text-xs px-2 py-1 rounded text-red-500 hover:bg-red-50 border border-transparent hover:border-red-100 transition-colors"
                    >
                      Delete
                    </button>
                  </>
                )}
                <svg
                  className={`w-4 h-4 text-text-muted transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {/* Expanded student list */}
            {isExpanded && (
              <div className="border-t border-border-subtle">
                {state?.error && (
                  <div className="px-5 py-3"><Alert variant="error" message={state.error} /></div>
                )}
                {state?.isLoading ? (
                  <div className="flex justify-center py-6"><Spinner size="sm" /></div>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-border-subtle">
                        <thead className="bg-bg-subtle">
                          <tr>
                            {['Name', 'Student #', 'Status', ...(isAdmin ? ['Actions'] : [])].map((h) => (
                              <th key={h} className="px-4 py-2.5 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                          {(state?.students ?? []).length === 0 ? (
                            <tr>
                              <td colSpan={isAdmin ? 4 : 3} className="px-4 py-6 text-center text-sm text-text-muted">
                                No students assigned to this section.
                              </td>
                            </tr>
                          ) : (
                            (state?.students ?? []).map((record) => (
                              <AssignedStudentRow
                                key={record.historyId}
                                record={record}
                                currentSectionId={section.sectionId}
                                otherSections={otherSections}
                                isAdmin={isAdmin}
                                onReassigned={() => handleStudentAction(section.sectionId)}
                                onUnassigned={() => handleStudentAction(section.sectionId)}
                              />
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                    {isAdmin && (
                      <div className="px-5 py-3 border-t border-border-subtle">
                        <button
                          type="button"
                          onClick={() => setAssignModal({ sectionId: section.sectionId })}
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          + Assign Student
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}

      {assignModal && (
        <StudentAssignmentModal
          gradeLevelId={gradeLevelId}
          sectionId={assignModal.sectionId}
          academicYearId={academicYearId}
          onSuccess={() => {
            handleStudentAction(assignModal.sectionId);
            setAssignModal(null);
          }}
          onClose={() => setAssignModal(null)}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && pnpm typecheck 2>&1 | tail -20
```

Expected: no errors

---

### Task 15: Grade Level detail page

**Files:**
- Create: `frontend/src/app/(dashboard)/grade-levels/[id]/page.tsx`

- [ ] **Step 1: Create the page**

```typescript
// frontend/src/app/(dashboard)/grade-levels/[id]/page.tsx
'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams, useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import SectionList from './SectionList';
import SectionForm from './SectionForm';
import type { GradeLevelDetail, GradeLevelSection, AcademicYear } from '@/types/gradeLevel';

export default function GradeLevelDetailPage() {
  const { id } = useParams<{ id: string }>();
  const gradeLevelId = parseInt(id, 10);

  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [gradeLevel, setGradeLevel] = useState<GradeLevelDetail | null>(null);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [sections, setSections] = useState<GradeLevelSection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showSectionForm, setShowSectionForm] = useState(false);
  const [editSection, setEditSection] = useState<GradeLevelSection | null>(null);
  const [deleteSection, setDeleteSection] = useState<GradeLevelSection | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const selectedYearId = searchParams.get('year') ? parseInt(searchParams.get('year')!, 10) : null;

  const setYear = (yearId: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('year', String(yearId));
    router.replace(`${pathname}?${params.toString()}`);
  };

  const load = useCallback(async (yearId: number | null) => {
    setIsLoading(true);
    setError(null);
    try {
      const [glRes, yearsRes] = await Promise.all([
        apiClient.get<{ data: GradeLevelDetail }>(`/api/grade-levels/${gradeLevelId}`),
        apiClient.get<{ data: AcademicYear[] }>('/api/academic-years'),
      ]);

      const gl = glRes.data.data;
      const years = yearsRes.data.data;
      setGradeLevel(gl);
      setAcademicYears(years);

      // Resolve year: URL param → current year → first year
      let resolvedYearId = yearId;
      if (!resolvedYearId) {
        const current = years.find((y) => y.isCurrent);
        resolvedYearId = current?.academicYearId ?? years[0]?.academicYearId ?? null;
        if (resolvedYearId) setYear(resolvedYearId);
      }

      // Fetch sections for the resolved year
      if (resolvedYearId) {
        const sectionsRes = await apiClient.get<{ data: GradeLevelSection[] }>('/api/sections', {
          params: { gradeLevelId, academicYearId: resolvedYearId },
        });
        setSections(sectionsRes.data.data);
      }
    } catch {
      setError('Failed to load grade level. Please try again.');
    } finally {
      setIsLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradeLevelId]);

  useEffect(() => {
    load(selectedYearId);
  }, [selectedYearId, load]);

  const refreshSections = useCallback(async () => {
    if (!selectedYearId) return;
    try {
      const res = await apiClient.get<{ data: GradeLevelSection[] }>('/api/sections', {
        params: { gradeLevelId, academicYearId: selectedYearId },
      });
      setSections(res.data.data);
    } catch {
      // non-critical refresh failure — silently ignore
    }
  }, [gradeLevelId, selectedYearId]);

  const handleSectionFormSuccess = () => {
    setShowSectionForm(false);
    setEditSection(null);
    refreshSections();
  };

  const handleDeleteSection = async () => {
    if (!deleteSection) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await apiClient.delete(`/api/sections/${deleteSection.sectionId}`);
      setDeleteSection(null);
      refreshSections();
    } catch (err) {
      const axiosError = err as { response?: { status?: number; data?: { error?: string } } };
      if (axiosError.response?.status === 409) {
        setDeleteError('Cannot delete — students are assigned to this section.');
      } else {
        setDeleteError(axiosError.response?.data?.error ?? 'Failed to delete section.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;
  }

  if (error || !gradeLevel) {
    return (
      <div className="max-w-7xl mx-auto">
        <Alert variant="error" message={error ?? 'Grade level not found'} />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <Link href="/grade-levels" className="text-sm text-text-muted hover:text-primary transition-colors">
            ← Grade Levels
          </Link>
          <div className="flex items-center gap-3 mt-1">
            <h1 className="text-2xl font-bold text-text-primary">{gradeLevel.levelName}</h1>
            <span className="text-sm font-medium px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
              {gradeLevel.schoolLevel.name}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedYearId ?? ''}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="">Select year</option>
            {academicYears.map((y) => (
              <option key={y.academicYearId} value={y.academicYearId}>
                {y.yearName}{y.isCurrent ? ' (Current)' : ''}
              </option>
            ))}
          </select>
          {isAdmin && selectedYearId && (
            <button
              type="button"
              onClick={() => { setEditSection(null); setShowSectionForm(true); }}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
            >
              + Add Section
            </button>
          )}
        </div>
      </div>

      {/* Sections */}
      {selectedYearId ? (
        <SectionList
          gradeLevelId={gradeLevelId}
          academicYearId={selectedYearId}
          sections={sections}
          isAdmin={isAdmin}
          onEditSection={(s) => { setEditSection(s); setShowSectionForm(true); }}
          onDeleteSection={(s) => { setDeleteSection(s); setDeleteError(null); }}
          onRefresh={refreshSections}
        />
      ) : (
        <div className="bg-bg-surface rounded-xl border border-border-subtle p-10 text-center">
          <p className="text-text-muted text-sm">Select an academic year to manage sections.</p>
        </div>
      )}

      {/* Section form modal */}
      {showSectionForm && selectedYearId && (
        <SectionForm
          gradeLevelId={gradeLevelId}
          academicYearId={selectedYearId}
          section={editSection ?? undefined}
          onSuccess={handleSectionFormSuccess}
          onClose={() => { setShowSectionForm(false); setEditSection(null); }}
        />
      )}

      {/* Delete section confirmation */}
      {deleteSection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDeleteSection(null)} />
          <div className="relative z-10 w-full max-w-sm bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-text-primary">Delete Section</h2>
            {deleteError && <Alert variant="error" message={deleteError} />}
            <p className="text-sm text-text-secondary">
              Are you sure you want to delete section <span className="font-semibold text-text-primary">{deleteSection.sectionName}</span>? This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setDeleteSection(null)} className="flex-1 rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors">
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteSection}
                disabled={isDeleting}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors disabled:opacity-50"
              >
                {isDeleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && pnpm typecheck 2>&1 | tail -20
```

Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/(dashboard)/grade-levels/\[id\]/
git commit -m "feat(grade-levels): add detail page with section management and student assignment"
```

---

## Final verification

> **Manual step for a human operator.** Start the dev servers and verify the following in a browser. Run these commands in separate terminals (not in one shell block):
>
> Terminal 1: `cd /path/to/repo/backend && pnpm dev`
> Terminal 2: `cd /path/to/repo/frontend && pnpm dev`

- [ ] Sidebar shows "Grade Levels" (not "Sections") and navigates to `/grade-levels`
- [ ] Academic year selector defaults to current year on list page
- [ ] Admin can create, edit, delete a grade level
- [ ] Delete blocked with error message when sections exist
- [ ] Clicking "Manage sections →" navigates to detail page with year in URL
- [ ] Admin can add/edit/delete sections for the selected year
- [ ] Expanding a section lazy-loads its students
- [ ] Admin can assign an eligible student (student appears in list immediately)
- [ ] Admin can reassign a student to another section
- [ ] Admin can remove a student from a section
- [ ] Student count updates after assignment/removal
