# Dual Recess Support Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow each school level to define up to two optional recess periods, blocking slot creation on both and rendering both as amber bands on the schedule grid.

**Architecture:** Two flat nullable `VARCHAR(5)` columns added to `SchoolLevel`. `checkConflicts` in `scheduleSlot.service.ts` is refactored to accept an array of recess periods instead of a single pair. Frontend components updated to carry and render both recess bands. `ComparePanel` is fixed to derive recess from its own grade-level selection rather than props from the parent.

**Tech Stack:** Prisma 7 + PostgreSQL, Express 5, TypeScript strict, Next.js 16 App Router, Tailwind CSS v4, i18next

---

## Task 1: Database — add recess2 columns to SchoolLevel

**Files:**
- Modify: `backend/prisma/schema.prisma` (SchoolLevel model, ~line 416)
- Generate: `backend/prisma/migrations/<timestamp>_add_recess2/migration.sql`

- [ ] **Step 1: Add the two fields to the Prisma schema**

Open `backend/prisma/schema.prisma`. Find the `SchoolLevel` model. After the existing recess fields:

```
recessStartTime String?  @map("recess_start_time") @db.VarChar(5)
recessEndTime   String?  @map("recess_end_time")   @db.VarChar(5)
```

Add immediately after:

```
recess2StartTime String?  @map("recess2_start_time") @db.VarChar(5)
recess2EndTime   String?  @map("recess2_end_time")   @db.VarChar(5)
```

- [ ] **Step 2: Run migration from the `backend/` directory**

```bash
cd backend
npx prisma migrate dev --name add_recess2
```

Expected: migration file created, schema applied, Prisma client regenerated with the new fields. This regeneration is a prerequisite for Tasks 3 and 7.

- [ ] **Step 3: Verify Prisma client has the new fields**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations/
git commit -m "feat(db): add recess2 columns to school_levels"
```

---

## Task 2: Backend — schoolLevel service + test

**Files:**
- Modify: `backend/src/services/schoolLevel.service.ts` (lines 3–8, 34–39)
- Modify: `backend/src/__tests__/schoolLevel.test.ts` (add test to existing `update` describe block at line 42)

- [ ] **Step 1: Write the failing test for recess2 in `schoolLevel.test.ts`**

In `backend/src/__tests__/schoolLevel.test.ts`, inside the existing `describe('update')` block (after line 77, before the closing `});` at line 78), add:

```ts
    it('should pass recess2StartTime and recess2EndTime to Prisma update', async () => {
      (prisma.schoolLevel.update as jest.Mock).mockResolvedValue({});

      await schoolLevelService.update(1, {
        recess2StartTime: '14:00',
        recess2EndTime: '14:20',
      });

      expect(prisma.schoolLevel.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            recess2StartTime: '14:00',
            recess2EndTime: '14:20',
          }),
        })
      );
    });
```

- [ ] **Step 2: Run the test to confirm it fails**

```bash
cd backend
npx jest schoolLevel --no-coverage
```

Expected: new test FAILS (the fields are not yet in `UpdateSchoolLevelInput` or the Prisma call).

- [ ] **Step 3: Extend `UpdateSchoolLevelInput`**

In `backend/src/services/schoolLevel.service.ts`, replace lines 3–8:

```ts
export interface UpdateSchoolLevelInput {
  name?: string;
  description?: string;
  recessStartTime?: string | null;
  recessEndTime?: string | null;
  recess2StartTime?: string | null;
  recess2EndTime?: string | null;
}
```

- [ ] **Step 4: Add recess2 fields to the `update()` Prisma call**

In `backend/src/services/schoolLevel.service.ts`, replace lines 34–39 (the `data` object inside `update()`):

```ts
    data: {
      name: data.name,
      description: data.description,
      recessStartTime: data.recessStartTime,
      recessEndTime: data.recessEndTime,
      recess2StartTime: data.recess2StartTime,
      recess2EndTime: data.recess2EndTime,
    },
```

- [ ] **Step 5: Run tests to confirm they pass**

```bash
cd backend
npx jest schoolLevel --no-coverage
```

Expected: all tests pass.

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/schoolLevel.service.ts backend/src/__tests__/schoolLevel.test.ts
git commit -m "feat(backend): add recess2 fields to schoolLevel service"
```

