# Academic Year Management Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement full CRUD for academic years and terms with a Planned→Active lifecycle, plus read-only enforcement in the grade levels module for non-Active years.

**Architecture:** Backend-first with explicit state-machine guards in the service layer; dedicated `/api/academic-years/:id/terms` nested routes for term CRUD; frontend card-based list + detail page following the existing grade-levels/teachers pattern.

**Tech Stack:** Express 5 + Prisma 7 + TypeScript strict (backend), Next.js 16 App Router + Tailwind CSS v4 (frontend), Jest + ts-jest (tests).

---

## Chunk 1: Backend Infrastructure

Schema migrations, global error handler fix, and test setup mock additions. No business logic yet — just the foundation.

**Files:**
- Modify: `backend/prisma/schema.prisma`
- Modify: `backend/src/app.ts:82-85`
- Modify: `backend/src/__tests__/setup.ts`

---

- [ ] **Step 1: Apply schema changes**

In `backend/prisma/schema.prisma`, make two edits:

Change line 356 (AcademicYear.status default):
```prisma
status         AcademicYearStatus @default(Planned) @map("status")
```

Change the `Class` model's `term` relation (currently `onDelete: Cascade`) to `onDelete: Restrict`. This is **line 481 in `model Class`** — do NOT edit the `term` field in `model PeriodGrade` (line 458), which already has `onDelete: Restrict`. Match only the occurrence inside `model Class`:

```prisma
// Inside model Class { ... }
term          Term             @relation(fields: [termId], references: [termId], onDelete: Restrict)
```

- [ ] **Step 2: Run migration**

```bash
cd backend && npx prisma migrate dev --name "academic_year_planned_default_term_restrict"
```

Expected: migration created and applied. If you see a warning about existing data (rows with status `Active` that would violate nothing — `Planned` is the new default, not a constraint on existing rows), that is fine.

- [ ] **Step 3: Fix global error handler in `backend/src/app.ts`**

Find the global error handler block (lines 81-85):
```ts
// Global error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err.stack);
  res.status(500).json({ error: err.message || 'Internal server error' });
});
```

Replace with:
```ts
// Global error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err.stack);
  const status = (err as Error & { statusCode?: number }).statusCode ?? 500;
  res.status(status).json({ error: err.message || 'Internal server error' });
});
```

- [ ] **Step 4: Expand `academicYear` and `term` mocks in `backend/src/__tests__/setup.ts`**

In the Prisma mock object, replace the existing `term` entry and add a new `academicYear` entry. Insert the `academicYear` block immediately before the `term` block (keeping them adjacent):

```ts
    academicYear: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    term: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
```

- [ ] **Step 5: Run existing tests to confirm nothing is broken**

```bash
cd backend && pnpm test
```

