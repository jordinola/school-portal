# Classes UI Redesign Design

## Overview

Rework the Classes section for admin/teacher users:

1. **Classes list page** — replace the data table with a card grid (matching the student view's visual style)
2. **Class detail page** — add a third tab (Details) and rework the Materials tab with a two-view toggle

No backend changes are required. All changes are frontend-only.

---

## 1. Classes List Page (`classes/page.tsx`)

### Current state
Admin/teacher see a data table with inline Edit and Delete actions. The table links to `/classes/:id` via "View sessions".

### New behavior
Replace the table with a card grid. Keep the existing filters (academic year, grade level, section). Keep the "+ Add Class" button, still gated by `isAdmin` (unchanged). Admin and Teacher both see the same card layout.

### Card design (Option B — no schedule)

Each card has:
- **Indigo header strip**: class name (bold), grade level — section (subdued)
- **Body**: teacher name, academic year, enrolled count badge (purple pill — shows `cls.currentEnrollment` only, e.g., "24 enrolled")
- **Footer**: "View →" button (right-aligned) — navigates to `/classes/:id`

No Edit or Delete on the card. Those actions live in the Details tab.

**Note on label change:** The card uses the existing `view` key ("View" / "Ver" / "Voir"). The previous table used `viewSessions`. This is intentional — the card navigates to the full class detail page, not just the sessions panel.

### Loading and error states
- While loading: show a loading spinner/message in place of the grid
- On fetch error: show `t('loadError')` below the filters
- Empty state: `t('noClasses')` centered below the filters (unchanged)

### Grid layout
`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`

---

## 2. Class Detail Page (`classes/[classId]/page.tsx`)

### Tab order
**Details** | **Sessions** | **Materials**

Details is the new first tab; the page opens on Details by default. Sessions and Materials keep their current implementations.

Tabs are conditionally rendered (not hidden with CSS), so switching tabs unmounts the inactive tab component, naturally discarding any unsaved local state.

---

## 3. Details Tab (`ClassDetailsTab.tsx` — new component)

**Props:** `classId: number`, `classDetail: ClassDetail | null`, `isAdmin: boolean`, `onUpdated: () => void`

`classDetail` comes from the parent `page.tsx` fetch. When `classDetail` is `null` the tab shows a loading message — `null` can safely mean "loading" here because the parent already redirects (sets `notFound`) if the fetch fails. `ClassDetail` is defined in `frontend/src/types/classSession.ts`; the academic year id field is `classDetail.academicYear.academicYearId`.

### Read mode
Displays all class fields in a read-only layout:
- Class name
- Course (name + code)
- Teacher (first + last name)
- Grade level — Section
- Academic year
- Schedule slots (one per line: day · start–end · room if present)

**Admin-only** sees an **Edit** button (`t('editDetails')`) and a **Delete** button (top-right of the tab).
Teachers see the read-only view with no actions.

### Edit mode (admin only)
Clicking **Edit** replaces the read-only view with inline editable fields — no modal. Fields:
- Course (select)
- Grade level → Section (cascading selects)
- Teacher (select)
- Class name (text input)
- Max capacity (number input, optional)

`academicYearId` is **not** shown or editable; it is read from `classDetail.academicYear.academicYearId` and included silently in the PUT payload.

**Auto-suggest is suppressed**: the class name field is pre-populated with the existing name. The auto-populate-on-course+section-change effect from `ClassModal` must **not** be replicated.

**Save** button (`t('save')`): always enabled once edit mode is active. Sends `PUT /api/classes/:classId` with `{ courseId, sectionId, teacherId, academicYearId, className, maxCapacity }`. On success: show `t('saveSuccess')` as a brief inline message, call `onUpdated()` (parent re-fetches `classDetail`), then return to read mode. On 409: show `t('duplicateError')`. On other error: show `t('saveError')`. While in-flight: show `t('saving')` and disable the Save button.

**Cancel** button (`t('cancel')`): return to read mode immediately, discard all local state silently. No confirmation dialog.

**Navigation away during edit** (switching tabs, sidebar navigation): the tab unmounts, local state is discarded silently. No unsaved-changes warning.

### Delete (admin only)
Clicking **Delete** opens a confirmation modal overlay (same pattern as the current `deleteTarget` overlay in `classes/page.tsx` — fixed-position, `z-50`, centered card):
- Text: `t('deleteConfirm')`
- Shows class name for context
- Confirm button: `t('deleteClass')`
- On confirm: `DELETE /api/classes/:classId`
  - On 422: show `t('deleteBlocked')` inside the modal
  - On other error: show `t('deleteError')` inside the modal
  - On success: redirect to `/classes` (no success message needed; the list page reload is sufficient)

### i18n — new keys

| Key | EN | ES | FR |
|---|---|---|---|
| `detailsTab` | Details | Detalles | Détails |
| `editDetails` | Edit Details | Editar detalles | Modifier les détails |

Reuse existing: `save`, `saving`, `cancel`, `saveSuccess`, `saveError`, `duplicateError`, `course`, `teacher`, `gradeLevel`, `section`, `className`, `maxCapacity`, `selectCourse`, `selectTeacher`, `selectGradeLevel`, `selectSection`, `schedule`, `academicYear`, `deleteConfirm`, `deleteBlocked`, `deleteError`, `deleteClass`.

Loading state: while `classDetail === null`, the tab renders a simple loading message (no translation key needed — same pattern as inline `"Loading…"` used elsewhere on the page).

---

## 4. Materials Tab — reworked (`ClassMaterialsTab.tsx`)

### Teacher/Admin view — two views

The Materials tab manages a `view: 'supplyList' | 'statusUpdate'` state variable.

#### View A: Supply List (default, `view === 'supplyList'`)

Header row: `t('supplyList')` heading (left) + **"Update Status"** button (`t('updateStatus')`, right).

Below: same as the current supply list:
- List of supply items (name + delete button per row)
- Add item input + button
- Empty state: `t('noSupplyItems')`

The delivery grid table is **removed** permanently from this view.

#### View B: Status Update (`view === 'statusUpdate'`)

**Data loading:** Clicking "Update Status" triggers a fresh `GET /api/classes/:classId/class-materials/delivery` call. Show `t('saving')` (repurposed as a loading indicator) while in flight. On error: show `t('loadMaterialsError')` with the "← Back" link visible. On success: render the student accordion.

**Local status state:** Initialize `localStatuses: Record<string, MaterialDeliveryStatus>` from the loaded grid (key format: `"materialId:enrollmentId"`). On successful per-student save, update `localStatuses` for that student's entries so that re-expanding the row shows the just-saved values (no re-fetch needed).

Layout:
```
← Back            [statusUpdateHeading]

▶ Ana López            (collapsed)
▼ María García         (expanded)
    Notebook           [Pending ▼]
    Box of colors      [Delivered ▼]
    Ruler              [Partially Delivered ▼]
    [Save]   "Status saved"  ← inline, disappears when row collapses
▶ Carlos Pérez         (collapsed)
```

Rules:
- Only one student expanded at a time. Clicking a collapsed row expands it and collapses any currently open row.
- Each expanded student shows every supply material as a row with a `<select>` pre-populated from `localStatuses`.
- **Save button**: always enabled while a row is expanded (sends all materials for that student regardless of whether values changed). Label: `t('save')`. In-flight label: `t('saving')`.
- On save: `PUT /api/classes/:classId/class-materials/delivery` with `updates` = one entry per material × that `enrollmentId`. On success: update `localStatuses` for those entries, show `t('studentStatusSaved')` inline, collapse the row (success message collapses with it — no persistent toast). On error: show `t('studentStatusError')` inline; row stays expanded for retry.
- **Empty state** (grid has no rows): show `t('noEnrolledStudents')` below the heading. "← Back" is still visible.
- **"← Back"** (`← {t('backToSupplyList')}`): arrow glyph in JSX, translation string is the word only. Returns to View A, no API call.

### Student view
Unchanged — `MyMaterialsView` remains as-is.

### i18n — new keys

| Key | EN | ES | FR |
|---|---|---|---|
| `updateStatus` | Update Status | Actualizar Estado | Mettre à jour le statut |
| `backToSupplyList` | Back | Volver | Retour |
| `statusUpdateHeading` | Student Delivery Status | Estado de entrega por estudiante | État de remise par élève |
| `studentStatusSaved` | Status saved | Estado guardado | Statut enregistré |
| `studentStatusError` | Failed to save status | Error al guardar el estado | Erreur lors de la sauvegarde |

Reuse existing: `save`, `saving`, `studentColumn`, `noEnrolledStudents`, `loadMaterialsError`, `deliveryStatus.*`, `supplyList`, `addSupplyItem`, `supplyItemPlaceholder`, `noSupplyItems`, `deleteSupplyItem`.

---

## 5. File Map

| Action | File | Notes |
|---|---|---|
| Modify | `frontend/src/app/(dashboard)/classes/page.tsx` | Replace table with card grid; remove inline Edit/Delete |
| Modify | `frontend/src/app/(dashboard)/classes/[classId]/page.tsx` | Add Details tab, reorder tabs (Details first) |
| Create | `frontend/src/app/(dashboard)/classes/[classId]/ClassDetailsTab.tsx` | New Details tab component |
| Modify | `frontend/src/app/(dashboard)/classes/[classId]/ClassMaterialsTab.tsx` | Rework teacher view to two-view toggle |
| Modify | `frontend/public/locales/en/classes.json` | Add new keys |
| Modify | `frontend/public/locales/es/classes.json` | Add new keys |
| Modify | `frontend/public/locales/fr/classes.json` | Add new keys |

`ClassModal.tsx` is kept as-is for creating new classes via the "+ Add Class" button.

---

## 6. Out of scope

- No backend changes
- No changes to the Sessions tab or session-related components
- No changes to the student view of the classes list (`StudentClassCards`) or the class detail student experience
- Schedule is shown in the Details tab (read mode) but not on the card