---

## Task 3: Backend — scheduleSlot service + test

**Files:**
- Modify: `backend/src/__tests__/scheduleSlot.test.ts`
- Modify: `backend/src/services/scheduleSlot.service.ts`

- [ ] **Step 1: Update `mockClass` to include recess2 fields (null by default)**

In `backend/src/__tests__/scheduleSlot.test.ts`, replace the `mockClass` definition (lines 4–10):

```ts
const mockClass = {
  classId: 1,
  termId: 10,
  teacherId: 5,
  sectionId: 3,
  section: {
    gradeLevel: {
      schoolLevel: {
        recessStartTime: '10:00',
        recessEndTime: '10:30',
        recess2StartTime: null,
        recess2EndTime: null,
      },
    },
  },
};
```

- [ ] **Step 2: Add the failing test for second recess overlap**

Inside the `describe('createSlot')` block, after the existing `'should reject with 422 when slot overlaps recess'` test, add:

```ts
    it('should reject with 422 when slot overlaps second recess', async () => {
      const mockClassWith2Recesses = {
        ...mockClass,
        section: {
          gradeLevel: {
            schoolLevel: {
              recessStartTime: '10:00',
              recessEndTime: '10:30',
              recess2StartTime: '14:00',
              recess2EndTime: '14:20',
            },
          },
        },
      };
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClassWith2Recesses);
      (prisma.scheduleSlot.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.scheduleSlot.findMany as jest.Mock).mockResolvedValue([]);

      await expect(
        slotService.createSlot(1, { dayOfWeek: 'Monday', startTime: '13:50', endTime: '14:10' })
      ).rejects.toMatchObject({ statusCode: 422, conflictError: 'RECESS_OVERLAP' });
    });
```

- [ ] **Step 3: Run the new test to confirm it fails**

```bash
cd backend
npx jest scheduleSlot --no-coverage
```

Expected: new test FAILS (existing logic only checks one recess period).

- [ ] **Step 4: Update `classWithSectionInclude` to select recess2 fields**

In `backend/src/services/scheduleSlot.service.ts`, replace the `classWithSectionInclude` constant (lines 41–49):

```ts
const classWithSectionInclude = {
  section: {
    include: {
      gradeLevel: {
        include: {
          schoolLevel: {
            select: {
              recessStartTime: true,
              recessEndTime: true,
              recess2StartTime: true,
              recess2EndTime: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.ClassInclude;
```

- [ ] **Step 5: Replace `checkConflicts` with the dual-period version**

In `backend/src/services/scheduleSlot.service.ts`, replace the entire `checkConflicts` function (lines 51–106) with:

```ts
async function checkConflicts(
  teacherId: number,
  sectionId: number,
  dayOfWeek: DayOfWeek,
  startTime: string,
  endTime: string,
  recessPeriods: Array<{ start: string; end: string }>,
  excludeSlotId?: number
) {
  // Recess overlaps — check each period
  for (const period of recessPeriods) {
    if (timesOverlap(startTime, endTime, period.start, period.end)) {
      throw makeError('Slot overlaps with recess', 422, 'RECESS_OVERLAP', {
        recessStartTime: period.start,
        recessEndTime: period.end,
      });
    }
  }

  // Fetch all slots on the same day (across all classes) excluding this slot
  const sameDaySlots = await prisma.scheduleSlot.findMany({
    where: {
      dayOfWeek,
      ...(excludeSlotId ? { NOT: { scheduleSlotId: excludeSlotId } } : {}),
    },
    include: slotWithClassInclude,
  });

  for (const slot of sameDaySlots) {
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
```

- [ ] **Step 6: Update `createSlot` call site to build recessPeriods array**

In `createSlot`, replace lines 125–130 (the `schoolLevel` read + `checkConflicts` call):

```ts
  const schoolLevel = cls.section.gradeLevel.schoolLevel;
  const recessPeriods = [
    schoolLevel.recessStartTime && schoolLevel.recessEndTime
      ? { start: schoolLevel.recessStartTime, end: schoolLevel.recessEndTime }
      : null,
    schoolLevel.recess2StartTime && schoolLevel.recess2EndTime
      ? { start: schoolLevel.recess2StartTime, end: schoolLevel.recess2EndTime }
      : null,
  ].filter((p): p is { start: string; end: string } => p !== null);

  await checkConflicts(
    cls.teacherId, cls.sectionId,
    data.dayOfWeek, data.startTime, data.endTime,
    recessPeriods
  );
```

