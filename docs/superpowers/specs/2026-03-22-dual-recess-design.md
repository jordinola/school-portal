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

Prisma schema addition to `SchoolLevel` model:

```prisma
recess2StartTime String? @map("recess2_start_time") @db.VarChar(5)
recess2EndTime   String? @map("recess2_end_time")   @db.VarChar(5)
```

Existing rows default to `NULL` — no second recess.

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

`classWithSectionInclude` already selects `recessStartTime` and `recessEndTime` from `schoolLevel`. Add `recess2StartTime` and `recess2EndTime` to that select.

`checkConflicts` signature changes from two params (`recessStart`, `recessEnd`) to an array of recess periods:

```ts
recessPeriods: Array<{ start: string; end: string }>
```

Internally, iterate and check overlap for each non-null period. Still throws `RECESS_OVERLAP` with the conflicting period's times in `detail`.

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

---

## Frontend

### Types — `gradeLevel.ts`

Add to `GradeLevelSchoolLevel`:

```ts
recess2StartTime: string | null;
recess2EndTime: string | null;
```

### `SchoolLevelsTab.tsx`

Add two more `<input type="time">` fields for `recess2StartTime` / `recess2EndTime`, same pattern as the first pair. Include a visual separator between the two recess blocks (e.g. a label "Second recess (optional)").

### `ScheduleGrid.tsx`

Add optional props:

```ts
recessStart2?: string | null;
recessEnd2?: string | null;
```

Render a second amber band when both are non-null, using the same positioning logic as the first.

### `schedule/page.tsx`

Read `recess2StartTime` / `recess2EndTime` from the selected grade level's `schoolLevel` and pass as `recessStart2` / `recessEnd2` to `ScheduleGrid` and `ComparePanel`.

### `ComparePanel.tsx`

Add `recessStart2` / `recessEnd2` props and pass through to `ScheduleGrid`.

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

- `scheduleSlot.test.ts`: add a test for `RECESS_OVERLAP` triggered by the second recess period
- `schoolLevel.test.ts` (if exists): verify `update()` passes `recess2StartTime` / `recess2EndTime`
