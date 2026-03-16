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
- Read-only enforcement in the grade levels module when a non-Active year is selected (includes section actions and student assignment controls)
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
- `Planned → Active`: via `PATCH /:id/activate` — 400 if year is not `Planned` (covers already-Active or Completed years), 409 if a different `Active` year already exists
- `Active → Completed`: out of scope; handled by a future workflow
- `Completed` years are fully immutable at the service layer — no edits, no deletion allowed via any endpoint. Note: the `activate` transaction resets `isCurrent = false` on all years via `updateMany` (including `Completed` years) — this is intentional and safe because `isCurrent` is always `false` on `Completed` years; the updateMany is effectively a no-op for them
- `Active` years: `yearName`, `startDate`, `endDate` are editable; status changes only via the dedicated transition endpoint
- `Planned` years: fully editable and deletable (hard delete — safe because no student data exists yet)
- `isCurrent` is a stored boolean that must be kept in sync manually by the service layer:
  - `activate` resets all years to `isCurrent = false`, then sets target to `isCurrent = true`
  - The future `complete` workflow will set `isCurrent = false` on the completed year
  - No other code should write `isCurrent` directly

---

## Data Model

### Schema changes required

Two changes to `backend/prisma/schema.prisma`:

1. `AcademicYear.status` default: change `@default(Active)` → `@default(Planned)`
2. `Class.termId` relation: change `onDelete: Cascade` → `onDelete: Restrict` — this prevents term deletion when classes exist, producing Prisma error code `P2003` which the service translates to a 409. Without this change, deleting a term would silently cascade-delete all classes, enrollments, grades, and attendance records.

Remaining models are sufficient with no other changes:

```
AcademicYear (yearName, startDate, endDate, isCurrent, status)
    └── Term (termName, startDate, endDate, isCurrent)
             └── Class [Restrict] → Enrollment → Grades, Attendance, etc.
```

Key constraints already in schema:
- `AcademicYear.yearName` is unique
- `Term` cascades delete from `AcademicYear` (deleting a year also deletes its terms — only safe for `Planned` years which have no classes)

---

## Backend

### Pre-requisite: fix global error handler

The existing global error handler in `backend/src/app.ts` always returns 500 and does not read `err.statusCode`. This is a pre-existing bug that also affects the grade level and section modules. It must be fixed before implementing any of the new endpoints, or every 400/403/409 this module throws will arrive at the frontend as a 500.

Required change (one line):
```ts
// Before
res.status(500).json({ error: err.message || 'Internal server error' });

// After
const status = (err as Error & { statusCode?: number }).statusCode ?? 500;
res.status(status).json({ error: err.message || 'Internal server error' });
```

### Pre-requisite: rewrite existing `create()` and `update()` in `academicYear.service.ts`

The existing `create()` passes `status` and `isCurrent` through from the request body. The existing `update()` does the same and has no `Completed` guard. Both must be **rewritten** (not just extended) as part of this feature to match the service layer logic below.

### Existing `/api/terms` router

A `/api/terms` router already exists with `GET /`, `POST /`, and `PUT /:id/set-current`. The new term CRUD endpoints in this feature are added to the **academic year router** as nested routes (`/api/academic-years/:id/terms`). The existing `/api/terms` router is **not removed** — it continues to serve `GET /` (list all terms, filterable by `?academicYearId`) and `PUT /:id/set-current`. The existing `POST /` on that router is deprecated in favor of the new nested endpoint and removed in this PR.

