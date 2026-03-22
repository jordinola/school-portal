# Schedule Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the visual weekly schedule builder, school-level recess configuration, and the enrollment batch process that activates when an academic year goes live.

**Architecture:** `ScheduleSlot` is a child of `Class` (one per weekday per class). Conflict validation runs in the service layer before every write. The enrollment batch runs inside the same `$transaction` as academic year activation, ensuring atomicity.

**Tech Stack:** Prisma 7 + PostgreSQL, Express 5, TypeScript strict, Jest + ts-jest, Next.js 16 App Router, Tailwind CSS v4, i18next

**Depends on:** None — start here before the Class/Sessions plan.

---

## File Map

### Backend — new files
- `backend/src/services/scheduleSlot.service.ts` — conflict checks + CRUD for ScheduleSlot
- `backend/src/controllers/scheduleSlot.controller.ts`
- `backend/src/__tests__/scheduleSlot.test.ts`

### Backend — modified files
- `backend/prisma/schema.prisma` — DayOfWeek enum, ScheduleSlot model, SchoolLevel recess fields, Class flat-field removal
- `backend/src/__tests__/setup.ts` — add `scheduleSlot` + expand `class` mock
- `backend/src/services/schoolLevel.service.ts` — add recess to UpdateSchoolLevelInput + update()
- `backend/src/__tests__/schoolLevel.test.ts` — add recess update test
- `backend/src/services/class.service.ts` — remove flat fields from inputs, add enrollment guard on delete
- `backend/src/__tests__/class.test.ts` — add deletion guard test
- `backend/src/services/academicYear.service.ts` — add activatePreflight(), rewrite activate() with enrollment batch
- `backend/src/controllers/academicYear.controller.ts` — add getActivatePreflight()
- `backend/src/routes/academicYear.routes.ts` — PATCH→POST activate, add GET preflight
- `backend/src/controllers/section.controller.ts` — add syncEnrollments()
- `backend/src/services/section.service.ts` — add syncEnrollments()
- `backend/src/routes/section.routes.ts` — add POST /:id/sync-enrollments
- `backend/src/routes/class.routes.ts` — add slot sub-routes + GET /sections/:sectionId/schedule
- `backend/src/routes/section.routes.ts` — add GET /:id/schedule

### Frontend — new files
- `frontend/public/locales/en/schedule.json`
- `frontend/public/locales/es/schedule.json`
- `frontend/public/locales/fr/schedule.json`
- `frontend/public/locales/en/schoolLevels.json`
- `frontend/public/locales/es/schoolLevels.json`
- `frontend/public/locales/fr/schoolLevels.json`
- `frontend/public/locales/en/academicYears.json`
- `frontend/public/locales/es/academicYears.json`
- `frontend/public/locales/fr/academicYears.json`
- `frontend/src/types/scheduleSlot.ts`
- `frontend/src/app/(dashboard)/settings/SchoolLevelsTab.tsx`
- `frontend/src/app/(dashboard)/schedule/page.tsx`
- `frontend/src/app/(dashboard)/schedule/ScheduleGrid.tsx`
- `frontend/src/app/(dashboard)/schedule/SlotModal.tsx`
- `frontend/src/app/(dashboard)/schedule/ComparePanel.tsx`

### Frontend — modified files
- `frontend/public/locales/en/settings.json` — add schoolLevels tab key
- `frontend/public/locales/es/settings.json`
- `frontend/public/locales/fr/settings.json`
- `frontend/public/locales/en/sections.json` (create if absent) — sync enrollments keys
- `frontend/public/locales/es/sections.json`
- `frontend/public/locales/fr/sections.json`
- `frontend/src/types/gradeLevel.ts` — add recessStartTime/recessEndTime to SchoolLevel shape
- `frontend/src/app/(dashboard)/settings/page.tsx` — add School Levels tab (admin-only)
- `frontend/src/app/(dashboard)/academic-years/ActivateYearModal.tsx` — full rewrite with preflight
- `frontend/src/app/(dashboard)/academic-years/[id]/page.tsx` — add Sync Enrollments button on sections

---

## Task 1: Prisma schema — schedule phase

**Files:**
- Modify: `backend/prisma/schema.prisma`

- [ ] **Step 1: Add DayOfWeek enum and recess fields to SchoolLevel**

In `schema.prisma`, after the existing enums block, add:

```prisma
enum DayOfWeek {
  Monday
  Tuesday
  Wednesday
  Thursday
  Friday
}
```

In the `SchoolLevel` model, add two fields before `@@map`:

```prisma
  recessStartTime String? @map("recess_start_time") @db.VarChar(5)
  recessEndTime   String? @map("recess_end_time")   @db.VarChar(5)
```

- [ ] **Step 2: Modify the Class model — remove flat schedule fields, make sectionId non-nullable**

Remove from `Class`:
```prisma
  roomNumber   String? @map("room_number") @db.VarChar(20)
  scheduleDays String? @map("schedule_days") @db.VarChar(50)
  startTime    String? @map("start_time")
  endTime      String? @map("end_time")
```

Change `sectionId Int?` → `sectionId Int`.

Change the section relation from:
```prisma
  section Section? @relation(fields: [sectionId], references: [sectionId], onDelete: SetNull)
```
to:
```prisma
  section Section  @relation(fields: [sectionId], references: [sectionId], onDelete: Restrict)
```

Add back-relation for ScheduleSlot (next step) to Class:
```prisma
  scheduleSlots ScheduleSlot[]
```

- [ ] **Step 3: Add ScheduleSlot model**

After the `Class` model block:

```prisma
model ScheduleSlot {
  scheduleSlotId Int       @id @default(autoincrement()) @map("schedule_slot_id")
  classId        Int       @map("class_id")
  dayOfWeek      DayOfWeek @map("day_of_week")
  startTime      String    @map("start_time") @db.VarChar(5)
  endTime        String    @map("end_time")   @db.VarChar(5)
  roomNumber     String?   @map("room_number") @db.VarChar(20)
  createdAt      DateTime  @default(now()) @map("created_at")
  updatedAt      DateTime  @updatedAt @map("updated_at")

  class Class @relation(fields: [classId], references: [classId], onDelete: Cascade)

  @@unique([classId, dayOfWeek])
  @@map("schedule_slots")
}
```

> **Cross-plan note:** The `sessions ClassSession[]` back-relation is intentionally absent here — Prisma cannot reference a model that does not exist yet. The Class Sessions plan Task 1 Step 1 adds `ClassSession` and simultaneously adds `sessions ClassSession[]` to `ScheduleSlot` in the same migration. Do not add the back-relation to this plan's migration.

- [ ] **Step 4: Generate and apply the migration**

```bash
cd backend && npx prisma migrate dev --name schedule_slots_and_recess
```

Review the generated SQL before confirming. Watch for: a new `DayOfWeek` PostgreSQL enum, the `schedule_slots` table, and the two recess columns on `school_levels`. The `classes` table will drop `room_number`, `schedule_days`, `start_time`, `end_time` and change `section_id` to NOT NULL — make sure no existing rows violate this constraint in dev DB before applying.

- [ ] **Step 5: Regenerate Prisma client**

```bash
cd backend && npx prisma generate
```

Expected: no errors. TypeScript now has `DayOfWeek` enum and `prisma.scheduleSlot` available.

- [ ] **Step 6: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations/
git commit -m "feat(db): add ScheduleSlot, DayOfWeek enum, recess fields to SchoolLevel, clean Class model"
```

---

## Task 2: Expand test mock setup

**Files:**
- Modify: `backend/src/__tests__/setup.ts`

- [ ] **Step 1: Add scheduleSlot mock and expand class mock**

In `setup.ts`, inside the `prisma:` object, after the `class:` block:

```ts
    scheduleSlot: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
```

Replace the existing minimal `class:` block with:

```ts
    class: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
```

Also expand `enrollment:` to add `upsert` and `updateMany`:

```ts
    enrollment: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
