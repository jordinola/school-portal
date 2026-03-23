# Dual Recess Support Design

**Goal:** Allow each school level to define up to two recess periods, both of which block schedule slot creation and are displayed on the schedule grid.

**Architecture:** Flat nullable columns on `SchoolLevel` for the second recess, mirroring the existing single-recess pattern. No new tables or routes.

**Tech Stack:** Prisma 7, PostgreSQL, Express 5, Next.js 16, TypeScript strict, i18next

---

## Database

Add two nullable columns to `school_levels`:

```sql
ALTER TABLE school_levels
  ADD COLUMN recess2_start_time VARCHAR(5),
  ADD COLUMN recess2_end_time   VARCHAR(5);
```

Prisma schema addition to `SchoolLevel` model (after existing recess fields):

```prisma
recess2StartTime String? @map("recess2_start_time") @db.VarChar(5)
recess2EndTime   String? @map("recess2_end_time")   @db.VarChar(5)
```

Existing rows default to `NULL` — no second recess.

Run from `backend/`: `prisma migrate dev --name add_recess2`

---

## Backend

### `schoolLevel.service.ts`

Extend `UpdateSchoolLevelInput`:

```ts
recess2StartTime?: string | null;
recess2EndTime?: string | null;
```

Pass through in `update()` Prisma call alongside existing recess fields.

### `scheduleSlot.service.ts`

**`classWithSectionInclude`** — update the `schoolLevel` select to include the new fields:

```ts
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
```

**`checkConflicts`** — replace the two individual recess params with an array:

```ts
recessPeriods: Array<{ start: string; end: string }>
```

Internally, iterate and check overlap for each period. Still throws `RECESS_OVERLAP` with the conflicting period's times in `detail`.

Both `createSlot` and `updateSlot` build the array before calling `checkConflicts`:

```ts
const recessPeriods = [
  schoolLevel.recessStartTime && schoolLevel.recessEndTime
    ? { start: schoolLevel.recessStartTime, end: schoolLevel.recessEndTime }
    : null,
  schoolLevel.recess2StartTime && schoolLevel.recess2EndTime
    ? { start: schoolLevel.recess2StartTime, end: schoolLevel.recess2EndTime }
    : null,
].filter((p): p is { start: string; end: string } => p !== null);
```

> **Note:** Partial configuration (e.g. `recessStartTime` set but `recessEndTime` null) is treated as "no recess" for that period — both fields must be non-null to activate a period.

> **Out of scope:** `termId`-based scoping of conflict checks is a pre-existing omission from the original Schedule plan and is not addressed here.

---

## Frontend

### Types — `gradeLevel.ts`

Add to `GradeLevelSchoolLevel`:

```ts
recess2StartTime: string | null;
recess2EndTime: string | null;
```

### `schedule/page.tsx`

**Local `GradeLevelSummary` interface** (defined in this file, not in the types file):

```ts
interface GradeLevelSummary {
  gradeLevelId: number;
  levelName: string;
  schoolLevel: {
    recessStartTime: string | null;
    recessEndTime: string | null;
    recess2StartTime: string | null;  // add
    recess2EndTime: string | null;    // add
  };
}
```

**Derive and pass the new recess values** (same pattern as lines 72–73 for the existing pair):

```ts
const recessStart2 = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recess2StartTime ?? null;
const recessEnd2   = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recess2EndTime ?? null;
```

Pass `recessStart2` and `recessEnd2` to `<ScheduleGrid>`.

**Remove recess props from `<ComparePanel>`** — `ComparePanel` now derives its own recess values internally (see below). The `page.tsx` render of `<ComparePanel>` drops the `recessStart` / `recessEnd` props.

### `ComparePanel.tsx`

`ComparePanel` currently receives `recessStart` / `recessEnd` from `page.tsx`, but these reflect the **left panel's** grade level rather than the compare panel's own selection. Fix this as part of this feature.

**Remove `recessStart` and `recessEnd` from `Props`.** `ComparePanel` derives all four recess values from its own state.

The `/api/grade-levels` list response already includes `schoolLevel` with all recess fields (the backend `findAll` uses `include: { schoolLevel: true }`). Expand the local `GradeLevelOption` interface:

```ts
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

Derive all four recess values from `gradeLevels.find(gl => gl.gradeLevelId === selectedGl)?.schoolLevel` and pass them to `<ScheduleGrid>`:

```ts
const sl = gradeLevels.find((gl) => gl.gradeLevelId === selectedGl)?.schoolLevel ?? null;
// pass sl?.recessStartTime, sl?.recessEndTime, sl?.recess2StartTime, sl?.recess2EndTime to ScheduleGrid
```

### `SchoolLevelsTab.tsx`

**Local `SchoolLevel` interface:**

```ts
interface SchoolLevel {
  schoolLevelId: number;
  type: string;
  name: string;
  description: string | null;
  recessStartTime: string | null;
  recessEndTime: string | null;
  recess2StartTime: string | null;  // add
  recess2EndTime: string | null;    // add
}
```

**`LevelCard` form state** — add the new fields:

```ts
const [form, setForm] = useState({
  name: level.name,
  description: level.description ?? '',
  recessStartTime: level.recessStartTime ?? '',
  recessEndTime: level.recessEndTime ?? '',
  recess2StartTime: level.recess2StartTime ?? '',  // add
  recess2EndTime: level.recess2EndTime ?? '',       // add
});
```

**`handleSave` payload** — include the new fields:

```ts
await apiClient.put(`/api/school-levels/${level.schoolLevelId}`, {
  name: form.name,
  description: form.description || null,
  recessStartTime: form.recessStartTime || null,
  recessEndTime: form.recessEndTime || null,
  recess2StartTime: form.recess2StartTime || null,  // add
  recess2EndTime: form.recess2EndTime || null,       // add
});
```

**UI** — add two more `<input type="time">` fields for `recess2StartTime` / `recess2EndTime`, same pattern as the first pair, with a "Second recess (optional)" label separating the two groups.

### `ScheduleGrid.tsx`

Add optional props:

```ts
recessStart2?: string | null;
recessEnd2?: string | null;
```

Render a second amber band when both are non-null, using the same `minutesToTop` / `minutesToHeight` positioning logic as the first. The two recess periods are assumed non-overlapping under normal school scheduling.

### i18n (`en` / `es` / `fr`)

Add to `schoolLevels.json`:

| Key | en | es | fr |
|-----|----|----|-----|
| `recess2StartTime` | Second recess start | Inicio del segundo recreo | Début de la 2e récréation |
| `recess2EndTime` | Second recess end | Fin del segundo recreo | Fin de la 2e récréation |

---

## Error handling

`RECESS_OVERLAP` detail already includes `recessStartTime` and `recessEndTime`. No format change needed — the detail always reflects whichever recess period was violated.

---

## Testing

- `scheduleSlot.test.ts`: add a test for `RECESS_OVERLAP` triggered by the **second** recess period
- `schoolLevel.service.ts`: verify `update()` passes `recess2StartTime` / `recess2EndTime` through to Prisma
