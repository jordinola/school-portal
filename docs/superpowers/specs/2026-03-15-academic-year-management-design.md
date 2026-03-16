# Academic Year Management — Design Spec

**Date:** 2026-03-15
**Branch:** feat/009-academic-year-management
**Status:** Approved

---

## Overview

A module for administrators to manage academic years and their terms. Provides a dedicated `/academic-years` route with card-based listing, full CRUD for academic years and terms, and an explicit lifecycle for transitioning years from `Planned` to `Active`. The grade levels module gains a read-only enforcement layer when a non-Active year is selected.

---

## Scope

### In scope
- Full CRUD for academic years (admin only)
- Full CRUD for terms within an academic year (admin only)
- Explicit `Planned → Active` transition via dedicated endpoint
- Read-only enforcement in the grade levels module when a non-Active year is selected
- Delete restricted to `Planned` years only

### Out of scope
- `Active → Completed` transition (separate workflow, future)
- Student enrollment, promotion/retention logic
- Term-level isCurrent management

---

## Status Lifecycle

The `AcademicYearStatus` enum (`Active`, `Completed`, `Planned`) forms a one-way state machine:

```
Planned ──activate──► Active
                          │
                     (separate workflow, future)
                          │
                          ▼
                      Completed
```

**Rules:**
- Creating a new academic year always starts as `Planned`
- Only one `Active` year is allowed at a time
- `Planned → Active`: via `PATCH /:id/activate` — blocked with 409 if another `Active` year exists
- `Active → Completed`: out of scope; handled by a future workflow
- `Completed` years are fully immutable — no edits, no deletion
- `Active` years: `yearName`, `startDate`, `endDate` are editable; status changes only via the dedicated transition endpoint
- `Planned` years: fully editable and deletable (hard delete — safe because no student data exists yet)
- `isCurrent` field stays in schema but is always derived: `true` when `status === Active`, `false` otherwise. No logic should rely on `isCurrent` directly.

---

## Data Model

No schema changes required. Existing models are sufficient:

```
AcademicYear (yearName, startDate, endDate, isCurrent, status)
    └── Term (termName, startDate, endDate, isCurrent)
             └── Class → Enrollment → Grades, Attendance, etc.
```

Key constraints already in schema:
- `AcademicYear.yearName` is unique
- `Term` cascades delete from `AcademicYear`
- `Term` has `onDelete: Restrict` from `Class` (prevents term deletion if classes exist)

---

## Backend

### Existing endpoints (updated behavior)

| Method | Path | Auth | Change |
|---|---|---|---|
| `GET` | `/api/academic-years` | Authenticated | No change |
| `GET` | `/api/academic-years/current` | Authenticated | No change |
| `POST` | `/api/academic-years` | Admin | Always creates as `Planned`; ignores any `status`/`isCurrent` in body |
| `PUT` | `/api/academic-years/:id` | Admin | Guard: 403 if year is `Completed`; only updates `yearName`, `startDate`, `endDate` |

### New endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/academic-years/:id` | Authenticated | Get single year with terms |
| `DELETE` | `/api/academic-years/:id` | Admin | Hard delete — 400 if status is not `Planned` |
| `PATCH` | `/api/academic-years/:id/activate` | Admin | Planned → Active — 409 if another Active year exists |
| `GET` | `/api/academic-years/:id/terms` | Authenticated | List terms for a year |
| `POST` | `/api/academic-years/:id/terms` | Admin | Create term — 403 if year is `Completed` |
| `PUT` | `/api/academic-years/:id/terms/:termId` | Admin | Update term — 403 if year is `Completed` |
| `DELETE` | `/api/academic-years/:id/terms/:termId` | Admin | Delete term — 409 if classes exist |

### Service layer logic

**`create(data)`**
- Always sets `status = Planned`, `isCurrent = false` regardless of input

**`update(id, data)`**
- Fetch year; if `status === Completed` → throw 403
- Update only `yearName`, `startDate`, `endDate`

**`remove(id)`**
- Fetch year; if `status !== Planned` → throw 400
- Hard delete (DB cascade handles Term cleanup)