- [ ] **Step 7: Update `updateSlot` call site to build recessPeriods array**

In `updateSlot`, replace lines 146–153 (the `schoolLevel` read + `checkConflicts` call):

```ts
  const schoolLevel = slot.class.section.gradeLevel.schoolLevel;
  const recessPeriods = [
    schoolLevel.recessStartTime && schoolLevel.recessEndTime
      ? { start: schoolLevel.recessStartTime, end: schoolLevel.recessEndTime }
      : null,
    schoolLevel.recess2StartTime && schoolLevel.recess2EndTime
      ? { start: schoolLevel.recess2StartTime, end: schoolLevel.recess2EndTime }
      : null,
  ].filter((p): p is { start: string; end: string } => p !== null);

  await checkConflicts(
    slot.class.teacherId, slot.class.sectionId,
    slot.dayOfWeek, startTime, endTime,
    recessPeriods,
    slotId
  );
```

- [ ] **Step 8: Run all backend tests**

```bash
cd backend
npx jest --no-coverage
```

Expected: all tests pass, including the new second-recess overlap test.

- [ ] **Step 9: Commit**

```bash
git add backend/src/services/scheduleSlot.service.ts backend/src/__tests__/scheduleSlot.test.ts
git commit -m "feat(backend): support dual recess in scheduleSlot conflict checks"
```

---

## Task 4: Frontend types + i18n

**Files:**
- Modify: `frontend/src/types/gradeLevel.ts`
- Modify: `frontend/public/locales/en/schoolLevels.json`
- Modify: `frontend/public/locales/es/schoolLevels.json`
- Modify: `frontend/public/locales/fr/schoolLevels.json`

- [ ] **Step 1: Add recess2 fields to `GradeLevelSchoolLevel`**

In `frontend/src/types/gradeLevel.ts`, replace the `GradeLevelSchoolLevel` interface (lines 3–9):

```ts
export interface GradeLevelSchoolLevel {
  schoolLevelId: number;
  name: string;
  type: string;
  recessStartTime: string | null;
  recessEndTime: string | null;
  recess2StartTime: string | null;
  recess2EndTime: string | null;
}
```

- [ ] **Step 2: Add i18n keys — English**

In `frontend/public/locales/en/schoolLevels.json`, add after `"recessEndTime"`:

```json
  "recess2StartTime": "Second recess start",
  "recess2EndTime": "Second recess end",
```

- [ ] **Step 3: Add i18n keys — Spanish**

In `frontend/public/locales/es/schoolLevels.json`, add after `"recessEndTime"`:

```json
  "recess2StartTime": "Inicio del segundo recreo",
  "recess2EndTime": "Fin del segundo recreo",
```

- [ ] **Step 4: Add i18n keys — French**

In `frontend/public/locales/fr/schoolLevels.json`, add after `"recessEndTime"`:

```json
  "recess2StartTime": "Début de la 2e récréation",
  "recess2EndTime": "Fin de la 2e récréation",
```

- [ ] **Step 5: Type-check frontend**

```bash
cd frontend
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/types/gradeLevel.ts frontend/public/locales/
git commit -m "feat(frontend): add recess2 to GradeLevelSchoolLevel type and i18n keys"
```

---

## Task 5: ScheduleGrid — second recess band

**Files:**
- Modify: `frontend/src/app/(dashboard)/schedule/ScheduleGrid.tsx`

- [ ] **Step 1: Add optional recess2 props to `Props` interface**

In `frontend/src/app/(dashboard)/schedule/ScheduleGrid.tsx`, replace the `Props` interface (lines 26–33):

```ts
interface Props {
  slots: ScheduleSlot[];
  recessStart: string | null;
  recessEnd: string | null;
  recessStart2?: string | null;
  recessEnd2?: string | null;
  readOnly?: boolean;
  onCellClick?: (day: DayOfWeek, time: string) => void;
  onSlotClick?: (slot: ScheduleSlot) => void;
}
```

- [ ] **Step 2: Destructure new props and compute second band position**

Replace line 35 (function signature) and lines 43–46 (recess computation) — keep lines 36–42 unchanged. Replace only the signature line and the four recess computation lines:

Line 35 becomes:
```ts
export default function ScheduleGrid({ slots, recessStart, recessEnd, recessStart2, recessEnd2, readOnly, onCellClick, onSlotClick }: Props) {
```

After the existing two computation lines (lines 43–46), add:

```ts
  const recess2Top    = recessStart2 ? minutesToTop(timeToMinutes(recessStart2)) : null;
  const recess2Height = recessStart2 && recessEnd2 ? minutesToHeight(recessStart2, recessEnd2) : null;
```

- [ ] **Step 3: Render the second recess band**

After the closing `)}` of the existing first recess band block (line 90), add immediately after:

```tsx
            {/* Second recess band */}
            {recess2Top !== null && recess2Height !== null && (
              <div className="absolute left-0 right-0 bg-amber-100 border-y border-amber-300 flex items-center justify-center z-10"
                style={{ top: recess2Top, height: recess2Height }}>
                <span className="text-xs font-medium text-amber-700">{t('recess')}</span>
              </div>
            )}
```

- [ ] **Step 4: Type-check**

```bash
cd frontend
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/app/(dashboard)/schedule/ScheduleGrid.tsx
git commit -m "feat(frontend): render second recess band in ScheduleGrid"
```

---

## Task 6: SchoolLevelsTab — second recess inputs

**Files:**
- Modify: `frontend/src/app/(dashboard)/settings/SchoolLevelsTab.tsx`

- [ ] **Step 1: Update local `SchoolLevel` interface**

Replace the `SchoolLevel` interface (lines 7–14):

```ts
interface SchoolLevel {
  schoolLevelId: number;
  type: string;
  name: string;
  description: string | null;
  recessStartTime: string | null;
  recessEndTime: string | null;
  recess2StartTime: string | null;
  recess2EndTime: string | null;
}
```

- [ ] **Step 2: Add recess2 fields to `LevelCard` form state**

Replace the `useState` in `LevelCard` (lines 22–27):

```ts
  const [form, setForm] = useState({
    name: level.name,
    description: level.description ?? '',
    recessStartTime: level.recessStartTime ?? '',
    recessEndTime: level.recessEndTime ?? '',
    recess2StartTime: level.recess2StartTime ?? '',
    recess2EndTime: level.recess2EndTime ?? '',
  });
```

- [ ] **Step 3: Add recess2 fields to `handleSave` payload**

Replace the `apiClient.put(...)` call body (lines 35–40):

```ts
      await apiClient.put(`/api/school-levels/${level.schoolLevelId}`, {
        name: form.name,
        description: form.description || null,
        recessStartTime: form.recessStartTime || null,
        recessEndTime: form.recessEndTime || null,
        recess2StartTime: form.recess2StartTime || null,
        recess2EndTime: form.recess2EndTime || null,
      });
```

- [ ] **Step 4: Add second recess inputs to the UI**

After the closing `</div>` of the first recess grid (line 92), add:

```tsx
      <p className="text-xs font-medium text-gray-500 mt-2 mb-1">Second recess (optional)</p>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('recess2StartTime')}</label>
          <input
            type="time"
            value={form.recess2StartTime}
            onChange={(e) => setForm((f) => ({ ...f, recess2StartTime: e.target.value }))}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('recess2EndTime')}</label>
          <input
            type="time"
            value={form.recess2EndTime}
            onChange={(e) => setForm((f) => ({ ...f, recess2EndTime: e.target.value }))}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>
```

- [ ] **Step 5: Type-check**

```bash
cd frontend
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/app/(dashboard)/settings/SchoolLevelsTab.tsx
git commit -m "feat(frontend): add second recess inputs to SchoolLevelsTab"
```

---

## Task 7: schedule/page.tsx + ComparePanel — wire recess2

**Files:**
- Modify: `frontend/src/app/(dashboard)/schedule/page.tsx`
- Modify: `frontend/src/app/(dashboard)/schedule/ComparePanel.tsx`

### page.tsx changes

- [ ] **Step 1: Update local `GradeLevelSummary` interface**

In `frontend/src/app/(dashboard)/schedule/page.tsx`, replace the `GradeLevelSummary` interface (lines 15–20):