```

- [ ] **Step 2: Verify mocks compile**

```bash
cd backend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add backend/src/__tests__/setup.ts
git commit -m "test: expand Prisma mock setup for scheduleSlot, class, enrollment"
```

---

## Task 3: SchoolLevel backend — recess fields

**Files:**
- Modify: `backend/src/services/schoolLevel.service.ts`
- Modify: `backend/src/__tests__/schoolLevel.test.ts`

- [ ] **Step 1: Write the failing test**

In `schoolLevel.test.ts`, add inside `describe('update', ...)`:

```ts
it('should update recessStartTime and recessEndTime', async () => {
  const updated = {
    schoolLevelId: 1,
    type: 'Primary',
    name: 'Primary',
    description: null,
    recessStartTime: '10:00',
    recessEndTime: '10:30',
  };
  (prisma.schoolLevel.update as jest.Mock).mockResolvedValue(updated);

  const result = await schoolLevelService.update(1, {
    recessStartTime: '10:00',
    recessEndTime: '10:30',
  });

  expect(result).toEqual(updated);
  expect(prisma.schoolLevel.update).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({ recessStartTime: '10:00', recessEndTime: '10:30' }),
    })
  );
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
cd backend && pnpm test -- --testPathPattern=schoolLevel
```

Expected: FAIL — `recessStartTime` is not passed through.

- [ ] **Step 3: Update the service**

In `schoolLevel.service.ts`, extend `UpdateSchoolLevelInput`:

```ts
export interface UpdateSchoolLevelInput {
  name?: string;
  description?: string;
  recessStartTime?: string | null;
  recessEndTime?: string | null;
}
```

Update the `update()` function body:

```ts
export async function update(id: number, data: UpdateSchoolLevelInput) {
  return prisma.schoolLevel.update({
    where: { schoolLevelId: id },
    data: {
      name: data.name,
      description: data.description,
      recessStartTime: data.recessStartTime,
      recessEndTime: data.recessEndTime,
    },
    include: schoolLevelInclude,
  });
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
cd backend && pnpm test -- --testPathPattern=schoolLevel
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/schoolLevel.service.ts backend/src/__tests__/schoolLevel.test.ts
git commit -m "feat(backend): add recessStartTime/recessEndTime to SchoolLevel update"
```

---

## Task 4: Class backend — remove flat fields and add deletion guard

**Files:**
- Modify: `backend/src/services/class.service.ts`
- Modify: `backend/src/__tests__/class.test.ts`

- [ ] **Step 1: Write the failing deletion guard test**

Read `backend/src/__tests__/class.test.ts` first to understand the existing pattern, then add:

```ts
describe('remove', () => {
  it('should reject deletion when enrollments exist', async () => {
    (prisma.class.findUnique as jest.Mock).mockResolvedValue({ classId: 1 });
    (prisma.enrollment.count as jest.Mock).mockResolvedValue(3);

    await expect(classService.remove(1)).rejects.toMatchObject({ statusCode: 422 });
  });

  it('should delete when no enrollments exist', async () => {
    (prisma.class.findUnique as jest.Mock).mockResolvedValue({ classId: 1 });
    (prisma.enrollment.count as jest.Mock).mockResolvedValue(0);
    (prisma.class.delete as jest.Mock).mockResolvedValue({ classId: 1 });

    await expect(classService.remove(1)).resolves.toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
cd backend && pnpm test -- --testPathPattern=class
```

- [ ] **Step 3: Update the class service**

Read `backend/src/services/class.service.ts`. Remove `scheduleDays`, `startTime`, `endTime`, `roomNumber` from `CreateClassInput` and `UpdateClassInput` interfaces. Remove them from the `data:` objects passed to `prisma.class.create()` and `prisma.class.update()`.

**Replace** the existing `remove()` function (do not add a second one — TypeScript will error on the duplicate function name) with the guarded version:

```ts
export async function remove(id: number) {
  const cls = await prisma.class.findUnique({ where: { classId: id } });
  if (!cls) throw makeError('Class not found', 404);

  const enrollmentCount = await prisma.enrollment.count({ where: { classId: id } });
  if (enrollmentCount > 0) {
    throw makeError(
      `Cannot delete class: ${enrollmentCount} enrollment record(s) exist. Contact support to archive this class.`,
      422
    );
  }

  return prisma.class.delete({ where: { classId: id } });
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
cd backend && pnpm test -- --testPathPattern=class
```

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/class.service.ts backend/src/__tests__/class.test.ts
git commit -m "feat(backend): remove flat schedule fields from Class, add enrollment guard on delete"
```

---

## Task 5: ScheduleSlot backend

**Files:**
- Create: `backend/src/services/scheduleSlot.service.ts`
- Create: `backend/src/controllers/scheduleSlot.controller.ts`
- Create: `backend/src/__tests__/scheduleSlot.test.ts`
- Modify: `backend/src/routes/class.routes.ts`
- Modify: `backend/src/routes/section.routes.ts`

- [ ] **Step 1: Write the failing tests**

Create `backend/src/__tests__/scheduleSlot.test.ts`:

```ts
import { prisma } from '../lib/prisma';
import * as slotService from '../services/scheduleSlot.service';

const mockClass = {
  classId: 1,
  termId: 10,
  teacherId: 5,
  sectionId: 3,
  section: { gradeLevel: { schoolLevel: { recessStartTime: '10:00', recessEndTime: '10:30' } } },
};

describe('ScheduleSlot Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('createSlot', () => {
    it('should create a slot when no conflicts exist', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.scheduleSlot.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.scheduleSlot.create as jest.Mock).mockResolvedValue({ scheduleSlotId: 1 });

      const result = await slotService.createSlot(1, {
        dayOfWeek: 'Monday',
        startTime: '08:00',
        endTime: '09:00',
      });

      expect(result).toMatchObject({ scheduleSlotId: 1 });
    });

    it('should reject with 422 when slot overlaps recess', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.scheduleSlot.findMany as jest.Mock).mockResolvedValue([]);

      await expect(
        slotService.createSlot(1, { dayOfWeek: 'Monday', startTime: '09:45', endTime: '10:15' })
      ).rejects.toMatchObject({ statusCode: 422, conflictError: 'RECESS_OVERLAP' });
    });

    it('should reject with 422 on teacher conflict', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.scheduleSlot.findMany as jest.Mock).mockResolvedValue([
        {
          scheduleSlotId: 99,
          startTime: '08:00',
          endTime: '09:00',
          class: {
            teacherId: 5,
            sectionId: 99,
            termId: 10,
            course: { courseName: 'Math' },
            section: { sectionName: 'A', gradeLevel: { levelName: '3rd Grade' } },
            teacher: { user: { firstName: 'Mr', lastName: 'García' } },
          },
        },
      ]);

      await expect(
        slotService.createSlot(1, { dayOfWeek: 'Monday', startTime: '08:00', endTime: '09:00' })
      ).rejects.toMatchObject({ statusCode: 422, conflictError: 'TEACHER_CONFLICT' });
    });

    it('should reject with 422 on duplicate slot (same classId + dayOfWeek)', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.scheduleSlot.findFirst as jest.Mock).mockResolvedValue({ scheduleSlotId: 50 });
      (prisma.scheduleSlot.findMany as jest.Mock).mockResolvedValue([]);

      await expect(
        slotService.createSlot(1, { dayOfWeek: 'Monday', startTime: '11:00', endTime: '12:00' })
      ).rejects.toMatchObject({ statusCode: 422, conflictError: 'DUPLICATE_SLOT' });
    });
  });

  describe('deleteSlot', () => {
    // The session-count guard is commented out in the service until ClassSession exists.
    // This test will be activated in the Class Sessions plan Task 1 Step 5.
    it.todo('should reject with 422 when ClassSessions exist');

    it('should delete slot when no sessions exist', async () => {
      (prisma.scheduleSlot.findUnique as jest.Mock).mockResolvedValue({ scheduleSlotId: 1, classId: 1 });
      (prisma.scheduleSlot.delete as jest.Mock).mockResolvedValue({ scheduleSlotId: 1 });

      await expect(slotService.deleteSlot(1, 1)).resolves.toBeDefined();
    });
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
cd backend && pnpm test -- --testPathPattern=scheduleSlot
```

- [ ] **Step 3: Create the service**

Create `backend/src/services/scheduleSlot.service.ts`:

```ts
import { DayOfWeek, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';

interface AppError extends Error {
  statusCode: number;
  conflictError?: string;
  detail?: Record<string, unknown>;
}

function makeError(message: string, statusCode: number, conflictError?: string, detail?: Record<string, unknown>): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  if (conflictError) err.conflictError = conflictError;
  if (detail) err.detail = detail;
  return err;
}

function timesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && aEnd > bStart;
}

export interface CreateSlotInput {
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  roomNumber?: string;
}

export type UpdateSlotInput = Partial<Omit<CreateSlotInput, 'dayOfWeek'>>;

const slotWithClassInclude = {
  class: {
    include: {
      course: { select: { courseName: true } },
      section: { select: { sectionName: true, gradeLevel: { select: { levelName: true } } } },
      teacher: { select: { user: { select: { firstName: true, lastName: true } } } },
    },
  },
} satisfies Prisma.ScheduleSlotInclude;

const classWithSectionInclude = {
  section: {
    include: {
      gradeLevel: {
        include: { schoolLevel: { select: { recessStartTime: true, recessEndTime: true } } },
      },
    },
  },
} satisfies Prisma.ClassInclude;

async function checkConflicts(
  termId: number,
  teacherId: number,
  sectionId: number,
  dayOfWeek: DayOfWeek,
  startTime: string,
  endTime: string,
  recessStart: string | null,
  recessEnd: string | null,
  excludeSlotId?: number
) {
  // Recess overlap
  if (recessStart && recessEnd && timesOverlap(startTime, endTime, recessStart, recessEnd)) {
    throw makeError('Slot overlaps with recess', 422, 'RECESS_OVERLAP', {
      recessStartTime: recessStart,
      recessEndTime: recessEnd,
    });
  }

  // Fetch all slots in the same term + same day (across all classes) excluding this slot
  const sameTermDaySlots = await prisma.scheduleSlot.findMany({
    where: {
      dayOfWeek,
      NOT: excludeSlotId ? { scheduleSlotId: excludeSlotId } : undefined,
      class: { termId },
    },
    include: slotWithClassInclude,
  });

  for (const slot of sameTermDaySlots) {
    if (!timesOverlap(startTime, endTime, slot.startTime, slot.endTime)) continue;

    // Teacher conflict
    if (slot.class.teacherId === teacherId) {
      throw makeError('Teacher conflict', 422, 'TEACHER_CONFLICT', {
        teacherName: `${slot.class.teacher.user.firstName} ${slot.class.teacher.user.lastName}`,
        courseName: slot.class.course.courseName,
        gradeLevelName: slot.class.section.gradeLevel.levelName,
        sectionName: slot.class.section.sectionName,
        dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
      });
    }

    // Section conflict
    if (slot.class.sectionId === sectionId) {
      throw makeError('Section conflict', 422, 'SECTION_CONFLICT', {
        courseName: slot.class.course.courseName,
        gradeLevelName: slot.class.section.gradeLevel.levelName,
        sectionName: slot.class.section.sectionName,
        dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
      });
    }
  }
}

export async function createSlot(classId: number, data: CreateSlotInput) {
  const cls = await prisma.class.findUnique({
    where: { classId },
    include: classWithSectionInclude,
  });
  if (!cls) throw makeError('Class not found', 404);

  // Duplicate slot check (same classId + dayOfWeek)
  const existing = await prisma.scheduleSlot.findFirst({
    where: { classId, dayOfWeek: data.dayOfWeek },
  });
  if (existing) {
    throw makeError('A slot for this class on that day already exists', 422, 'DUPLICATE_SLOT', {
      dayOfWeek: data.dayOfWeek,
    });
  }

  const schoolLevel = cls.section.gradeLevel.schoolLevel;
  await checkConflicts(
    cls.termId, cls.teacherId, cls.sectionId,
    data.dayOfWeek, data.startTime, data.endTime,
    schoolLevel.recessStartTime, schoolLevel.recessEndTime
  );

  return prisma.scheduleSlot.create({
    data: { classId, ...data },
  });
}

export async function updateSlot(classId: number, slotId: number, data: UpdateSlotInput) {
  const slot = await prisma.scheduleSlot.findUnique({
    where: { scheduleSlotId: slotId },
    include: { class: { include: classWithSectionInclude } },
  });
  if (!slot || slot.classId !== classId) throw makeError('Slot not found', 404);

  const startTime = data.startTime ?? slot.startTime;
  const endTime = data.endTime ?? slot.endTime;
  const schoolLevel = slot.class.section.gradeLevel.schoolLevel;

  await checkConflicts(
    slot.class.termId, slot.class.teacherId, slot.class.sectionId,
    slot.dayOfWeek, startTime, endTime,
    schoolLevel.recessStartTime, schoolLevel.recessEndTime,
    slotId
  );

  return prisma.scheduleSlot.update({
    where: { scheduleSlotId: slotId },
    data: { startTime, endTime, roomNumber: data.roomNumber },
  });
}

export async function deleteSlot(classId: number, slotId: number) {
  const slot = await prisma.scheduleSlot.findUnique({ where: { scheduleSlotId: slotId } });
  if (!slot || slot.classId !== classId) throw makeError('Slot not found', 404);

  // Guard: reject if ClassSessions exist (classSession model added in Class Sessions plan)
  // When classSession is available in Prisma client, uncomment:
  // const sessionCount = await prisma.classSession.count({ where: { scheduleSlotId: slotId } });
  // if (sessionCount > 0) throw makeError(`Cannot delete slot: ${sessionCount} logged session(s) exist`, 422);

  return prisma.scheduleSlot.delete({ where: { scheduleSlotId: slotId } });
}

export async function findBySection(sectionId: number, termId: number) {
  return prisma.scheduleSlot.findMany({
    where: { class: { sectionId, termId } },
    include: {
      class: {
        include: {
          course: { select: { courseId: true, courseName: true } },
          teacher: { select: { teacherId: true, user: { select: { firstName: true, lastName: true } } } },
        },
      },
    },
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  });
}
```

- [ ] **Step 4: Create the controller**

Create `backend/src/controllers/scheduleSlot.controller.ts`:

```ts
import { Request, Response, NextFunction } from 'express';
import * as slotService from '../services/scheduleSlot.service';
import { DayOfWeek } from '@prisma/client';

export async function getSectionSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sectionId = parseInt(req.params['id'] as string, 10);
    const termId = parseInt(req.query['termId'] as string, 10);
    if (!termId) { res.status(400).json({ message: 'termId query param required' }); return; }
    const data = await slotService.findBySection(sectionId, termId);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function createSlot(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const data = await slotService.createSlot(classId, req.body as slotService.CreateSlotInput);
    res.status(201).json({ data });
  } catch (err: unknown) {
    const e = err as { statusCode?: number; conflictError?: string; detail?: Record<string, unknown>; message?: string };
    if (e.statusCode === 422 && e.conflictError) {
      res.status(422).json({ error: e.conflictError, message: e.message, detail: e.detail ?? {} });
      return;
    }
    next(err);
  }
}

export async function updateSlot(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const slotId = parseInt(req.params['slotId'] as string, 10);
    const data = await slotService.updateSlot(classId, slotId, req.body as slotService.UpdateSlotInput);
    res.json({ data });
  } catch (err: unknown) {
    const e = err as { statusCode?: number; conflictError?: string; detail?: Record<string, unknown>; message?: string };
    if (e.statusCode === 422 && e.conflictError) {
      res.status(422).json({ error: e.conflictError, message: e.message, detail: e.detail ?? {} });
      return;
    }
    next(err);
  }
}

export async function deleteSlot(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const slotId = parseInt(req.params['slotId'] as string, 10);
    await slotService.deleteSlot(classId, slotId);
    res.status(204).send();
  } catch (err) { next(err); }
}
```

- [ ] **Step 5: Add routes**

In `backend/src/routes/class.routes.ts`, add after existing imports:

```ts
import * as slotController from '../controllers/scheduleSlot.controller';
```

Add after existing class routes:

```ts
// Schedule slot sub-routes
router.post('/:classId/slots', authenticate, authorize('Administrator'), slotController.createSlot);
router.put('/:classId/slots/:slotId', authenticate, authorize('Administrator'), slotController.updateSlot);
router.delete('/:classId/slots/:slotId', authenticate, authorize('Administrator'), slotController.deleteSlot);
```

In `backend/src/routes/section.routes.ts`, add after existing imports:

```ts
import * as slotController from '../controllers/scheduleSlot.controller';
```

Add the schedule route **before the existing `router.get('/:id', ...)` line** — Express will match `/:id` on the literal string `"schedule"` if the specific route is not registered first:

```ts
// IMPORTANT: must appear before router.get('/:id', ...) to prevent Express matching "schedule" as :id
router.get('/:id/schedule', authenticate, slotController.getSectionSchedule);
```

- [ ] **Step 6: Run tests to confirm they pass**

```bash
cd backend && pnpm test -- --testPathPattern=scheduleSlot
```

Expected: PASS (skip the deleteSlot classSession test — mark it pending with `it.todo` until Class Sessions plan is executed).

- [ ] **Step 7: Typecheck**

```bash
cd backend && npx tsc --noEmit
```

- [ ] **Step 8: Commit**

```bash
git add backend/src/services/scheduleSlot.service.ts backend/src/controllers/scheduleSlot.controller.ts \
  backend/src/__tests__/scheduleSlot.test.ts backend/src/routes/class.routes.ts backend/src/routes/section.routes.ts
git commit -m "feat(backend): ScheduleSlot service, controller, routes with conflict validation"
```

---

## Task 6: Enrollment backend — preflight, activate, section sync

**Files:**
- Modify: `backend/src/services/academicYear.service.ts`
- Modify: `backend/src/controllers/academicYear.controller.ts`
- Modify: `backend/src/routes/academicYear.routes.ts`
- Modify: `backend/src/services/section.service.ts`
- Modify: `backend/src/controllers/section.controller.ts`
- Modify: `backend/src/routes/section.routes.ts`
- Modify: `backend/src/__tests__/academicYear.test.ts`

- [ ] **Step 1: Write failing tests**

In `backend/src/__tests__/academicYear.test.ts`, add:

```ts
describe('activatePreflight', () => {
  it('should return sections with no schedule and enrollment counts', async () => {
    (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1 });
    (prisma.section.findMany as jest.Mock).mockResolvedValue([
      { sectionId: 1, sectionName: 'A', gradeLevel: { levelName: '3rd Grade' }, classes: [] },
      { sectionId: 2, sectionName: 'B', gradeLevel: { levelName: '4th Grade' }, classes: [{ scheduleSlots: [{}] }] },
    ]);
    (prisma.studentGradeLevelHistory.count as jest.Mock).mockResolvedValue(25);

    const result = await academicYearService.activatePreflight(1);

    expect(result.sectionsWithNoSchedule).toHaveLength(1);
    expect(result.sectionsWithNoSchedule[0].sectionName).toBe('A');
    expect(result.totalSectionsToEnroll).toBe(2);
  });
});

describe('activate (with enrollment batch)', () => {
  it('should run enrollment batch in same transaction', async () => {
    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: Function) => fn(prisma));
    (prisma.academicYear.findUnique as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Planned' });
    (prisma.academicYear.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.academicYear.updateMany as jest.Mock).mockResolvedValue({});
    (prisma.academicYear.update as jest.Mock).mockResolvedValue({ academicYearId: 1, status: 'Active' });
    (prisma.section.findMany as jest.Mock).mockResolvedValue([]);

    await academicYearService.activate(1);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
cd backend && pnpm test -- --testPathPattern=academicYear
```

- [ ] **Step 3: Add activatePreflight() to academicYear.service.ts**

```ts
export interface PreflightSection {
  sectionId: number;
  sectionName: string;
  gradeLevelName: string;
}

export interface ActivatePreflightResult {
  sectionsWithNoSchedule: PreflightSection[];
  totalSectionsToEnroll: number;
  totalStudentsToEnroll: number;
}

export async function activatePreflight(id: number): Promise<ActivatePreflightResult> {
  const year = await prisma.academicYear.findUnique({ where: { academicYearId: id } });
  if (!year) throw makeError('Academic year not found', 404);

  const sections = await prisma.section.findMany({
    where: { academicYearId: id },
    include: {
      gradeLevel: { select: { levelName: true } },
      classes: { include: { scheduleSlots: { select: { scheduleSlotId: true } } } },
    },
  });

  const sectionsWithNoSchedule: PreflightSection[] = sections
    .filter((s) => s.classes.every((c) => c.scheduleSlots.length === 0))
    .map((s) => ({
      sectionId: s.sectionId,
      sectionName: s.sectionName,
      gradeLevelName: s.gradeLevel.levelName,
    }));

  const totalStudentsToEnroll = await prisma.studentGradeLevelHistory.count({
    where: { academicYearId: id, status: 'InProgress' },
  });

  return {
    sectionsWithNoSchedule,
    totalSectionsToEnroll: sections.length,
    totalStudentsToEnroll,
  };
}
```

- [ ] **Step 4: Rewrite activate() with enrollment batch**

Replace the existing `activate()` function:

```ts
export async function activate(id: number) {
  return prisma.$transaction(async (tx) => {
    const year = await tx.academicYear.findUnique({ where: { academicYearId: id } });
    if (!year) throw makeError('Academic year not found', 404);
    if (year.status !== AcademicYearStatus.Planned) throw makeError('This academic year cannot be activated', 400);
    const activeYear = await tx.academicYear.findFirst({ where: { status: AcademicYearStatus.Active } });
    if (activeYear) throw makeError('Complete the current active year before activating a new one', 409);

    await tx.academicYear.updateMany({ data: { isCurrent: false } });
    const updated = await tx.academicYear.update({
      where: { academicYearId: id },
      data: { status: AcademicYearStatus.Active, isCurrent: true },
      select: listSelect,
    });

    // Enrollment batch: for each section → term → class → InProgress student → upsert Enrollment
    const sections = await tx.section.findMany({
      where: { academicYearId: id },
      include: {
        studentHistories: {
          where: { status: 'InProgress', academicYearId: id },
          select: { studentId: true },
        },
        classes: {
          include: { term: { select: { academicYearId: true } } },
        },
      },
    });

    const today = new Date();
    const classEnrollmentCounts = new Map<number, number>();

    for (const section of sections) {
      for (const cls of section.classes) {
        if (cls.term.academicYearId !== id) continue;
        let count = 0;
        for (const { studentId } of section.studentHistories) {
          await tx.enrollment.upsert({
            where: { studentId_classId: { studentId, classId: cls.classId } },
            create: { studentId, classId: cls.classId, enrollmentDate: today, status: 'Enrolled' },
            update: { status: 'Enrolled', enrollmentDate: today },
          });
          count++;
        }
        classEnrollmentCounts.set(cls.classId, count);
      }
    }

    // Update currentEnrollment counts
    for (const [classId, count] of classEnrollmentCounts) {
      await tx.class.update({
        where: { classId },
        data: { currentEnrollment: count },
      });
    }

    return updated;
  });
}
```

- [ ] **Step 5: Add syncEnrollments() to section.service.ts**

Read `backend/src/services/section.service.ts` first, then add:

```ts
export async function syncEnrollments(sectionId: number) {
  // Section has a direct academicYearId column — no need to join the relation
  const section = await prisma.section.findUnique({
    where: { sectionId },
    include: { classes: { select: { classId: true } } },
  });
  if (!section) throw makeError('Section not found', 404);

  const histories = await prisma.studentGradeLevelHistory.findMany({
    where: { sectionId, academicYearId: section.academicYearId },
  });

  const today = new Date();
  const affected = new Set<number>();

  await prisma.$transaction(async (tx) => {
    for (const history of histories) {
      for (const cls of section.classes) {
        if (history.status === 'InProgress') {
          await tx.enrollment.upsert({
            where: { studentId_classId: { studentId: history.studentId, classId: cls.classId } },
            create: { studentId: history.studentId, classId: cls.classId, enrollmentDate: today, status: 'Enrolled' },
            update: { status: 'Enrolled' },
          });
        } else {
          await tx.enrollment.updateMany({
            where: { studentId: history.studentId, classId: cls.classId, status: 'Enrolled' },
            data: { status: 'Dropped' },
          });
        }
        affected.add(cls.classId);
      }
    }

    for (const classId of affected) {
      const count = await tx.enrollment.count({ where: { classId, status: 'Enrolled' } });
      await tx.class.update({ where: { classId }, data: { currentEnrollment: count } });
    }
  });

  return { synced: histories.length, classesUpdated: affected.size };
}
```

- [ ] **Step 6: Add controllers**

In `academicYear.controller.ts`, add before `activateAcademicYear`:

```ts
export async function getActivatePreflight(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await academicYearService.activatePreflight(id);
    res.json({ data });
  } catch (error: unknown) { next(error); }
}
```

In `section.controller.ts`, add:

```ts
export async function syncEnrollments(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await sectionService.syncEnrollments(id);
    res.json({ data });
  } catch (error: unknown) { next(error); }
}
```

- [ ] **Step 7: Update routes**

In `academicYear.routes.ts`, replace:
```ts
router.patch('/:id/activate', authenticate, authorize('Administrator'), academicYearController.activateAcademicYear);
```
with:
```ts
// IMPORTANT: /activate/preflight must come before /:id/activate to avoid route conflicts
router.get('/:id/activate/preflight', authenticate, authorize('Administrator'), academicYearController.getActivatePreflight);
router.post('/:id/activate', authenticate, authorize('Administrator'), academicYearController.activateAcademicYear);
```

In `section.routes.ts`, add:
```ts
router.post('/:id/sync-enrollments', authenticate, authorize('Administrator'), sectionController.syncEnrollments);
```

- [ ] **Step 8: Run all tests**

```bash
cd backend && pnpm test
```

Expected: all pass.

- [ ] **Step 9: Typecheck**

```bash
cd backend && npx tsc --noEmit
```

- [ ] **Step 10: Commit**

```bash
git add backend/src/services/academicYear.service.ts backend/src/controllers/academicYear.controller.ts \
  backend/src/routes/academicYear.routes.ts backend/src/services/section.service.ts \
  backend/src/controllers/section.controller.ts backend/src/routes/section.routes.ts \
  backend/src/__tests__/academicYear.test.ts
git commit -m "feat(backend): enrollment batch on activate, preflight endpoint, section sync-enrollments"
```

---

## Task 7: i18n — schedule, schoolLevels, and namespace updates

**Files:**
- Create: `frontend/public/locales/en/schedule.json`
- Create: `frontend/public/locales/es/schedule.json`
- Create: `frontend/public/locales/fr/schedule.json`
- Create: `frontend/public/locales/en/schoolLevels.json`
- Create: `frontend/public/locales/es/schoolLevels.json`
- Create: `frontend/public/locales/fr/schoolLevels.json`
- Create: `frontend/public/locales/en/academicYears.json`
- Create: `frontend/public/locales/es/academicYears.json`
- Create: `frontend/public/locales/fr/academicYears.json`
- Create: `frontend/public/locales/en/sections.json`
- Create: `frontend/public/locales/es/sections.json`
- Create: `frontend/public/locales/fr/sections.json`
- Modify: `frontend/public/locales/en/settings.json` (+ es, fr)

- [ ] **Step 1: Create schedule.json (en)**

```json
{
  "title": "Schedule Builder",
  "sectionSelector": "Section",
  "termSelector": "Term",
  "selectSection": "Select a section",
  "selectTerm": "Select a term",
  "compareToggle": "Compare",
  "comparePanel": "Comparison",
  "compareGradeLevel": "Grade Level",
  "compareSection": "Section",
  "days": {
    "Monday": "Monday",
    "Tuesday": "Tuesday",
    "Wednesday": "Wednesday",
    "Thursday": "Thursday",
    "Friday": "Friday"
  },
  "recess": "Recess",
  "slotModal": {
    "titleCreate": "Add Schedule Slot",
    "titleEdit": "Edit Schedule Slot",
    "course": "Course",
    "teacher": "Teacher",
    "day": "Day",
    "startTime": "Start Time",
    "endTime": "End Time",
    "room": "Room Number",
    "roomPlaceholder": "e.g. 201 (optional)",
    "save": "Save Slot",
    "saving": "Saving...",
    "delete": "Delete Slot",
    "confirmDelete": "Delete this slot? This cannot be undone if no sessions have been logged.",
    "cancel": "Cancel"
  },
  "errors": {
    "TEACHER_CONFLICT": "{{teacherName}} is already teaching {{courseName}} to {{gradeLevelName}} — {{sectionName}} on {{dayOfWeek}} {{startTime}}–{{endTime}}",
    "SECTION_CONFLICT": "This section already has {{courseName}} scheduled on {{dayOfWeek}} {{startTime}}–{{endTime}}",
    "RECESS_OVERLAP": "This time overlaps with recess ({{recessStartTime}}–{{recessEndTime}})",
    "DUPLICATE_SLOT": "This class already has a slot on {{dayOfWeek}}"
  }
}
```

- [ ] **Step 2: Create schedule.json (es)**

```json
{
  "title": "Constructor de Horario",
  "sectionSelector": "Sección",
  "termSelector": "Período",
  "selectSection": "Selecciona una sección",
  "selectTerm": "Selecciona un período",
  "compareToggle": "Comparar",
  "comparePanel": "Comparación",
  "compareGradeLevel": "Nivel",
  "compareSection": "Sección",
  "days": {
    "Monday": "Lunes",
    "Tuesday": "Martes",
    "Wednesday": "Miércoles",
    "Thursday": "Jueves",
    "Friday": "Viernes"
  },
  "recess": "Recreo",
  "slotModal": {
    "titleCreate": "Agregar Bloque",
    "titleEdit": "Editar Bloque",
    "course": "Materia",
    "teacher": "Docente",
    "day": "Día",
    "startTime": "Hora de inicio",
    "endTime": "Hora de fin",
    "room": "Aula",
    "roomPlaceholder": "Ej. 201 (opcional)",
    "save": "Guardar",
    "saving": "Guardando...",
    "delete": "Eliminar bloque",
    "confirmDelete": "¿Eliminar este bloque? No se puede deshacer si ya hay sesiones registradas.",
    "cancel": "Cancelar"
  },
  "errors": {
    "TEACHER_CONFLICT": "{{teacherName}} ya enseña {{courseName}} a {{gradeLevelName}} — {{sectionName}} el {{dayOfWeek}} {{startTime}}–{{endTime}}",
    "SECTION_CONFLICT": "Esta sección ya tiene {{courseName}} programado el {{dayOfWeek}} {{startTime}}–{{endTime}}",
    "RECESS_OVERLAP": "Este horario se superpone con el recreo ({{recessStartTime}}–{{recessEndTime}})",
    "DUPLICATE_SLOT": "Esta clase ya tiene un bloque el {{dayOfWeek}}"
  }
}
```

- [ ] **Step 3: Create schedule.json (fr)**

```json
{
  "title": "Constructeur d'Emploi du Temps",
  "sectionSelector": "Section",
  "termSelector": "Période",
  "selectSection": "Sélectionner une section",
  "selectTerm": "Sélectionner une période",
  "compareToggle": "Comparer",
  "comparePanel": "Comparaison",
  "compareGradeLevel": "Niveau",
  "compareSection": "Section",
  "days": {
    "Monday": "Lundi",
    "Tuesday": "Mardi",
    "Wednesday": "Mercredi",
    "Thursday": "Jeudi",
    "Friday": "Vendredi"
  },
  "recess": "Récréation",
  "slotModal": {
    "titleCreate": "Ajouter un créneau",
    "titleEdit": "Modifier le créneau",
    "course": "Matière",
    "teacher": "Enseignant",
    "day": "Jour",
    "startTime": "Heure de début",
    "endTime": "Heure de fin",
    "room": "Salle",
    "roomPlaceholder": "Ex. 201 (optionnel)",
    "save": "Enregistrer",
    "saving": "Enregistrement...",
    "delete": "Supprimer le créneau",
    "confirmDelete": "Supprimer ce créneau ? Irréversible si des séances ont été enregistrées.",
    "cancel": "Annuler"
  },
  "errors": {
    "TEACHER_CONFLICT": "{{teacherName}} enseigne déjà {{courseName}} en {{gradeLevelName}} — {{sectionName}} le {{dayOfWeek}} {{startTime}}–{{endTime}}",
    "SECTION_CONFLICT": "Cette section a déjà {{courseName}} le {{dayOfWeek}} {{startTime}}–{{endTime}}",
    "RECESS_OVERLAP": "Ce créneau chevauche la récréation ({{recessStartTime}}–{{recessEndTime}})",
    "DUPLICATE_SLOT": "Cette classe a déjà un créneau le {{dayOfWeek}}"
  }
}
```

- [ ] **Step 4: Create schoolLevels.json (en / es / fr)**

`en/schoolLevels.json`:
```json
{
  "tabLabel": "School Levels",
  "name": "Name",
  "description": "Description",
  "recessStartTime": "Recess Start",
  "recessEndTime": "Recess End",
  "recessNone": "No recess configured",
  "save": "Save",
  "saving": "Saving...",
  "saveSuccess": "School level saved",
  "saveError": "Failed to save school level"
}
```

`es/schoolLevels.json`:
```json
{
  "tabLabel": "Niveles Escolares",
  "name": "Nombre",
  "description": "Descripción",
  "recessStartTime": "Inicio del Recreo",
  "recessEndTime": "Fin del Recreo",
  "recessNone": "Sin recreo configurado",
  "save": "Guardar",
  "saving": "Guardando...",
  "saveSuccess": "Nivel guardado",
  "saveError": "Error al guardar el nivel"
}
```

`fr/schoolLevels.json`:
```json
{
  "tabLabel": "Niveaux Scolaires",
  "name": "Nom",
  "description": "Description",
  "recessStartTime": "Début de la récréation",
  "recessEndTime": "Fin de la récréation",
  "recessNone": "Aucune récréation configurée",
  "save": "Enregistrer",
  "saving": "Enregistrement...",
  "saveSuccess": "Niveau enregistré",
  "saveError": "Erreur lors de l'enregistrement"
}
```

- [ ] **Step 5: Create academicYears.json (en / es / fr)**

`en/academicYears.json`:
```json
{
  "activateModal": {
    "title": "Activate Academic Year",
    "scheduleWarningHeading": "Schedule warnings",
    "scheduleWarningBody": "The following sections have no schedule configured. Students will be enrolled but will have no timetable. You can configure schedules from the Schedule Builder.",
    "enrollmentNotice": "Activating this year will automatically enroll all students currently assigned to a section into their classes across all terms.",
    "totalSections": "{{count}} section(s) to enroll",
    "totalStudents": "{{count}} student(s) to enroll",
    "proceed": "Proceed",
    "cancel": "Cancel",
    "loading": "Checking..."
  }
}
```

`es/academicYears.json`:
```json
{
  "activateModal": {
    "title": "Activar Año Académico",
    "scheduleWarningHeading": "Advertencias de horario",
    "scheduleWarningBody": "Las siguientes secciones no tienen horario configurado. Los alumnos serán matriculados pero no tendrán horario. Puedes configurar horarios desde el Constructor.",
    "enrollmentNotice": "Al activar este año se matricularán automáticamente todos los alumnos asignados a una sección en sus clases para todos los períodos.",
    "totalSections": "{{count}} sección(es) a matricular",
    "totalStudents": "{{count}} alumno(s) a matricular",
    "proceed": "Proceder",
    "cancel": "Cancelar",
    "loading": "Verificando..."
  }
}
```

`fr/academicYears.json`:
```json
{
  "activateModal": {
    "title": "Activer l'Année Scolaire",
    "scheduleWarningHeading": "Avertissements d'emploi du temps",
    "scheduleWarningBody": "Les sections suivantes n'ont pas d'emploi du temps configuré. Les élèves seront inscrits mais n'auront pas d'horaire. Vous pouvez configurer les horaires depuis le Constructeur.",
    "enrollmentNotice": "L'activation de cette année inscrira automatiquement tous les élèves affectés à une section dans leurs classes pour toutes les périodes.",
    "totalSections": "{{count}} section(s) à inscrire",
    "totalStudents": "{{count}} élève(s) à inscrire",
    "proceed": "Procéder",
    "cancel": "Annuler",
    "loading": "Vérification..."
  }
}
```

- [ ] **Step 6: Create sections.json (en / es / fr)**

`en/sections.json`:
```json
{
  "syncEnrollments": "Sync Enrollments",
  "syncModal": {
    "title": "Sync Enrollments",
    "body": "This will add newly enrolled students and mark students who have left as Dropped. Existing grades and attendance will not be affected.",
    "confirm": "Sync",
    "cancel": "Cancel"
  },
  "syncSuccess": "Enrollments synced successfully",
  "syncError": "Failed to sync enrollments"
}
```

`es/sections.json`:
```json
{
  "syncEnrollments": "Sincronizar Matrículas",
  "syncModal": {
    "title": "Sincronizar Matrículas",
    "body": "Se agregarán los nuevos alumnos y se marcarán como Dados de Baja los que se fueron. No se afectarán calificaciones ni asistencia existentes.",
    "confirm": "Sincronizar",
    "cancel": "Cancelar"
  },
  "syncSuccess": "Matrículas sincronizadas correctamente",
  "syncError": "Error al sincronizar matrículas"
}
```

`fr/sections.json`:
```json
{
  "syncEnrollments": "Synchroniser les Inscriptions",
  "syncModal": {
    "title": "Synchroniser les Inscriptions",
    "body": "Les nouveaux élèves seront ajoutés et ceux ayant quitté seront marqués comme Abandonnés. Les notes et présences existantes ne seront pas affectées.",
    "confirm": "Synchroniser",
    "cancel": "Annuler"
  },
  "syncSuccess": "Inscriptions synchronisées avec succès",
  "syncError": "Échec de la synchronisation"
}
```

- [ ] **Step 7: Update settings.json (en / es / fr)**

In `en/settings.json`, add `"schoolLevels": "School Levels"`.
In `es/settings.json`, add `"schoolLevels": "Niveles Escolares"`.
In `fr/settings.json`, add `"schoolLevels": "Niveaux Scolaires"`.

- [ ] **Step 8: Commit**

```bash
git add frontend/public/locales/
git commit -m "feat(i18n): add schedule, schoolLevels, academicYears, sections namespaces (en/es/fr)"
```

---

## Task 8: Frontend types — ScheduleSlot and SchoolLevel updates

**Files:**
- Create: `frontend/src/types/scheduleSlot.ts`
- Modify: `frontend/src/types/gradeLevel.ts`

- [ ] **Step 1: Create scheduleSlot.ts**

```ts
export type DayOfWeek = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday';

export interface ScheduleSlot {
  scheduleSlotId: number;
  classId: number;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  roomNumber: string | null;
  class: {
    classId: number;
    course: { courseId: number; courseName: string };
    teacher: { teacherId: number; user: { firstName: string; lastName: string } };
  };
}

export interface CreateSlotForm {
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  roomNumber?: string;
}

export interface SlotConflictError {
  error: 'TEACHER_CONFLICT' | 'SECTION_CONFLICT' | 'RECESS_OVERLAP' | 'DUPLICATE_SLOT';
  message: string;
  detail: Record<string, string>;
}

export interface ActivatePreflightResult {
  sectionsWithNoSchedule: Array<{
    sectionId: number;
    sectionName: string;
    gradeLevelName: string;
  }>;
  totalSectionsToEnroll: number;
  totalStudentsToEnroll: number;
}
```

- [ ] **Step 2: Update gradeLevel.ts — add recess fields to SchoolLevel shape**

In `frontend/src/types/gradeLevel.ts`, update `GradeLevelSchoolLevel`:

```ts
export interface GradeLevelSchoolLevel {
  schoolLevelId: number;
  name: string;
  type: string;
  recessStartTime: string | null;
  recessEndTime: string | null;
}
```

- [ ] **Step 3: Typecheck frontend**

```bash
cd frontend && npx tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/types/scheduleSlot.ts frontend/src/types/gradeLevel.ts
git commit -m "feat(frontend): add ScheduleSlot types, recess fields to SchoolLevel type"
```

---

## Task 9: Frontend — Settings School Levels tab

**Files:**
- Create: `frontend/src/app/(dashboard)/settings/SchoolLevelsTab.tsx`
- Modify: `frontend/src/app/(dashboard)/settings/page.tsx`

- [ ] **Step 1: Create SchoolLevelsTab.tsx**

```tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';

interface SchoolLevel {
  schoolLevelId: number;
  type: string;
  name: string;
  description: string | null;
  recessStartTime: string | null;
  recessEndTime: string | null;
}

interface LevelCardProps {
  level: SchoolLevel;
}

function LevelCard({ level }: LevelCardProps) {
  const { t } = useTranslation('schoolLevels');
  const [form, setForm] = useState({
    name: level.name,
    description: level.description ?? '',
    recessStartTime: level.recessStartTime ?? '',
    recessEndTime: level.recessEndTime ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setMessage(null);
    try {
      await apiClient.patch(`/school-levels/${level.schoolLevelId}`, {
        name: form.name,
        description: form.description || null,
        recessStartTime: form.recessStartTime || null,
        recessEndTime: form.recessEndTime || null,
      });
      setMessage({ type: 'success', text: t('saveSuccess') });
    } catch {
      setMessage({ type: 'error', text: t('saveError') });
    } finally {
      setSaving(false);
    }
  }, [form, level.schoolLevelId, t]);

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-6 space-y-4">
      <h3 className="font-semibold text-gray-900">{level.type}</h3>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('name')}</label>
        <input
          type="text"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('description')}</label>
        <textarea
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          rows={2}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('recessStartTime')}</label>
          <input
            type="time"
            value={form.recessStartTime}
            onChange={(e) => setForm((f) => ({ ...f, recessStartTime: e.target.value }))}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('recessEndTime')}</label>
          <input
            type="time"
            value={form.recessEndTime}
            onChange={(e) => setForm((f) => ({ ...f, recessEndTime: e.target.value }))}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {message && (
        <p className={`text-sm ${message.type === 'success' ? 'text-green-600' : 'text-red-600'}`}>
          {message.text}
        </p>
      )}

      <button
        onClick={handleSave}
        disabled={saving}
        className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {saving ? t('saving') : t('save')}
      </button>
    </div>
  );
}

export default function SchoolLevelsTab() {
  const [levels, setLevels] = useState<SchoolLevel[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get('/school-levels').then((res) => {
      setLevels(res.data.data);
      setLoading(false);
    });
  }, []);

  if (loading) return <div className="py-8 text-center text-gray-500">Loading...</div>;

  return (
    <div className="space-y-4">
      {levels.map((level) => (
        <LevelCard key={level.schoolLevelId} level={level} />
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Update settings/page.tsx**

Read `frontend/src/app/(dashboard)/settings/page.tsx`. Find the tabs array/state. Add a new tab entry `'schoolLevels'` visible only when `isAdmin` (the page already has an admin check pattern — follow it). Import `SchoolLevelsTab` and render it when the active tab is `'schoolLevels'`.

The tab button:
```tsx
{isAdmin && (
  <button
    onClick={() => setActiveTab('schoolLevels')}
    className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
      activeTab === 'schoolLevels'
        ? 'border-blue-600 text-blue-600'
        : 'border-transparent text-gray-500 hover:text-gray-700'
    }`}
  >
    {t('settings:schoolLevels')}
  </button>
)}
```

The tab content:
```tsx
{activeTab === 'schoolLevels' && isAdmin && <SchoolLevelsTab />}
```

- [ ] **Step 3: Typecheck**

```bash
cd frontend && npx tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/app/(dashboard)/settings/
git commit -m "feat(frontend): add School Levels tab to Settings (admin-only)"
```

---

## Task 10: Frontend — rewrite ActivateYearModal with preflight

**Files:**
- Modify: `frontend/src/app/(dashboard)/academic-years/ActivateYearModal.tsx`

- [ ] **Step 1: Read the current modal**

```
Read: frontend/src/app/(dashboard)/academic-years/ActivateYearModal.tsx
```

Note the current props interface and how it's called from the parent. Keep the same prop shape so the parent doesn't need changes.

- [ ] **Step 2: Rewrite the modal**

Replace the entire file content:

```tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import type { ActivatePreflightResult } from '@/types/scheduleSlot';

interface Props {
  yearId: number;
  yearName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ActivateYearModal({ yearId, yearName, isOpen, onClose, onSuccess }: Props) {
  const { t } = useTranslation('academicYears');
  const [preflight, setPreflight] = useState<ActivatePreflightResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [activating, setActivating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setError(null);
    setPreflight(null);
    apiClient
      .get<{ data: ActivatePreflightResult }>(`/academic-years/${yearId}/activate/preflight`)
      .then((res) => setPreflight(res.data.data))
      .catch(() => setError('Failed to load activation details'))
      .finally(() => setLoading(false));
  }, [isOpen, yearId]);

  const handleActivate = useCallback(async () => {
    setActivating(true);
    setError(null);
    try {
      await apiClient.post(`/academic-years/${yearId}/activate`);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg ?? 'Activation failed');
    } finally {
      setActivating(false);
    }
  }, [yearId, onSuccess, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          {t('activateModal.title')} — {yearName}
        </h2>

        {loading && (
          <p className="text-sm text-gray-500">{t('activateModal.loading')}</p>
        )}

        {!loading && preflight && (
          <div className="space-y-4">
            {preflight.sectionsWithNoSchedule.length > 0 && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-semibold text-amber-800 mb-2">
                  ⚠ {t('activateModal.scheduleWarningHeading')}
                </p>
                <p className="text-sm text-amber-700 mb-2">
                  {t('activateModal.scheduleWarningBody')}
                </p>
                <ul className="list-disc list-inside text-sm text-amber-800 space-y-1">
                  {preflight.sectionsWithNoSchedule.map((s) => (
                    <li key={s.sectionId}>
                      {s.gradeLevelName} — {s.sectionName}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-md border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
              <p>{t('activateModal.enrollmentNotice')}</p>
              <p className="mt-2 font-medium">
                {t('activateModal.totalSections', { count: preflight.totalSectionsToEnroll })} ·{' '}
                {t('activateModal.totalStudents', { count: preflight.totalStudentsToEnroll })}
              </p>
            </div>
          </div>
        )}

        {error && (
          <p className="mt-3 text-sm text-red-600">{error}</p>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            {t('activateModal.cancel')}
          </button>
          <button
            onClick={handleActivate}
            disabled={loading || activating || !!error}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {activating ? '...' : t('activateModal.proceed')}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Typecheck**

```bash
cd frontend && npx tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/app/(dashboard)/academic-years/ActivateYearModal.tsx
git commit -m "feat(frontend): rewrite ActivateYearModal with preflight check and enrollment notice"
```

---

## Task 11: Frontend — Section sync enrollments button

**Files:**
- Modify: `frontend/src/app/(dashboard)/academic-years/[id]/page.tsx` (or wherever the section detail renders)

- [ ] **Step 1: Read the section detail area**

Read `frontend/src/app/(dashboard)/academic-years/[id]/page.tsx` to find where sections are rendered and confirm how `isAdmin` is checked.

- [ ] **Step 2: Add the sync button and confirmation modal**

In the section list area, for each section row, add (admin-only):

```tsx
{isAdmin && (
  <SyncEnrollmentsButton sectionId={section.sectionId} sectionName={section.sectionName} />
)}
```

Create the inline component at the top of the file (or extract to a sibling file if the page is large):

```tsx
function SyncEnrollmentsButton({ sectionId, sectionName }: { sectionId: number; sectionName: string }) {
  const { t } = useTranslation('sections');
  const [showModal, setShowModal] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const handleSync = useCallback(async () => {
    setSyncing(true);
    setResult(null);
    try {
      await apiClient.post(`/sections/${sectionId}/sync-enrollments`);
      setResult(t('syncSuccess'));
      setShowModal(false);
    } catch {
      setResult(t('syncError'));
    } finally {
      setSyncing(false);
    }
  }, [sectionId, t]);

  return (
    <>
      <button
        onClick={() => setShowModal(true)}
        className="rounded border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
      >
        {t('syncEnrollments')}
      </button>

      {result && <span className="ml-2 text-xs text-green-600">{result}</span>}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="font-semibold mb-2">{t('syncModal.title')} — {sectionName}</h3>
            <p className="text-sm text-gray-600 mb-4">{t('syncModal.body')}</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowModal(false)} className="text-sm text-gray-600 hover:underline">
                {t('syncModal.cancel')}
              </button>
              <button
                onClick={handleSync}
                disabled={syncing}
                className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {syncing ? '...' : t('syncModal.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
```

- [ ] **Step 3: Typecheck**

```bash
cd frontend && npx tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/app/(dashboard)/academic-years/
git commit -m "feat(frontend): add Sync Enrollments button to section rows"
```

---

## Task 12: Frontend — Schedule builder page

**Files:**
- Create: `frontend/src/app/(dashboard)/schedule/page.tsx`
- Create: `frontend/src/app/(dashboard)/schedule/ScheduleGrid.tsx`
- Create: `frontend/src/app/(dashboard)/schedule/SlotModal.tsx`
- Create: `frontend/src/app/(dashboard)/schedule/ComparePanel.tsx`

- [ ] **Step 1: Create SlotModal.tsx**

```tsx
'use client';

import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import type { CreateSlotForm, DayOfWeek, SlotConflictError } from '@/types/scheduleSlot';

// Design note: The modal operates on an existing Class (classId is required before opening).
// A Class already encapsulates Course + Teacher + Section + Term as a single course assignment.
// The modal's job is only to define the day/time/room for that class's schedule slot.
// If the admin needs to assign a different course or teacher, they must create a new Class first
// via POST /classes (course assignment), then add slots to it. This matches the spec's two-step
// flow: create Class → add ScheduleSlots to it.

interface Props {
  classId: number;
  prefillDay: DayOfWeek;
  prefillStart: string;
  onSuccess: () => void;
  onClose: () => void;
}

export default function SlotModal({ classId, prefillDay, prefillStart, onSuccess, onClose }: Props) {
  const { t } = useTranslation('schedule');
  const [form, setForm] = useState<CreateSlotForm>({
    dayOfWeek: prefillDay,
    startTime: prefillStart,
    endTime: '',
    roomNumber: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      await apiClient.post(`/classes/${classId}/slots`, form);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const e = err as { response?: { data?: SlotConflictError } };
      const data = e?.response?.data;
      if (data?.error) {
        setError(t(`errors.${data.error}`, data.detail ?? {}));
      } else {
        setError('Failed to save slot');
      }
    } finally {
      setSaving(false);
    }
  }, [classId, form, onSuccess, onClose, t]);

  const days: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl space-y-4">
        <h2 className="text-base font-semibold">{t('slotModal.titleCreate')}</h2>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('slotModal.day')}</label>
          <select
            value={form.dayOfWeek}
            onChange={(e) => setForm((f) => ({ ...f, dayOfWeek: e.target.value as DayOfWeek }))}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          >
            {days.map((d) => <option key={d} value={d}>{t(`days.${d}`)}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('slotModal.startTime')}</label>
            <input type="time" value={form.startTime}
              onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('slotModal.endTime')}</label>
            <input type="time" value={form.endTime}
              onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm" />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('slotModal.room')}</label>
          <input type="text" value={form.roomNumber ?? ''} placeholder={t('slotModal.roomPlaceholder')}
            onChange={(e) => setForm((f) => ({ ...f, roomNumber: e.target.value }))}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm" />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="text-sm text-gray-600 hover:underline">{t('slotModal.cancel')}</button>
          <button onClick={handleSave} disabled={saving}
            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
            {saving ? t('slotModal.saving') : t('slotModal.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create ScheduleGrid.tsx**

```tsx
'use client';

import { useTranslation } from 'react-i18next';
import type { ScheduleSlot, DayOfWeek } from '@/types/scheduleSlot';

const GRID_START = 7;   // 07:00
const GRID_END = 15;    // 15:00
const PX_PER_HOUR = 60; // 60px per hour

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTop(minutes: number): number {
  return ((minutes - GRID_START * 60) / 60) * PX_PER_HOUR;
}

function minutesToHeight(start: string, end: string): number {
  return ((timeToMinutes(end) - timeToMinutes(start)) / 60) * PX_PER_HOUR;
}

const DAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const HOURS = Array.from({ length: GRID_END - GRID_START }, (_, i) => GRID_START + i);

interface Props {
  slots: ScheduleSlot[];
  recessStart: string | null;
  recessEnd: string | null;
  readOnly?: boolean;
  onCellClick?: (day: DayOfWeek, time: string) => void;
  onSlotClick?: (slot: ScheduleSlot) => void;
}

export default function ScheduleGrid({ slots, recessStart, recessEnd, readOnly, onCellClick, onSlotClick }: Props) {
  const { t } = useTranslation('schedule');
  const gridHeight = (GRID_END - GRID_START) * PX_PER_HOUR;

  const slotsByDay = new Map<DayOfWeek, ScheduleSlot[]>();
  for (const day of DAYS) slotsByDay.set(day, []);
  for (const slot of slots) slotsByDay.get(slot.dayOfWeek)?.push(slot);

  const recessTop = recessStart ? minutesToTop(timeToMinutes(recessStart)) : null;
  const recessHeight = recessStart && recessEnd
    ? minutesToHeight(recessStart, recessEnd)
    : null;

  return (
    <div className="flex overflow-x-auto">
      {/* Time axis */}
      <div className="flex-shrink-0 w-12 relative" style={{ height: gridHeight }}>
        {HOURS.map((h) => (
          <div key={h} className="absolute left-0 text-xs text-gray-400"
            style={{ top: (h - GRID_START) * PX_PER_HOUR - 6 }}>
            {String(h).padStart(2, '0')}:00
          </div>
        ))}
      </div>

      {/* Day columns */}
      {DAYS.map((day) => (
        <div key={day} className="flex-1 min-w-32">
          <div className="text-center text-xs font-semibold text-gray-600 py-2 border-b border-gray-200">
            {t(`days.${day}`)}
          </div>
          <div
            className="relative border-r border-gray-200 cursor-pointer"
            style={{ height: gridHeight }}
            onClick={!readOnly && onCellClick ? (e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const y = e.clientY - rect.top;
              const minutes = Math.floor(y / PX_PER_HOUR * 60) + GRID_START * 60;
              const h = Math.floor(minutes / 60);
              const m = minutes % 60 < 30 ? '00' : '30';
              onCellClick(day, `${String(h).padStart(2, '0')}:${m}`);
            } : undefined}
          >
            {/* Hour grid lines */}
            {HOURS.map((h) => (
              <div key={h} className="absolute left-0 right-0 border-t border-gray-100"
                style={{ top: (h - GRID_START) * PX_PER_HOUR }} />
            ))}

            {/* Recess band */}
            {recessTop !== null && recessHeight !== null && (
              <div className="absolute left-0 right-0 bg-amber-100 border-y border-amber-300 flex items-center justify-center z-10"
                style={{ top: recessTop, height: recessHeight }}>
                <span className="text-xs font-medium text-amber-700">{t('recess')}</span>
              </div>
            )}

            {/* Slots */}
            {slotsByDay.get(day)?.map((slot) => (
              <div
                key={slot.scheduleSlotId}
                className="absolute left-1 right-1 rounded bg-blue-500 text-white text-xs p-1 overflow-hidden z-20 cursor-pointer hover:bg-blue-600"
                style={{
                  top: minutesToTop(timeToMinutes(slot.startTime)) + 1,
                  height: minutesToHeight(slot.startTime, slot.endTime) - 2,
                }}
                onClick={(e) => { e.stopPropagation(); onSlotClick?.(slot); }}
              >
                <div className="font-semibold truncate">{slot.class.course.courseName}</div>
                <div className="truncate opacity-80">
                  {slot.class.teacher.user.firstName} {slot.class.teacher.user.lastName}
                </div>
                <div className="opacity-70">{slot.startTime}–{slot.endTime}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Create ComparePanel.tsx**

```tsx
'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import ScheduleGrid from './ScheduleGrid';
import type { ScheduleSlot } from '@/types/scheduleSlot';
import type { GradeLevel } from '@/types/gradeLevel';

interface Section { sectionId: number; sectionName: string }

interface Props {
  termId: number;
  recessStart: string | null;
  recessEnd: string | null;
}

// Local minimal type — ComparePanel only needs id + name from grade level
interface GradeLevelOption { gradeLevelId: number; levelName: string }

export default function ComparePanel({ termId, recessStart, recessEnd }: Props) {
  const { t } = useTranslation('schedule');
  const [gradeLevels, setGradeLevels] = useState<GradeLevelOption[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [selectedGl, setSelectedGl] = useState<number | null>(null);
  const [selectedSection, setSelectedSection] = useState<number | null>(null);
  const [slots, setSlots] = useState<ScheduleSlot[]>([]);

  useEffect(() => {
    apiClient.get('/grade-levels').then((res) => setGradeLevels(res.data.data as GradeLevelOption[]));
  }, []);

  useEffect(() => {
    if (!selectedGl) return;
    apiClient.get(`/grade-levels/${selectedGl}`).then((res) => {
      setSections(res.data.data.sections ?? []);
    });
  }, [selectedGl]);

  useEffect(() => {
    if (!selectedSection) { setSlots([]); return; }
    apiClient.get(`/sections/${selectedSection}/schedule?termId=${termId}`).then((res) => {
      setSlots(res.data.data);
    });
  }, [selectedSection, termId]);

  return (
    <div className="flex flex-col h-full border-l border-gray-200 pl-4">
      <div className="flex gap-3 mb-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">{t('compareGradeLevel')}</label>
          <select
            value={selectedGl ?? ''}
            onChange={(e) => { setSelectedGl(Number(e.target.value)); setSelectedSection(null); }}
            className="rounded border border-gray-300 px-2 py-1 text-sm"
          >
            <option value="">{t('selectSection')}</option>
            {gradeLevels.map((gl) => (
              <option key={gl.gradeLevelId} value={gl.gradeLevelId}>{gl.levelName}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">{t('compareSection')}</label>
          <select
            value={selectedSection ?? ''}
            onChange={(e) => setSelectedSection(Number(e.target.value))}
            className="rounded border border-gray-300 px-2 py-1 text-sm"
            disabled={!sections.length}
          >
            <option value="">{t('selectSection')}</option>
            {sections.map((s) => (
              <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <ScheduleGrid
          slots={slots}
          recessStart={recessStart}
          recessEnd={recessEnd}
          readOnly
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create schedule/page.tsx**

```tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import ScheduleGrid from './ScheduleGrid';
import SlotModal from './SlotModal';
import ComparePanel from './ComparePanel';
import type { ScheduleSlot, DayOfWeek } from '@/types/scheduleSlot';
import type { GradeLevelDetail } from '@/types/gradeLevel';
import type { Term } from '@/types/academicYear';

interface Section { sectionId: number; sectionName: string }
// Named GradeLevelSummary to avoid shadowing the exported GradeLevel from @/types/gradeLevel
interface GradeLevelSummary { gradeLevelId: number; levelName: string; schoolLevel: { recessStartTime: string | null; recessEndTime: string | null } }

export default function SchedulePage() {
  const { t } = useTranslation('schedule');
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.roles?.includes('Administrator');

  const [gradeLevels, setGradeLevels] = useState<GradeLevelSummary[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [terms, setTerms] = useState<Term[]>([]);
  const [selectedGl, setSelectedGl] = useState<number | null>(null);
  const [selectedSection, setSelectedSection] = useState<number | null>(null);
  const [selectedTerm, setSelectedTerm] = useState<number | null>(null);
  const [slots, setSlots] = useState<ScheduleSlot[]>([]);
  const [compareMode, setCompareMode] = useState(false);
  const [modalState, setModalState] = useState<{ day: DayOfWeek; time: string } | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);

  // Load grade levels and terms on mount
  useEffect(() => {
    apiClient.get('/grade-levels').then((res) => setGradeLevels(res.data.data as GradeLevelSummary[]));
    apiClient.get('/academic-years/current').then((res) => setTerms(res.data.data?.terms ?? []));
  }, []);

  // Load sections when grade level changes
  useEffect(() => {
    if (!selectedGl) return;
    apiClient.get(`/grade-levels/${selectedGl}`).then((res: { data: { data: GradeLevelDetail } }) => {
      setSections(res.data.data.sections ?? []);
    });
  }, [selectedGl]);

  // Load schedule when section + term selected
  const loadSchedule = useCallback(() => {
    if (!selectedSection || !selectedTerm) return;
    apiClient
      .get<{ data: ScheduleSlot[] }>(`/sections/${selectedSection}/schedule?termId=${selectedTerm}`)
      .then((res) => setSlots(res.data.data));
  }, [selectedSection, selectedTerm]);

  useEffect(() => { loadSchedule(); }, [loadSchedule]);

  const recessStart = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recessStartTime ?? null;
  const recessEnd = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recessEndTime ?? null;

  // Derive classId for the modal: need a class for the selected section+term
  // The slot click gives us a classId; for empty cell clicks we default to the first class of section+term
  const handleCellClick = useCallback((day: DayOfWeek, time: string) => {
    if (!isAdmin || !selectedSection || !selectedTerm) return;
    // Get classId from existing slots or fetch first class for section+term
    const existingClassId = slots[0]?.classId ?? null;
    setSelectedClassId(existingClassId);
    setModalState({ day, time });
  }, [isAdmin, selectedSection, selectedTerm, slots]);

  return (
    <div className="flex flex-col h-full p-6 gap-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-xl font-bold text-gray-900">{t('title')}</h1>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Grade Level */}
          <select
            value={selectedGl ?? ''}
            onChange={(e) => { setSelectedGl(Number(e.target.value)); setSelectedSection(null); setSlots([]); }}
            className="rounded border border-gray-300 px-3 py-1.5 text-sm"
          >
            <option value="">{t('selectSection')}</option>
            {gradeLevels.map((gl) => (
              <option key={gl.gradeLevelId} value={gl.gradeLevelId}>{gl.levelName}</option>
            ))}
          </select>

          {/* Section */}
          <select
            value={selectedSection ?? ''}
            onChange={(e) => setSelectedSection(Number(e.target.value))}
            disabled={!sections.length}
            className="rounded border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-50"
          >
            <option value="">{t('sectionSelector')}</option>
            {sections.map((s) => (
              <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
            ))}
          </select>

          {/* Term */}
          <select
            value={selectedTerm ?? ''}
            onChange={(e) => setSelectedTerm(Number(e.target.value))}
            disabled={!terms.length}
            className="rounded border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-50"
          >
            <option value="">{t('termSelector')}</option>
            {terms.map((term) => (
              <option key={term.termId} value={term.termId}>{term.termName}</option>
            ))}
          </select>

          {selectedSection && selectedTerm && (
            <button
              onClick={() => setCompareMode((v) => !v)}
              className={`rounded border px-3 py-1.5 text-sm font-medium transition-colors ${
                compareMode
                  ? 'border-blue-600 bg-blue-50 text-blue-600'
                  : 'border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              ⇔ {t('compareToggle')}
            </button>
          )}
        </div>
      </div>

      {/* Grid area */}
      {selectedSection && selectedTerm ? (
        <div className={`flex flex-1 gap-4 overflow-auto ${compareMode ? 'divide-x divide-gray-200' : ''}`}>
          <div className={compareMode ? 'w-1/2 overflow-auto' : 'flex-1 overflow-auto'}>
            <ScheduleGrid
              slots={slots}
              recessStart={recessStart}
              recessEnd={recessEnd}
              readOnly={!isAdmin}
              onCellClick={handleCellClick}
              onSlotClick={(slot) => {
                setSelectedClassId(slot.classId);
                setModalState({ day: slot.dayOfWeek, time: slot.startTime });
              }}
            />
          </div>

          {compareMode && selectedTerm && (
            <div className="w-1/2 overflow-auto">
              <h2 className="text-sm font-semibold text-gray-700 mb-2 px-4">{t('comparePanel')}</h2>
              <ComparePanel termId={selectedTerm} recessStart={recessStart} recessEnd={recessEnd} />
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
          {t('selectSection')} + {t('termSelector')}
        </div>
      )}

      {/* Slot modal */}
      {modalState && selectedClassId && isAdmin && (
        <SlotModal
          classId={selectedClassId}
          prefillDay={modalState.day}
          prefillStart={modalState.time}
          onSuccess={() => { loadSchedule(); setModalState(null); }}
          onClose={() => setModalState(null)}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 5: Typecheck**

```bash
cd frontend && npx tsc --noEmit
```

Fix any type errors, then run:

```bash
cd frontend && pnpm build 2>&1 | head -50
```

- [ ] **Step 6: Commit**

```bash
git add frontend/src/app/(dashboard)/schedule/
git commit -m "feat(frontend): schedule builder page with time grid, recess band, conflict errors, compare mode"
```

---

## Final verification

- [ ] **Run all backend tests**

```bash
cd backend && pnpm test
```

Expected: all pass.

- [ ] **Typecheck backend**

```bash
cd backend && npx tsc --noEmit
```

- [ ] **Typecheck frontend**

```bash
cd frontend && npx tsc --noEmit
```

- [ ] **Commit if any final cleanups were made**