### Endpoints — academic years

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/academic-years` | Authenticated | List all — uses `_count: { select: { terms: true } }` to return `termCount` without full arrays **(updated)** |
| `GET` | `/api/academic-years/current` | Authenticated | Get current Active year with full `terms[]` — response shape intentionally different from list **(no change)** |
| `GET` | `/api/academic-years/:id` | Authenticated | Get single year with full `terms[]` **(new)** |
| `POST` | `/api/academic-years` | Admin | Create — always `Planned`, `isCurrent = false`; ignores any `status`/`isCurrent` in body **(updated)** |
| `PUT` | `/api/academic-years/:id` | Admin | Update — 403 if `Completed`; only updates `yearName`, `startDate`, `endDate`; ignores `status`/`isCurrent` **(updated)** |
| `DELETE` | `/api/academic-years/:id` | Admin | Hard delete — 400 if status is not `Planned` **(new)** |
| `PATCH` | `/api/academic-years/:id/activate` | Admin | `Planned → Active` — 400 if not `Planned` (including already-Active/Completed), 409 if a different Active year already exists **(new)** |

### Endpoints — terms (nested on academic year router)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/academic-years/:id/terms` | Authenticated | List terms for a year, ordered by `startDate` asc **(new)** |
| `POST` | `/api/academic-years/:id/terms` | Admin | Create term — 403 if year is `Completed` **(new)** |
| `PUT` | `/api/academic-years/:id/terms/:termId` | Admin | Update term — 403 if year is `Completed` **(new)** |
| `DELETE` | `/api/academic-years/:id/terms/:termId` | Admin | Delete term — 409 if classes exist **(new)** |

### Service layer logic

**`findAll()`**
- Uses Prisma `_count: { select: { terms: true } }` — returns `_count.terms` per year as `termCount`, not full term arrays

**`findById(id)`**
- Returns year with `include: { terms: true }` ordered by `startDate` asc
- Throws 404 if not found

**`create(data)`**
- Always sets `status = Planned`, `isCurrent = false` regardless of input body
- The Prisma `create()` call must pass `status: AcademicYearStatus.Planned` **explicitly** in the `data` object — do not omit it and rely on the schema default, as the migration may not be deployed when tests run
- Validates `startDate < endDate`; throws 400 if invalid

**`update(id, data)`**
- Throws 404 if year not found
- Throws 403 if `status === Completed`
- Validates `startDate < endDate` if both are provided; throws 400 if invalid
- Updates only `yearName`, `startDate`, `endDate` — `status` and `isCurrent` are never touched here

**`remove(id)`**
- Throws 404 if year not found
- Throws 400 if `status !== Planned`
- Hard delete (DB cascade handles Term and Section cleanup — safe because `Planned` years have no classes)
- **Forward-looking note:** This safety assumption holds only while the enrollment module has not yet created `StudentGradeLevelHistory` records for a `Planned` year (`StudentGradeLevelHistory.academicYearId` has `onDelete: Restrict`). Once the enrollment module ships, the delete guard may need a `StudentGradeLevelHistory` count check before proceeding.

**`activate(id)`**
- Throws 404 if year not found
- Throws 400 if `status !== Planned`
- Throws 409 if a different `Active` year already exists
- Transaction:
  1. `updateMany` all years: `isCurrent = false` (includes Completed years — safe no-op)
  2. Update target year: `status = Active`, `isCurrent = true`