```ts
interface GradeLevelSummary {
  gradeLevelId: number;
  levelName: string;
  schoolLevel: {
    recessStartTime: string | null;
    recessEndTime: string | null;
    recess2StartTime: string | null;
    recess2EndTime: string | null;
  };
}
```

- [ ] **Step 2: Derive recess2 values**

After the existing derivation lines 71–72 that compute `recessStart` and `recessEnd`, add:

```ts
  const recessStart2 = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recess2StartTime ?? null;
  const recessEnd2   = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recess2EndTime ?? null;
```

- [ ] **Step 3: Pass recess2 to `<ScheduleGrid>`**

Find the `<ScheduleGrid>` JSX (in the main grid area). Add `recessStart2` and `recessEnd2` props:

```tsx
            <ScheduleGrid
              slots={slots}
              recessStart={recessStart}
              recessEnd={recessEnd}
              recessStart2={recessStart2}
              recessEnd2={recessEnd2}
              readOnly={!isAdmin}
              onCellClick={handleCellClick}
              onSlotClick={(slot) => {
                if (!isAdmin) return;
                setSelectedClassId(slot.classId);
                setModalState({ day: slot.dayOfWeek, time: slot.startTime });
              }}
            />
```

- [ ] **Step 4: Remove recess props from `<ComparePanel>`**

`ComparePanel` no longer accepts recess props. Find the `<ComparePanel ... />` JSX and change it to:

```tsx
              <ComparePanel />
```

### ComparePanel.tsx changes

- [ ] **Step 5: Remove `Props` interface and update function signature**

In `frontend/src/app/(dashboard)/schedule/ComparePanel.tsx`, delete the entire `Props` interface (lines 11–15) and update the function signature at line 20 from:

```ts
export default function ComparePanel({ termId, recessStart, recessEnd }: Props) {
```

to:

```ts
export default function ComparePanel() {
```

- [ ] **Step 6: Expand `GradeLevelOption` to include schoolLevel recess fields**

Replace the `GradeLevelOption` interface (line 17):

```ts
// Local minimal type — ComparePanel derives recess from its own selected grade level
interface GradeLevelOption {
  gradeLevelId: number;
  levelName: string;
  schoolLevel: {
    recessStartTime: string | null;
    recessEndTime: string | null;
    recess2StartTime: string | null;
    recess2EndTime: string | null;
  };
}
```

- [ ] **Step 7: Derive all four recess values from `gradeLevels` state**

After the existing `useState` declarations (after `const [slots, setSlots] = useState<ScheduleSlot[]>([])`), add:

```ts
  const sl = gradeLevels.find((gl) => gl.gradeLevelId === selectedGl)?.schoolLevel ?? null;
  const recessStart  = sl?.recessStartTime ?? null;
  const recessEnd    = sl?.recessEndTime ?? null;
  const recessStart2 = sl?.recess2StartTime ?? null;
  const recessEnd2   = sl?.recess2EndTime ?? null;
```

> **Note:** The `/api/grade-levels` list response returns `schoolLevel` with all recess fields (the backend `gradeLevel.findAll` uses `include: { schoolLevel: true }`). This works after Task 1's Prisma migration regenerates the client with the new `recess2` fields.

- [ ] **Step 8: Pass all four recess values to `<ScheduleGrid>`**

Replace the `<ScheduleGrid>` call in `ComparePanel`:

```tsx
        <ScheduleGrid
          slots={slots}
          recessStart={recessStart}
          recessEnd={recessEnd}
          recessStart2={recessStart2}
          recessEnd2={recessEnd2}
          readOnly
        />
```

- [ ] **Step 9: Type-check**

```bash
cd frontend
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 10: Commit**

```bash
git add frontend/src/app/(dashboard)/schedule/page.tsx frontend/src/app/(dashboard)/schedule/ComparePanel.tsx
git commit -m "feat(frontend): wire dual recess to ScheduleGrid and fix ComparePanel recess derivation"
```

---

## Task 8: Final verification

- [ ] **Step 1: Run all backend tests**

```bash
cd backend
npx jest --no-coverage
```

Expected: all tests pass.

- [ ] **Step 2: Build frontend**

```bash
cd frontend
pnpm build
```

Expected: build succeeds with no TypeScript errors.

- [ ] **Step 3: Commit any fixes**

If any issues were found and fixed, commit before finishing.