**`activate(id)`**
- Fetch year; if `status !== Planned` → throw 400
- Check for existing Active year; if found → throw 409
- Transaction:
  - Set target year: `status = Active`, `isCurrent = true`

**Term `create(academicYearId, data)`**
- Fetch year; if `status === Completed` → throw 403

**Term `update(termId, data)`**
- Fetch parent year; if `status === Completed` → throw 403

**Term `remove(termId)`**
- Prisma will throw if classes exist (`onDelete: Restrict`) → caught and returned as 409

---

## Frontend

### Routes

```
/academic-years          → List page
/academic-years/[id]     → Detail page
```

### List page (`/academic-years`)

- Card grid of all academic years (matches teachers module layout)
- Each card: `yearName`, date range, term count, status badge (Planned=gray, Active=green, Completed=blue)
- "New Academic Year" button → create modal
- Per-card actions based on status:
  - `Planned`: Edit (modal), Activate (button + confirmation modal), Delete (confirm modal)
  - `Active`: Edit (modal — name/dates only)
  - `Completed`: no actions (view only)

### Detail page (`/academic-years/[id]`)

- Header: `yearName`, status badge, date range
- "Activate" button — visible only for `Planned` years, opens confirmation modal
- Terms section:
  - List: termName, startDate, endDate, isCurrent badge
  - "Add Term" button — hidden for `Completed` years
  - Edit/Delete per term — hidden for `Completed` years
  - Delete blocked with toast if classes exist

### Components

```
academic-years/
├── page.tsx
├── AcademicYearCard.tsx
├── AcademicYearForm.tsx          # Create/Edit modal
├── ActivateYearModal.tsx         # Confirmation before activation
└── DeleteYearModal.tsx           # Confirm delete (Planned only)

academic-years/[id]/
├── page.tsx
├── TermList.tsx
├── TermForm.tsx                  # Create/Edit term modal
└── DeleteTermModal.tsx
```

### Types (`/frontend/src/types/academicYear.ts`)

```ts
interface AcademicYear {
  academicYearId: number;
  yearName: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  status: 'Active' | 'Completed' | 'Planned';
  termCount: number;
}

interface AcademicYearDetail extends Omit<AcademicYear, 'termCount'> {
  terms: Term[];
}

interface Term {
  termId: number;
  academicYearId: number;
  termName: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}
```

---

## Grade Level Read-only Integration

A small addition to the existing grade levels module:

- The academic year selector on `/grade-levels` already drives page context via URL param (`?year=<academicYearId>`)
- After fetching the selected year, check `status !== 'Active'`
- If true: render a read-only banner — *"Viewing [Year Name] — this year is read-only"* — and suppress all create/edit/delete controls for grade levels and sections
- No backend changes needed in grade-level routes; this is a frontend-only UX guard
- When no year param is present, default to current (`isCurrent: true`) year — edit controls are shown normally

---

## Data Flow

### List page
1. Fetch all academic years on mount
2. Create → POST → refresh list
3. Edit → PUT → refresh list
4. Activate → PATCH `/activate` → refresh list (card status changes)
5. Delete → DELETE → refresh list

### Detail page
1. Fetch academic year by ID (includes terms)
2. Add/Edit/Delete term → refresh terms list
3. Activate → PATCH `/activate` → refresh header (status badge updates)

---

## Error Handling

| Scenario | Behavior |
|---|---|
| Activate when another Active year exists | 409 → toast: "Complete the current active year before activating a new one" |
| Delete Active or Completed year | 400 → toast: "Only planned academic years can be deleted" |
| Update a Completed year | 403 → toast: "Completed academic years cannot be modified" |
| Delete term with classes attached | 409 → toast: "Cannot delete — classes exist for this term" |
| Duplicate `yearName` | 409 (Prisma unique constraint) → toast: "An academic year with this name already exists" |
| Network errors | Generic error toast, form stays open |

---

## Permissions

All write operations require `Administrator` role — consistent with existing modules.

---

## Future Modules (out of scope here)

- **Active → Completed transition** — A separate workflow will expose `PATCH /:id/complete` to mark an Active year as Completed (e.g., at end-of-year close).
- **Enrollment module** — Creates `StudentGradeLevelHistory` records after payment verification.
- **Academic Progress module** — Handles promotion/retention logic.