**Term `findByYear(academicYearId)`**
- Returns terms ordered by `startDate` asc (404 check on the year is the caller's responsibility — done by the controller which fetches the year first)

**Term `create(academicYearId, data)`**
- Uses the `:id` path param passed from the controller to look up the parent year (avoids extra query)
- Throws 404 if year not found
- Throws 403 if `status === Completed`
- Validates `startDate < endDate`; throws 400 if invalid
- Validates term dates fall within parent year's date range; throws 400 if not

**Term `update(termId, academicYearId, data)`**
- Look up term by `termId` using `include: { academicYear: true }` — throws 404 if not found
- Verify `term.academicYearId === academicYearId` (path param); throws 404 if mismatch (term does not belong to this year)
- Throws 403 if `term.academicYear.status === Completed` (use the relation loaded in the same fetch — no second query)
- Validates `startDate < endDate` if both provided; throws 400 if invalid

**Term `remove(termId)`**
- Throws 404 if term not found
- Catches Prisma error code `P2003` (foreign key violation from `Class` Restrict) and re-throws as 409

---

## Frontend

### Routes

```
/academic-years          → List page
/academic-years/[id]     → Detail page
```

### List page (`/academic-years`)

- Card grid of all academic years (matches teachers module layout)
- Each card: `yearName`, date range, `termCount`, status badge (Planned=gray, Active=green, Completed=blue)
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
  - Delete blocked with toast if term is still in use (classes or period grades exist)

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
// Used by GET /api/academic-years (list) — includes termCount, not full terms array
interface AcademicYear {
  academicYearId: number;
  yearName: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  status: 'Active' | 'Completed' | 'Planned';
  termCount: number;
}

// Used by GET /api/academic-years/:id (detail) — includes full terms array
// Omits termCount because the detail endpoint returns terms[], not a count
interface AcademicYearDetail extends Omit<AcademicYear, 'termCount'> {
  terms: Term[];
}

// GET /api/academic-years/current returns the same shape as AcademicYearDetail
// (full terms[] included). Do NOT use AcademicYear list type for /current responses.
type AcademicYearCurrent = AcademicYearDetail;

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
- If true: render a read-only banner — *"Viewing [Year Name] — this year is read-only"* — and suppress **all write controls**: Add Grade Level, Edit Grade Level, Delete Grade Level, Add Section, Edit Section, Delete Section, and Assign Student (StudentAssignmentModal)
- No backend changes needed in grade-level routes; this is a frontend-only UX guard
- When no year param is present, default to the current (`isCurrent: true`) year — edit controls are shown normally
- **Required type change:** the local `AcademicYear` interface in `/frontend/src/types/gradeLevel.ts` currently lacks a `status` field. Add `status: 'Active' | 'Completed' | 'Planned'` to that interface, and ensure the `GET /api/academic-years` response (which now returns `termCount`) is handled — the grade levels page only uses `academicYearId`, `yearName`, `isCurrent`, and `status`, so the extra `termCount` field is harmlessly ignored

---

## Data Flow

### List page
1. Fetch all academic years on mount (`_count` response — no full term arrays)
2. Create → POST → refresh list
3. Edit → PUT → refresh list
4. Activate → PATCH `/activate` → refresh list (card status + isCurrent change)
5. Delete → DELETE → refresh list

### Detail page
1. Fetch academic year by ID (includes full terms array)
2. Add/Edit/Delete term → refresh terms list
3. Activate → PATCH `/activate` → refresh header (status badge updates)

---

## Error Handling

| Scenario | Behavior |
|---|---|
| Year not found (any endpoint) | 404 → toast: "Academic year not found" |
| Term not found (any endpoint) | 404 → toast: "Term not found" |
| Activate when another Active year exists | 409 → toast: "Complete the current active year before activating a new one" |
| Activate a non-Planned year (already Active or Completed) | 400 → toast: "This academic year cannot be activated" |
| Delete Active or Completed year | 400 → toast: "Only planned academic years can be deleted" |
| Update a Completed year | 403 → toast: "Completed academic years cannot be modified" |
| Create/update term on Completed year | 403 → toast: "Completed academic years cannot be modified" |
| Delete term that is still in use (classes or period grades exist) | 409 → toast: "Cannot delete this term — it is still in use" |
| Duplicate `yearName` | 409 (Prisma unique constraint) → toast: "An academic year with this name already exists" |
| Invalid date range (`startDate >= endDate`) | 400 → toast: "Start date must be before end date" |
| Term dates outside parent year range | 400 → toast: "Term dates must fall within the academic year" |
| Network errors | Generic error toast, form stays open |

---

## Permissions

All write operations require `Administrator` role — consistent with existing modules.

---

## Future Modules (out of scope here)

- **Active → Completed transition** — A separate workflow will expose `PATCH /:id/complete` to mark an Active year as Completed (sets `status = Completed`, `isCurrent = false`).
- **Enrollment module** — Creates `StudentGradeLevelHistory` records after payment verification.
- **Academic Progress module** — Handles promotion/retention logic.