Expected: all existing tests pass (the mock expansion is additive; schema changes don't affect mocked unit tests).

- [ ] **Step 6: Commit**

```bash
git add backend/prisma/schema.prisma backend/src/app.ts backend/src/__tests__/setup.ts backend/prisma/migrations/
git commit -m "fix: schema defaults, class-term restrict, global error handler reads statusCode"
```

---

## Chunk 2: Academic Year Service + Tests

Full rewrite of `academicYear.service.ts` with all lifecycle logic, plus a comprehensive test suite.

**Files:**
- Rewrite: `backend/src/services/academicYear.service.ts`
- Create: `backend/src/__tests__/academicYear.test.ts`

---

- [ ] **Step 1: Write the failing tests first**

Create `backend/src/__tests__/academicYear.test.ts`:

```ts
import { prisma } from '../lib/prisma';
import * as academicYearService from '../services/academicYear.service';

describe('AcademicYear Service', () => {
  beforeEach(() => jest.clearAllMocks());

  // ── findAll ──────────────────────────────────────────────────────────────
  describe('findAll', () => {
    it('returns years with _count.terms', async () => {
      const mock = [{ academicYearId: 1, yearName: '2025-2026', _count: { terms: 2 } }];
      (prisma.academicYear.findMany as jest.Mock).mockResolvedValue(mock);
      const result = await academicYearService.findAll();
      expect(result).toEqual(mock);
      expect(prisma.academicYear.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ select: expect.objectContaining({ _count: expect.anything() }) })
      );
    });
  });

  // ── findById ─────────────────────────────────────────────────────────────
  describe('findById', () => {
    it('returns year with terms when found', async () => {
      const mock = { academicYearId: 1, terms: [] };
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(mock);
      const result = await academicYearService.findById(1);
      expect(result).toEqual(mock);
    });

    it('throws 404 when not found', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(academicYearService.findById(99)).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  // ── create ────────────────────────────────────────────────────────────────
  describe('create', () => {
    it('creates year with status Planned and isCurrent false', async () => {
      const mock = { academicYearId: 1, yearName: '2025-2026', status: 'Planned', isCurrent: false, _count: { terms: 0 } };
      (prisma.academicYear.create as jest.Mock).mockResolvedValue(mock);
      const result = await academicYearService.create({ yearName: '2025-2026', startDate: '2025-08-01', endDate: '2026-05-31' });
      expect(result).toEqual(mock);
      expect(prisma.academicYear.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'Planned', isCurrent: false }),
        })
      );
    });

    it('throws 400 when startDate >= endDate', async () => {
      await expect(
        academicYearService.create({ yearName: 'Bad', startDate: '2025-06-01', endDate: '2025-01-01' })
      ).rejects.toMatchObject({ statusCode: 400 });
      expect(prisma.academicYear.create).not.toHaveBeenCalled();
    });
  });

  // ── update ────────────────────────────────────────────────────────────────
  describe('update', () => {
    it('updates yearName when year is Planned', async () => {
      const existing = { academicYearId: 1, status: 'Planned', startDate: new Date('2025-08-01'), endDate: new Date('2026-05-31') };
      const updated = { ...existing, yearName: 'New Name' };
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(existing);
      (prisma.academicYear.update as jest.Mock).mockResolvedValue(updated);
      const result = await academicYearService.update(1, { yearName: 'New Name' });
      expect(result.yearName).toBe('New Name');
    });

    it('throws 404 when year not found', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(academicYearService.update(99, { yearName: 'X' })).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 403 when year is Completed', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Completed', startDate: new Date('2024-08-01'), endDate: new Date('2025-05-31') });
      await expect(academicYearService.update(1, { yearName: 'X' })).rejects.toMatchObject({ statusCode: 403 });
    });

    it('throws 400 when updated dates are invalid', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Planned', startDate: new Date('2025-08-01'), endDate: new Date('2026-05-31') });
      await expect(academicYearService.update(1, { startDate: '2026-06-01', endDate: '2025-01-01' })).rejects.toMatchObject({ statusCode: 400 });
    });

    it('allows update when year is Active', async () => {
      const existing = { academicYearId: 1, status: 'Active', startDate: new Date('2025-08-01'), endDate: new Date('2026-05-31') };
      const updated = { ...existing, yearName: 'Updated Name' };
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(existing);
      (prisma.academicYear.update as jest.Mock).mockResolvedValue(updated);
      const result = await academicYearService.update(1, { yearName: 'Updated Name' });
      expect(result.yearName).toBe('Updated Name');
      expect(prisma.academicYear.update).toHaveBeenCalled();
    });
  });

  // ── remove ────────────────────────────────────────────────────────────────
  describe('remove', () => {
    it('deletes a Planned year', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Planned' });
      (prisma.academicYear.delete as jest.Mock).mockResolvedValue({ academicYearId: 1 });
      await academicYearService.remove(1);
      expect(prisma.academicYear.delete).toHaveBeenCalledWith({ where: { academicYearId: 1 } });
    });

    it('throws 404 when year not found', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(academicYearService.remove(99)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 400 when year is Active', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Active' });
      await expect(academicYearService.remove(1)).rejects.toMatchObject({ statusCode: 400 });
    });

    it('throws 400 when year is Completed', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Completed' });
      await expect(academicYearService.remove(1)).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  // ── activate ──────────────────────────────────────────────────────────────
  describe('activate', () => {
    it('transitions a Planned year to Active when no Active year exists', async () => {
      const planned = { academicYearId: 2, status: 'Planned' };
      const activated = { academicYearId: 2, status: 'Active', isCurrent: true, _count: { terms: 0 } };
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(planned);
      (prisma.academicYear.findFirst as jest.Mock).mockResolvedValue(null); // no active year
      (prisma.$transaction as jest.Mock).mockImplementation(
        (fn: (tx: typeof prisma) => Promise<unknown>) => fn(prisma)
      );
      (prisma.academicYear.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.academicYear.update as jest.Mock).mockResolvedValue(activated);

      const result = await academicYearService.activate(2);
      expect(result).toEqual(activated);
      expect(prisma.academicYear.updateMany).toHaveBeenCalledWith({ data: { isCurrent: false } });
      expect(prisma.academicYear.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'Active', isCurrent: true }) })
      );
    });

    it('throws 404 when year not found', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(academicYearService.activate(99)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 400 when year is not Planned', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Active' });
      await expect(academicYearService.activate(1)).rejects.toMatchObject({ statusCode: 400 });
    });

    it('throws 409 when another Active year already exists', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 2, status: 'Planned' });
      (prisma.academicYear.findFirst as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Active' });
      await expect(academicYearService.activate(2)).rejects.toMatchObject({ statusCode: 409 });
    });
  });

  // ── term functions ─────────────────────────────────────────────────────────

  describe('findTermsByYear', () => {
    it('returns terms ordered by startDate', async () => {
      const mock = [{ termId: 1, termName: 'Q1' }];
      (prisma.term.findMany as jest.Mock).mockResolvedValue(mock);
      const result = await academicYearService.findTermsByYear(1);
      expect(result).toEqual(mock);
      expect(prisma.term.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { academicYearId: 1 } })
      );
    });
  });

  describe('createTermForYear', () => {
    const baseYear = { academicYearId: 1, status: 'Planned', startDate: new Date('2025-08-01'), endDate: new Date('2026-05-31') };

    it('creates a term when year is Planned and dates are valid', async () => {
      const mock = { termId: 1, termName: 'Q1', startDate: new Date('2025-08-01'), endDate: new Date('2025-10-31') };
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(baseYear);
      (prisma.term.create as jest.Mock).mockResolvedValue(mock);
      const result = await academicYearService.createTermForYear(1, { termName: 'Q1', startDate: '2025-08-01', endDate: '2025-10-31' });
      expect(result).toEqual(mock);
    });

    it('throws 404 when year not found', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(academicYearService.createTermForYear(99, { termName: 'Q1', startDate: '2025-08-01', endDate: '2025-10-31' })).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 403 when year is Completed', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ ...baseYear, status: 'Completed' });
      await expect(academicYearService.createTermForYear(1, { termName: 'Q1', startDate: '2025-08-01', endDate: '2025-10-31' })).rejects.toMatchObject({ statusCode: 403 });
    });

    it('throws 400 when startDate >= endDate', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(baseYear);
      await expect(academicYearService.createTermForYear(1, { termName: 'Q1', startDate: '2025-10-31', endDate: '2025-08-01' })).rejects.toMatchObject({ statusCode: 400 });
    });

    it('throws 400 when term dates fall outside parent year range', async () => {
      (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue(baseYear);
      await expect(academicYearService.createTermForYear(1, { termName: 'Q1', startDate: '2025-06-01', endDate: '2025-08-15' })).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  describe('updateTerm', () => {
    const baseTerm = { termId: 1, academicYearId: 1, termName: 'Q1', startDate: new Date('2025-08-01'), endDate: new Date('2025-10-31'), academicYear: { status: 'Planned' } };

    it('updates a term when year is Planned', async () => {
      const updated = { ...baseTerm, termName: 'Updated Q1' };
      (prisma.term.findUnique as jest.Mock).mockResolvedValue(baseTerm);
      (prisma.term.update as jest.Mock).mockResolvedValue(updated);
      const result = await academicYearService.updateTerm(1, 1, { termName: 'Updated Q1' });
      expect(result.termName).toBe('Updated Q1');
    });

    it('throws 404 when term not found', async () => {
      (prisma.term.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(academicYearService.updateTerm(99, 1, { termName: 'X' })).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 404 when term does not belong to the given academicYearId', async () => {
      (prisma.term.findUnique as jest.Mock).mockResolvedValue({ ...baseTerm, academicYearId: 2 });
      await expect(academicYearService.updateTerm(1, 1, { termName: 'X' })).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 403 when year is Completed', async () => {
      (prisma.term.findUnique as jest.Mock).mockResolvedValue({ ...baseTerm, academicYear: { status: 'Completed' } });
      await expect(academicYearService.updateTerm(1, 1, { termName: 'X' })).rejects.toMatchObject({ statusCode: 403 });
    });

    it('throws 400 when updated dates are invalid', async () => {
      (prisma.term.findUnique as jest.Mock).mockResolvedValue(baseTerm);
      await expect(academicYearService.updateTerm(1, 1, { startDate: '2025-11-01', endDate: '2025-09-01' })).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  describe('removeTerm', () => {
    it('deletes a term', async () => {
      (prisma.term.findUnique as jest.Mock).mockResolvedValue({ termId: 1 });
      (prisma.term.delete as jest.Mock).mockResolvedValue({ termId: 1 });
      await academicYearService.removeTerm(1);
      expect(prisma.term.delete).toHaveBeenCalledWith({ where: { termId: 1 } });
    });

    it('throws 404 when term not found', async () => {
      (prisma.term.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(academicYearService.removeTerm(99)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 409 when term is in use (P2003)', async () => {
      (prisma.term.findUnique as jest.Mock).mockResolvedValue({ termId: 1 });
      const prismaError = Object.assign(new Error('Foreign key constraint'), { code: 'P2003' });
      (prisma.term.delete as jest.Mock).mockRejectedValue(prismaError);
      await expect(academicYearService.removeTerm(1)).rejects.toMatchObject({ statusCode: 409 });
    });
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

> **Prerequisite:** Chunk 1 must be fully complete before running these tests. Specifically, the `academicYear` mock block must exist in `backend/src/__tests__/setup.ts`; without it, tests will throw `TypeError: prisma.academicYear.findMany is not a function` instead of clean assertion failures.

```bash
cd backend && pnpm test -- --testPathPattern="academicYear"
```

Expected: FAIL — functions not implemented yet / wrong behavior.

- [ ] **Step 3: Rewrite `backend/src/services/academicYear.service.ts`**

```ts
import { prisma } from '../lib/prisma';
import { AcademicYearStatus, Prisma } from '@prisma/client';

// ── Shared error factory ──────────────────────────────────────────────────────

function makeError(message: string, statusCode: number): Error {
  const err = new Error(message);
  (err as Error & { statusCode: number }).statusCode = statusCode;
  return err;
}

// ── Input types ───────────────────────────────────────────────────────────────

export interface CreateAcademicYearInput {
  yearName: string;
  startDate: string;
  endDate: string;
}

export interface UpdateAcademicYearInput {
  yearName?: string;
  startDate?: string;
  endDate?: string;
}

export interface CreateTermForYearInput {
  termName: string;
  startDate: string;
  endDate: string;
  isCurrent?: boolean;
}

export interface UpdateTermInput {
  termName?: string;
  startDate?: string;
  endDate?: string;
}

// ── List select (used by findAll, create, update, activate) ───────────────────

const listSelect = {
  academicYearId: true,
  yearName: true,
  startDate: true,
  endDate: true,
  isCurrent: true,
  status: true,
  _count: { select: { terms: true } },
} satisfies Prisma.AcademicYearSelect;

// ── Academic Year functions ───────────────────────────────────────────────────

export async function findAll() {
  return prisma.academicYear.findMany({
    select: listSelect,
    orderBy: { startDate: 'desc' },
  });
}

export async function findCurrent() {
  return prisma.academicYear.findFirst({
    where: { isCurrent: true },
    include: { terms: { orderBy: { startDate: 'asc' } } },
  });
}

export async function findById(id: number) {
  const year = await prisma.academicYear.findUnique({
    where: { academicYearId: id },
    include: { terms: { orderBy: { startDate: 'asc' } } },
  });
  if (!year) throw makeError('Academic year not found', 404);
  return year;
}

export async function create(data: CreateAcademicYearInput) {
  const start = new Date(data.startDate);
  const end = new Date(data.endDate);
  if (start >= end) throw makeError('Start date must be before end date', 400);

  return prisma.academicYear.create({
    data: {
      yearName: data.yearName,
      startDate: start,
      endDate: end,
      status: AcademicYearStatus.Planned,
      isCurrent: false,
    },
    select: listSelect,
  });
}

export async function update(id: number, data: UpdateAcademicYearInput) {
  const year = await prisma.academicYear.findUnique({ where: { academicYearId: id } });
  if (!year) throw makeError('Academic year not found', 404);
  if (year.status === AcademicYearStatus.Completed) {
    throw makeError('Completed academic years cannot be modified', 403);
  }

  const start = data.startDate ? new Date(data.startDate) : year.startDate;
  const end = data.endDate ? new Date(data.endDate) : year.endDate;
  if (start >= end) throw makeError('Start date must be before end date', 400);

  return prisma.academicYear.update({
    where: { academicYearId: id },
    data: {
      yearName: data.yearName,
      startDate: data.startDate ? new Date(data.startDate) : undefined,
      endDate: data.endDate ? new Date(data.endDate) : undefined,
    },
    select: listSelect,
  });
}

export async function remove(id: number) {
  const year = await prisma.academicYear.findUnique({ where: { academicYearId: id } });
  if (!year) throw makeError('Academic year not found', 404);
  if (year.status !== AcademicYearStatus.Planned) {
    throw makeError('Only planned academic years can be deleted', 400);
  }
  return prisma.academicYear.delete({ where: { academicYearId: id } });
}

export async function activate(id: number) {
  const year = await prisma.academicYear.findUnique({ where: { academicYearId: id } });
  if (!year) throw makeError('Academic year not found', 404);
  if (year.status !== AcademicYearStatus.Planned) {
    throw makeError('This academic year cannot be activated', 400);
  }
  const activeYear = await prisma.academicYear.findFirst({
    where: { status: AcademicYearStatus.Active },
  });
  if (activeYear) {
    throw makeError('Complete the current active year before activating a new one', 409);
  }

  return prisma.$transaction(async (tx) => {
    await tx.academicYear.updateMany({ data: { isCurrent: false } });
    return tx.academicYear.update({
      where: { academicYearId: id },
      data: { status: AcademicYearStatus.Active, isCurrent: true },
      select: listSelect,
    });
  });
}

// ── Term functions (nested under academic year) ───────────────────────────────

export async function findTermsByYear(academicYearId: number) {
  return prisma.term.findMany({
    where: { academicYearId },
    orderBy: { startDate: 'asc' },
  });
}

export async function createTermForYear(academicYearId: number, data: CreateTermForYearInput) {
  const year = await prisma.academicYear.findUnique({ where: { academicYearId } });
  if (!year) throw makeError('Academic year not found', 404);
  if (year.status === AcademicYearStatus.Completed) {
    throw makeError('Completed academic years cannot be modified', 403);
  }

  const start = new Date(data.startDate);
  const end = new Date(data.endDate);
  if (start >= end) throw makeError('Start date must be before end date', 400);
  if (start < year.startDate || end > year.endDate) {
    throw makeError('Term dates must fall within the academic year', 400);
  }

  return prisma.term.create({
    data: {
      academicYearId,
      termName: data.termName,
      startDate: start,
      endDate: end,
      isCurrent: data.isCurrent ?? false,
    },
  });
}

export async function updateTerm(termId: number, academicYearId: number, data: UpdateTermInput) {
  const term = await prisma.term.findUnique({
    where: { termId },
    include: { academicYear: true },
  });
  if (!term) throw makeError('Term not found', 404);
  if (term.academicYearId !== academicYearId) throw makeError('Term not found', 404);
  if (term.academicYear.status === AcademicYearStatus.Completed) {
    throw makeError('Completed academic years cannot be modified', 403);
  }

  const start = data.startDate ? new Date(data.startDate) : term.startDate;
  const end = data.endDate ? new Date(data.endDate) : term.endDate;
  if (start >= end) throw makeError('Start date must be before end date', 400);

  return prisma.term.update({
    where: { termId },
    data: {
      termName: data.termName,
      startDate: data.startDate ? new Date(data.startDate) : undefined,
      endDate: data.endDate ? new Date(data.endDate) : undefined,
    },
  });
}

export async function removeTerm(termId: number) {
  const term = await prisma.term.findUnique({ where: { termId } });
  if (!term) throw makeError('Term not found', 404);
  try {
    return await prisma.term.delete({ where: { termId } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
      throw makeError('Cannot delete this term — it is still in use', 409);
    }
    throw err;
  }
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
cd backend && pnpm test -- --testPathPattern="academicYear"
```

Expected: all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/academicYear.service.ts backend/src/__tests__/academicYear.test.ts
git commit -m "feat(backend): academic year service with lifecycle guards and term nested functions"
```

---

## Chunk 3: Academic Year Controller + Routes + Term Controller Extensions

Wire up the service to HTTP. All errors flow through the global error handler (fixed in Chunk 1).

**Files:**
- Rewrite: `backend/src/controllers/academicYear.controller.ts`
- Rewrite: `backend/src/routes/academicYear.routes.ts`
- Modify: `backend/src/controllers/term.controller.ts`
- Modify: `backend/src/routes/term.routes.ts`

---

- [ ] **Step 1: Rewrite `backend/src/controllers/academicYear.controller.ts`**

```ts
import { Request, Response, NextFunction } from 'express';
import * as academicYearService from '../services/academicYear.service';

export async function getAll(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const years = await academicYearService.findAll();
    res.json({ data: years });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getCurrent(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const year = await academicYearService.findCurrent();
    if (!year) {
      res.status(404).json({ error: 'No current academic year found' });
      return;
    }
    res.json({ data: year });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const year = await academicYearService.findById(id);
    res.json({ data: year });
  } catch (error: unknown) {
    next(error);
  }
}

export async function createAcademicYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const year = await academicYearService.create(
      req.body as academicYearService.CreateAcademicYearInput,
    );
    res.status(201).json({ data: year });
  } catch (error: unknown) {
    next(error);
  }
}

export async function updateAcademicYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const year = await academicYearService.update(
      id,
      req.body as academicYearService.UpdateAcademicYearInput,
    );
    res.json({ data: year });
  } catch (error: unknown) {
    next(error);
  }
}

export async function deleteAcademicYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    await academicYearService.remove(id);
    res.status(204).send();
  } catch (error: unknown) {
    next(error);
  }
}

export async function activateAcademicYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const year = await academicYearService.activate(id);
    res.json({ data: year });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getTermsByYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    // Verify year exists first
    await academicYearService.findById(id);
    const terms = await academicYearService.findTermsByYear(id);
    res.json({ data: terms });
  } catch (error: unknown) {
    next(error);
  }
}

export async function createTermForYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const term = await academicYearService.createTermForYear(
      id,
      req.body as academicYearService.CreateTermForYearInput,
    );
    res.status(201).json({ data: term });
  } catch (error: unknown) {
    next(error);
  }
}

export async function updateTermForYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const termId = parseInt(req.params['termId'] as string, 10);
    const term = await academicYearService.updateTerm(
      termId,
      id,
      req.body as academicYearService.UpdateTermInput,
    );
    res.json({ data: term });
  } catch (error: unknown) {
    next(error);
  }
}

export async function deleteTermForYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const termId = parseInt(req.params['termId'] as string, 10);
    await academicYearService.removeTerm(termId);
    res.status(204).send();
  } catch (error: unknown) {
    next(error);
  }
}
```

- [ ] **Step 2: Rewrite `backend/src/routes/academicYear.routes.ts`**

```ts
import { Router, IRouter } from 'express';
import * as academicYearController from '../controllers/academicYear.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

// IMPORTANT: /current must come before /:id to avoid route conflicts
router.get('/current', authenticate, academicYearController.getCurrent);

// Academic year CRUD
router.get('/', authenticate, academicYearController.getAll);
router.get('/:id', authenticate, academicYearController.getById);
router.post('/', authenticate, authorize('Administrator'), academicYearController.createAcademicYear);
router.put('/:id', authenticate, authorize('Administrator'), academicYearController.updateAcademicYear);
router.delete('/:id', authenticate, authorize('Administrator'), academicYearController.deleteAcademicYear);
router.patch('/:id/activate', authenticate, authorize('Administrator'), academicYearController.activateAcademicYear);

// Nested term routes
router.get('/:id/terms', authenticate, academicYearController.getTermsByYear);
router.post('/:id/terms', authenticate, authorize('Administrator'), academicYearController.createTermForYear);
router.put('/:id/terms/:termId', authenticate, authorize('Administrator'), academicYearController.updateTermForYear);
router.delete('/:id/terms/:termId', authenticate, authorize('Administrator'), academicYearController.deleteTermForYear);

export default router;
```

- [ ] **Step 3: Remove deprecated `POST /` from `backend/src/routes/term.routes.ts`**

Replace the file contents with:

```ts
import { Router, IRouter } from 'express';
import * as termController from '../controllers/term.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/', authenticate, termController.getAll);
router.put('/:id/set-current', authenticate, authorize('Administrator'), termController.setCurrentTerm);

export default router;
```

- [ ] **Step 4: Remove deprecated `createTerm` from `backend/src/controllers/term.controller.ts`**

Delete lines 16–23 (the `createTerm` export). The function is dead code — its route was removed in Step 3. The remaining file should contain only `getAll` and `setCurrentTerm`:

```ts
import { Request, Response, NextFunction } from 'express';
import * as termService from '../services/term.service';

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const academicYearId = req.query['academicYearId']
      ? parseInt(req.query['academicYearId'] as string, 10)
      : undefined;
    const terms = await termService.findAll(academicYearId);
    res.json({ data: terms });
  } catch (error: unknown) {
    next(error);
  }
}

export async function setCurrentTerm(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const term = await termService.setCurrent(id);
    res.json({ data: term });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message === 'Term not found') {
      res.status(404).json({ error: message });
    } else {
      next(error);
    }
  }
}
```

- [ ] **Step 5: Run all tests**

```bash
cd backend && pnpm test
```

Expected: all tests pass.

- [ ] **Step 6: Run typecheck**

```bash
cd backend && pnpm tsc --noEmit
```

Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add backend/src/controllers/academicYear.controller.ts backend/src/routes/academicYear.routes.ts backend/src/routes/term.routes.ts backend/src/controllers/term.controller.ts
git commit -m "feat(backend): academic year controller and routes with all lifecycle endpoints"
```

---

## Chunk 4: Frontend Types + Navigation

Foundation layer for the frontend. No UI pages yet — just types and sidebar.

**Files:**
- Create: `frontend/src/types/academicYear.ts`
- Modify: `frontend/src/types/gradeLevel.ts`
- Modify: `frontend/public/locales/en/nav.json`
- Modify: `frontend/public/locales/es/nav.json`
- Modify: `frontend/public/locales/fr/nav.json`
- Modify: `frontend/src/components/layout/Sidebar.tsx`

---

- [ ] **Step 1: Create `frontend/src/types/academicYear.ts`**

```ts
// Used by GET /api/academic-years (list) — includes _count.terms, not full terms array
export interface AcademicYear {
  academicYearId: number;
  yearName: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  status: 'Active' | 'Completed' | 'Planned';
  _count: { terms: number };
}

// Used by GET /api/academic-years/:id (detail) — includes full terms array
// Omits _count because the detail endpoint returns terms[], not a count
export interface AcademicYearDetail extends Omit<AcademicYear, '_count'> {
  terms: Term[];
}

// GET /api/academic-years/current returns the same shape as AcademicYearDetail
// Do NOT use AcademicYear list type for /current responses
export type AcademicYearCurrent = AcademicYearDetail;

export interface Term {
  termId: number;
  academicYearId: number;
  termName: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export interface CreateAcademicYearForm {
  yearName: string;
  startDate: string;
  endDate: string;
}

export interface CreateTermForm {
  termName: string;
  startDate: string;
  endDate: string;
}
```

- [ ] **Step 2: Add `status` field to `AcademicYear` in `frontend/src/types/gradeLevel.ts`**

The `AcademicYear` interface (lines 50-54) currently lacks `status`. Add it:

```ts
export interface AcademicYear {
  academicYearId: number;
  yearName: string;
  isCurrent: boolean;
  status: 'Active' | 'Completed' | 'Planned';
}
```

- [ ] **Step 3: Add `academicYears` key to all three nav locale files**

`frontend/public/locales/en/nav.json` — add after `"gradeLevels"`:
```json
"academicYears": "Academic Years",
```

`frontend/public/locales/es/nav.json` — add after `"gradeLevels"`:
```json
"academicYears": "Años Académicos",
```

`frontend/public/locales/fr/nav.json` — add after `"gradeLevels"`:
```json
"academicYears": "Années Académiques",
```

- [ ] **Step 4: Add Academic Years to the sidebar in `frontend/src/components/layout/Sidebar.tsx`**

Add the new nav item after the `grade-levels` entry:

```ts
{ href: "/academic-years", label: t('academicYears'), icon: "📆" },
```

The updated `navItems` array should look like:
```ts
const navItems = [
  { href: "/", label: t('dashboard'), icon: "⊞" },
  { href: "/students", label: t('students'), icon: "🎓" },
  { href: "/teachers", label: t('teachers'), icon: "👨‍🏫" },
  { href: "/courses", label: t('courses'), icon: "📚" },
  { href: "/grade-levels", label: t('gradeLevels'), icon: "🏷️" },
  { href: "/academic-years", label: t('academicYears'), icon: "📆" },
  { href: "/attendance", label: t('attendance'), icon: "✅" },
  { href: "/grades", label: t('grades'), icon: "📊" },
  { href: "/announcements", label: t('announcements'), icon: "📢" },
  { href: "/calendar", label: t('calendar'), icon: "📅" },
  { href: "/messages", label: t('messages'), icon: "✉" },
  { href: "/settings", label: t('settings'), icon: "⚙️" },
];
```

- [ ] **Step 5: Run typecheck**

```bash
cd frontend && pnpm tsc --noEmit
```

Expected: no errors. The grade-levels pages that use `AcademicYear` will now have `status` available.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/types/academicYear.ts frontend/src/types/gradeLevel.ts frontend/public/locales/en/nav.json frontend/public/locales/es/nav.json frontend/public/locales/fr/nav.json frontend/src/components/layout/Sidebar.tsx
git commit -m "feat(frontend): academic year types, nav entry, gradeLevel type updated with status"
```

---

## Chunk 5: Academic Years List Page

The card-based list page at `/academic-years` with create/edit/activate/delete actions.

**Files:**
- Create: `frontend/src/app/(dashboard)/academic-years/page.tsx`
- Create: `frontend/src/app/(dashboard)/academic-years/AcademicYearCard.tsx`
- Create: `frontend/src/app/(dashboard)/academic-years/AcademicYearForm.tsx`
- Create: `frontend/src/app/(dashboard)/academic-years/ActivateYearModal.tsx`
- Create: `frontend/src/app/(dashboard)/academic-years/DeleteYearModal.tsx`

---

- [ ] **Step 1: Create `AcademicYearCard.tsx`**

```tsx
'use client';

import Link from 'next/link';
import type { AcademicYear } from '@/types/academicYear';

const STATUS_BADGE: Record<AcademicYear['status'], string> = {
  Active: 'bg-green-100 text-green-700',
  Planned: 'bg-gray-100 text-gray-600',
  Completed: 'bg-blue-100 text-blue-700',
};

interface Props {
  year: AcademicYear;
  isAdmin: boolean;
  onEdit: (year: AcademicYear) => void;
  onActivate: (year: AcademicYear) => void;
  onDelete: (year: AcademicYear) => void;
}

export default function AcademicYearCard({ year, isAdmin, onEdit, onActivate, onDelete }: Props) {
  const startDate = new Date(year.startDate).toLocaleDateString();
  const endDate = new Date(year.endDate).toLocaleDateString();

  return (
    <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-lg font-semibold text-text-primary">{year.yearName}</span>
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_BADGE[year.status]}`}>
            {year.status}
          </span>
        </div>
        {isAdmin && year.status !== 'Completed' && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(year)}
              className="text-xs px-2 py-1 rounded text-text-secondary hover:bg-bg-subtle transition-colors"
            >
              Edit
            </button>
            {year.status === 'Planned' && (
              <>
                <button
                  type="button"
                  onClick={() => onActivate(year)}
                  className="text-xs px-2 py-1 rounded text-green-600 hover:bg-green-50 transition-colors font-medium"
                >
                  Activate
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(year)}
                  className="text-xs px-2 py-1 rounded text-red-500 hover:bg-red-50 transition-colors"
                >
                  Delete
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="text-sm text-text-secondary">
        {startDate} — {endDate}
      </div>

      <div className="text-sm text-text-secondary">
        <span className="font-medium text-text-primary">{year._count.terms}</span>{' '}
        {year._count.terms === 1 ? 'term' : 'terms'}
      </div>

      <Link
        href={`/academic-years/${year.academicYearId}`}
        className="text-sm font-medium text-primary hover:underline mt-auto"
      >
        Manage terms →
      </Link>
    </div>
  );
}
```

- [ ] **Step 2: Create `AcademicYearForm.tsx`**

```tsx
'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import type { AcademicYear, CreateAcademicYearForm } from '@/types/academicYear';
import { Alert } from '@/components/ui/Alert';

interface Props {
  year?: AcademicYear;
  onSuccess: () => void;
  onClose: () => void;
}

export default function AcademicYearForm({ year, onSuccess, onClose }: Props) {
  const isEdit = !!year;
  const [form, setForm] = useState<CreateAcademicYearForm>({
    yearName: year?.yearName ?? '',
    startDate: year ? year.startDate.split('T')[0] : '',
    endDate: year ? year.endDate.split('T')[0] : '',
  });
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      if (isEdit) {
        await apiClient.put(`/api/academic-years/${year.academicYearId}`, form);
      } else {
        await apiClient.post('/api/academic-years', form);
      }
      onSuccess();
    } catch (err) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setError(axiosError.response?.data?.error ?? 'An error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-bg-surface rounded-xl shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">
            {isEdit ? 'Edit Academic Year' : 'New Academic Year'}
          </h2>
          <button type="button" onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors" aria-label="Close">
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {error && <Alert variant="error" message={error} />}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Year Name</label>
            <input
              type="text"
              required
              value={form.yearName}
              onChange={(e) => setForm((f) => ({ ...f, yearName: e.target.value }))}
              placeholder="e.g. 2025-2026"
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Start Date</label>
            <input
              type="date"
              required
              value={form.startDate}
              onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">End Date</label>
            <input
              type="date"
              required
              value={form.endDate}
              onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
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

- [ ] **Step 3: Create `ActivateYearModal.tsx`**

```tsx
'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import { Alert } from '@/components/ui/Alert';

interface Props {
  // Narrow to only the fields used — allows passing both AcademicYear (list page) and AcademicYearDetail (detail page)
  year: { academicYearId: number; yearName: string };
  onSuccess: () => void;
  onClose: () => void;
}

export default function ActivateYearModal({ year, onSuccess, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [isActivating, setIsActivating] = useState(false);

  const handleActivate = async () => {
    setError(null);
    setIsActivating(true);
    try {
      await apiClient.patch(`/api/academic-years/${year.academicYearId}/activate`);
      onSuccess();
    } catch (err) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setError(axiosError.response?.data?.error ?? 'Failed to activate academic year.');
    } finally {
      setIsActivating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Activate Academic Year</h2>
        {error && <Alert variant="error" message={error} />}
        <p className="text-sm text-text-secondary">
          Activate <span className="font-semibold text-text-primary">{year.yearName}</span>?
          This will make it the current academic year. Make sure the previous year has been completed first.
        </p>
        <div className="flex gap-3">
          <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleActivate}
            disabled={isActivating}
            className="flex-1 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 transition-colors disabled:opacity-50"
          >
            {isActivating ? 'Activating…' : 'Activate'}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create `DeleteYearModal.tsx`**

```tsx
'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import type { AcademicYear } from '@/types/academicYear';
import { Alert } from '@/components/ui/Alert';

interface Props {
  year: AcademicYear;
  onSuccess: () => void;
  onClose: () => void;
}

export default function DeleteYearModal({ year, onSuccess, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setError(null);
    setIsDeleting(true);
    try {
      await apiClient.delete(`/api/academic-years/${year.academicYearId}`);
      onSuccess();
    } catch (err) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setError(axiosError.response?.data?.error ?? 'Failed to delete academic year.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Delete Academic Year</h2>
        {error && <Alert variant="error" message={error} />}
        <p className="text-sm text-text-secondary">
          Are you sure you want to delete <span className="font-semibold text-text-primary">{year.yearName}</span>?
          This cannot be undone.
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

- [ ] **Step 5: Create `frontend/src/app/(dashboard)/academic-years/page.tsx`**

```tsx
'use client';

import { useEffect, useState, useCallback } from 'react';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import AcademicYearCard from './AcademicYearCard';
import AcademicYearForm from './AcademicYearForm';
import ActivateYearModal from './ActivateYearModal';
import DeleteYearModal from './DeleteYearModal';
import type { AcademicYear } from '@/types/academicYear';

export default function AcademicYearsPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;

  const [years, setYears] = useState<AcademicYear[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<AcademicYear | null>(null);
  const [activateTarget, setActivateTarget] = useState<AcademicYear | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AcademicYear | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: AcademicYear[] }>('/api/academic-years');
      setYears(res.data.data);
    } catch {
      setError('Failed to load academic years. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditTarget(null);
    load();
  };

  const handleActivateSuccess = () => {
    setActivateTarget(null);
    load();
  };

  const handleDeleteSuccess = () => {
    setDeleteTarget(null);
    load();
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Academic Years</h1>
          <p className="text-sm text-text-muted mt-0.5">Manage academic years and their terms</p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => { setEditTarget(null); setShowForm(true); }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
          >
            + New Academic Year
          </button>
        )}
      </div>

      {error && <Alert variant="error" message={error} />}

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : years.length === 0 ? (
        <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-12 text-center">
          <p className="text-text-muted">No academic years found.</p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => { setEditTarget(null); setShowForm(true); }}
              className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
            >
              Create the first academic year
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {years.map((year) => (
            <AcademicYearCard
              key={year.academicYearId}
              year={year}
              isAdmin={isAdmin}
              onEdit={(y) => { setEditTarget(y); setShowForm(true); }}
              onActivate={(y) => setActivateTarget(y)}
              onDelete={(y) => setDeleteTarget(y)}
            />
          ))}
        </div>
      )}

      {showForm && (
        <AcademicYearForm
          year={editTarget ?? undefined}
          onSuccess={handleFormSuccess}
          onClose={() => { setShowForm(false); setEditTarget(null); }}
        />
      )}

      {activateTarget && (
        <ActivateYearModal
          year={activateTarget}
          onSuccess={handleActivateSuccess}
          onClose={() => setActivateTarget(null)}
        />
      )}

      {deleteTarget && (
        <DeleteYearModal
          year={deleteTarget}
          onSuccess={handleDeleteSuccess}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 6: Run typecheck**

```bash
cd frontend && pnpm tsc --noEmit
```

Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/app/\(dashboard\)/academic-years/
git commit -m "feat(frontend): academic years list page with card grid, create/edit/activate/delete"
```

---

## Chunk 6: Academic Years Detail Page (Terms)

The detail page at `/academic-years/[id]` with term management.

**Files:**
- Create: `frontend/src/app/(dashboard)/academic-years/[id]/page.tsx`
- Create: `frontend/src/app/(dashboard)/academic-years/[id]/TermList.tsx`
- Create: `frontend/src/app/(dashboard)/academic-years/[id]/TermForm.tsx`
- Create: `frontend/src/app/(dashboard)/academic-years/[id]/DeleteTermModal.tsx`

---

- [ ] **Step 1: Create `TermList.tsx`**

```tsx
'use client';

import type { Term } from '@/types/academicYear';

interface Props {
  terms: Term[];
  isEditable: boolean;
  onEdit: (term: Term) => void;
  onDelete: (term: Term) => void;
}

export default function TermList({ terms, isEditable, onEdit, onDelete }: Props) {
  if (terms.length === 0) {
    return (
      <div className="bg-bg-surface rounded-xl border border-border-subtle p-10 text-center">
        <p className="text-text-muted text-sm">No terms yet.{isEditable ? ' Add the first term below.' : ''}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {terms.map((term) => (
        <div key={term.termId} className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-medium text-text-primary">{term.termName}</span>
            {term.isCurrent && (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-green-100 text-green-700">Current</span>
            )}
            <span className="text-sm text-text-secondary">
              {new Date(term.startDate).toLocaleDateString()} — {new Date(term.endDate).toLocaleDateString()}
            </span>
          </div>
          {isEditable && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onEdit(term)}
                className="text-xs px-2 py-1 rounded text-text-secondary hover:bg-bg-subtle transition-colors"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => onDelete(term)}
                className="text-xs px-2 py-1 rounded text-red-500 hover:bg-red-50 transition-colors"
              >
                Delete
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Create `TermForm.tsx`**

```tsx
'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import type { Term, CreateTermForm } from '@/types/academicYear';
import { Alert } from '@/components/ui/Alert';

interface Props {
  academicYearId: number;
  term?: Term;
  onSuccess: () => void;
  onClose: () => void;
}

export default function TermForm({ academicYearId, term, onSuccess, onClose }: Props) {
  const isEdit = !!term;
  const [form, setForm] = useState<CreateTermForm>({
    termName: term?.termName ?? '',
    startDate: term ? term.startDate.split('T')[0] : '',
    endDate: term ? term.endDate.split('T')[0] : '',
  });
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      if (isEdit) {
        await apiClient.put(`/api/academic-years/${academicYearId}/terms/${term.termId}`, form);
      } else {
        await apiClient.post(`/api/academic-years/${academicYearId}/terms`, form);
      }
      onSuccess();
    } catch (err) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setError(axiosError.response?.data?.error ?? 'An error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-bg-surface rounded-xl shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">{isEdit ? 'Edit Term' : 'Add Term'}</h2>
          <button type="button" onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors" aria-label="Close">
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {error && <Alert variant="error" message={error} />}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Term Name</label>
            <input
              type="text"
              required
              value={form.termName}
              onChange={(e) => setForm((f) => ({ ...f, termName: e.target.value }))}
              placeholder="e.g. First Semester"
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Start Date</label>
            <input
              type="date"
              required
              value={form.startDate}
              onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">End Date</label>
            <input
              type="date"
              required
              value={form.endDate}
              onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors disabled:opacity-50">
              {isSubmitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Term'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create `DeleteTermModal.tsx`**

```tsx
'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import type { Term } from '@/types/academicYear';
import { Alert } from '@/components/ui/Alert';

interface Props {
  academicYearId: number;
  term: Term;
  onSuccess: () => void;
  onClose: () => void;
}

export default function DeleteTermModal({ academicYearId, term, onSuccess, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setError(null);
    setIsDeleting(true);
    try {
      await apiClient.delete(`/api/academic-years/${academicYearId}/terms/${term.termId}`);
      onSuccess();
    } catch (err) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setError(axiosError.response?.data?.error ?? 'Failed to delete term.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Delete Term</h2>
        {error && <Alert variant="error" message={error} />}
        <p className="text-sm text-text-secondary">
          Are you sure you want to delete <span className="font-semibold text-text-primary">{term.termName}</span>?
          This cannot be undone.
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

- [ ] **Step 4: Create `frontend/src/app/(dashboard)/academic-years/[id]/page.tsx`**

```tsx
'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import TermList from './TermList';
import TermForm from './TermForm';
import DeleteTermModal from './DeleteTermModal';
import ActivateYearModal from '../ActivateYearModal';
import type { AcademicYearDetail, Term } from '@/types/academicYear';

const STATUS_BADGE: Record<AcademicYearDetail['status'], string> = {
  Active: 'bg-green-100 text-green-700',
  Planned: 'bg-gray-100 text-gray-600',
  Completed: 'bg-blue-100 text-blue-700',
};

export default function AcademicYearDetailPage() {
  const { id } = useParams<{ id: string }>();
  const academicYearId = parseInt(id, 10);

  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;

  const [year, setYear] = useState<AcademicYearDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showTermForm, setShowTermForm] = useState(false);
  const [editTerm, setEditTerm] = useState<Term | null>(null);
  const [deleteTerm, setDeleteTerm] = useState<Term | null>(null);
  const [showActivate, setShowActivate] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: AcademicYearDetail }>(`/api/academic-years/${academicYearId}`);
      setYear(res.data.data);
    } catch {
      setError('Failed to load academic year. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [academicYearId]);

  useEffect(() => {
    load();
  }, [load]);

  const isEditable = isAdmin && year?.status !== 'Completed';

  if (isLoading) {
    return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;
  }

  if (error || !year) {
    return (
      <div className="max-w-7xl mx-auto">
        <Alert variant="error" message={error ?? 'Academic year not found'} />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <Link href="/academic-years" className="text-sm text-text-muted hover:text-primary transition-colors">
            ← Academic Years
          </Link>
          <div className="flex items-center gap-3 mt-1">
            <h1 className="text-2xl font-bold text-text-primary">{year.yearName}</h1>
            <span className={`text-sm font-medium px-2.5 py-0.5 rounded-full ${STATUS_BADGE[year.status]}`}>
              {year.status}
            </span>
          </div>
          <p className="text-sm text-text-secondary mt-1">
            {new Date(year.startDate).toLocaleDateString()} — {new Date(year.endDate).toLocaleDateString()}
          </p>
        </div>
        {isAdmin && year.status === 'Planned' && (
          <button
            type="button"
            onClick={() => setShowActivate(true)}
            className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 transition-colors"
          >
            Activate Year
          </button>
        )}
      </div>

      {/* Read-only banner for Completed years */}
      {year.status === 'Completed' && (
        <div className="rounded-lg bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-700">
          This academic year is completed — view only.
        </div>
      )}

      {/* Terms section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-text-primary">Terms</h2>
          {isEditable && (
            <button
              type="button"
              onClick={() => { setEditTerm(null); setShowTermForm(true); }}
              className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
            >
              + Add Term
            </button>
          )}
        </div>

        <TermList
          terms={year.terms}
          isEditable={!!isEditable}
          onEdit={(t) => { setEditTerm(t); setShowTermForm(true); }}
          onDelete={(t) => setDeleteTerm(t)}
        />
      </div>

      {showTermForm && (
        <TermForm
          academicYearId={academicYearId}
          term={editTerm ?? undefined}
          onSuccess={() => { setShowTermForm(false); setEditTerm(null); load(); }}
          onClose={() => { setShowTermForm(false); setEditTerm(null); }}
        />
      )}

      {deleteTerm && (
        <DeleteTermModal
          academicYearId={academicYearId}
          term={deleteTerm}
          onSuccess={() => { setDeleteTerm(null); load(); }}
          onClose={() => setDeleteTerm(null)}
        />
      )}

      {showActivate && (
        <ActivateYearModal
          year={year}
          onSuccess={() => { setShowActivate(false); load(); }}
          onClose={() => setShowActivate(false)}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 5: Run typecheck**

```bash
cd frontend && pnpm tsc --noEmit
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/app/\(dashboard\)/academic-years/\[id\]/
git commit -m "feat(frontend): academic year detail page with term CRUD"
```

---

## Chunk 7: Grade Level Read-only Integration

Add status-aware read-only enforcement to both grade level pages.

**Files:**
- Modify: `frontend/src/app/(dashboard)/grade-levels/page.tsx`
- Modify: `frontend/src/app/(dashboard)/grade-levels/[id]/page.tsx`

---

- [ ] **Step 1: Modify `frontend/src/app/(dashboard)/grade-levels/page.tsx`**

After the line that populates `academicYears` state (inside `load`), derive whether the selected year is read-only. The `AcademicYear` type from `@/types/gradeLevel` now has `status`.

Find the `load` callback. After `setAcademicYears(years)`, the code does:
```ts
if (!yearId) {
  const current = years.find((y) => y.isCurrent);
  if (current) setYear(current.academicYearId);
}
```

Add a `selectedYear` derived value in the component body (not inside `load`):

After the `const selectedYearId = ...` line, add:
```ts
const selectedYear = academicYears.find((y) => y.academicYearId === selectedYearId) ?? null;
const isReadOnly = selectedYear !== null && selectedYear.status !== 'Active';
```

Then update the `isAdmin && (...)` button at line 102 to also check `!isReadOnly`:
```tsx
{isAdmin && !isReadOnly && (
  <button
    type="button"
    onClick={() => { setEditTarget(null); setShowForm(true); }}
    className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
  >
    + Add Grade Level
  </button>
)}
```

Add a read-only banner after the year selector and before the error alert. Insert it after `</div>` (closing the header `flex` div) and before `{error && ...}`:

```tsx
{isReadOnly && selectedYear && (
  <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700">
    Viewing {selectedYear.yearName} — this year is read-only. Select the active year to make changes.
  </div>
)}
```

Update `GradeLevelCard` props — pass `isAdmin={isAdmin && !isReadOnly}` to suppress Edit/Delete on cards:
```tsx
<GradeLevelCard
  key={gl.gradeLevelId}
  gradeLevel={gl}
  selectedYearId={selectedYearId}
  isAdmin={isAdmin && !isReadOnly}
  onEdit={(g) => { setEditTarget(g); setShowForm(true); }}
  onDelete={(g) => setDeleteTarget(g)}
/>
```

- [ ] **Step 2: Modify `frontend/src/app/(dashboard)/grade-levels/[id]/page.tsx`**

The detail page already resolves the selected year. After `setAcademicYears(years)`, find the selected year and check status.

Add after the state declarations near the top:
```ts
const selectedYear = academicYears.find((y) => y.academicYearId === selectedYearId) ?? null;
const isReadOnly = selectedYear !== null && selectedYear.status !== 'Active';
```

Update the "Add Section" button condition at line 164 from `{isAdmin && selectedYearId && (` to:
```tsx
{isAdmin && selectedYearId && !isReadOnly && (
  <button ...>+ Add Section</button>
)}
```

Add the read-only banner below the year selector `</select>` closing div, before the sections content:
```tsx
{isReadOnly && selectedYear && (
  <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700">
    Viewing {selectedYear.yearName} — this year is read-only.
  </div>
)}
```

Pass `isAdmin={isAdmin && !isReadOnly}` to `SectionList` to suppress edit/delete/assign controls:
```tsx
<SectionList
  gradeLevelId={gradeLevelId}
  academicYearId={selectedYearId}
  sections={sections}
  isAdmin={isAdmin && !isReadOnly}
  onEditSection={(s) => { setEditSection(s); setShowSectionForm(true); }}
  onDeleteSection={(s) => { setDeleteSection(s); setDeleteError(null); }}
  onRefresh={refreshSections}
/>
```

Also suppress the section form modal for read-only — change the condition from `{showSectionForm && selectedYearId && (` to:
```tsx
{showSectionForm && selectedYearId && !isReadOnly && (
```

- [ ] **Step 3: Run typecheck**

```bash
cd frontend && pnpm tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Run all backend tests to confirm nothing regressed**

```bash
cd backend && pnpm test
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/app/\(dashboard\)/grade-levels/page.tsx frontend/src/app/\(dashboard\)/grade-levels/\[id\]/page.tsx
git commit -m "feat(frontend): grade levels read-only enforcement for non-Active academic years"
```

---

## Final Verification

- [ ] **Start the dev server and navigate to `/academic-years`**

```bash
cd frontend && pnpm dev
```

Verify:
- The sidebar shows "Academic Years" link
- The list page loads and shows a card grid
- Creating a new year creates it with status `Planned`
- Activating a year changes its status to `Active`
- Delete is only available for `Planned` years
- The detail page shows terms and allows add/edit/delete for `Active`/`Planned` years
- Completed years show read-only banner

- [ ] **Navigate to `/grade-levels` and select a Completed year**

Verify:
- Read-only banner appears
- Add Grade Level button is hidden
- Edit/Delete buttons are hidden on cards

- [ ] **Final commit tag (if all good)**

```bash
git add -p  # review any unstaged changes
git commit -m "feat: academic year management — complete feature"
```
