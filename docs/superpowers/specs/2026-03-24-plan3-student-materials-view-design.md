# Plan 3 — Student Materials View

**Date:** 2026-03-24
**Branch:** feat/013-implement-class-session-materials
**Execution order:** Must be implemented after Plan 1 AND Plan 2.

---

## Goal

Give students a read-only view of their materials from their class detail page:
1. **Class supply list** — see which required items have been marked as Delivered / Partially Delivered / Pending for them.
2. **Session materials** — already accessible from session detail (no new work required here beyond ensuring Plan 2's material types render correctly for students).

---

## Schema Changes

None. All data is already available via endpoints defined in Plans 1 and 2.

---

## Backend

### Existing endpoint reused (Plan 1)

`GET /api/classes/:classId/materials/my-status` — returns the student's own delivery status per supply item. Defined in Plan 1. No changes needed here.

### Existing endpoint reused (Plan 2)

`GET /api/classes/:classId/sessions/:sessionId` — already returns `materials[]`. Students enrolled in the class can call this. No changes needed.

### Authorization note

The `my-status` endpoint from Plan 1 must validate that the requesting user is a student enrolled in `classId`. If not enrolled, return 403. This is already specified in Plan 1 but called out here for clarity.

---

## Frontend

### Class detail page — student's Materials tab

The `Materials` tab added to the class detail page in Plan 1 already conditionally renders based on role:
- Admin/Teacher → supply list management + delivery tracking grid.
- Student → read-only `MyMaterialsView`.

This plan implements `MyMaterialsView` within `ClassMaterialsTab.tsx`.

**`MyMaterialsView` component behavior:**

Fetches from `GET /api/classes/:classId/materials/my-status` on mount.

Renders a simple list:
```
Required Materials

• 2 books            [Delivered ✓]
• 1 box of colors    [Partially Delivered ~]
• 2 packages paper   [Pending ○]
```

Each item shows:
- Material name (plain text)
- Status badge:
  - `Delivered` → green badge
  - `PartiallyDelivered` → amber badge
  - `Pending` → gray badge

If the class has no supply items: show `classes:noMyMaterials` message.

No edit capability — read only.

### Session materials (student view)

Before implementing: verify that the existing session detail route (`/classes/[classId]/sessions/[sessionId]`) is accessible to enrolled students, not just teachers/admins. If any route guard restricts access to teacher role only, it must be updated to also allow enrolled students. This check should be done at the start of Plan 3 implementation.

Session materials are already rendered in `SessionMaterials.tsx` and visible to students accessing the session detail. Plan 2 updates that component to handle all material types (BookPages, Presentation with viewer, Link). No additional work is needed in this plan for session materials.

The student sees:
- **BookPages**: label only.
- **Presentation**: "View" button (Google Docs Viewer iframe modal) + "Download" fallback.
- **Link**: "Open" link.

The delete button is hidden for students (teacher/admin only check already in Plan 2).

---

## Translations

No new translation keys required. All keys needed are already defined in Plans 1 and 2.

Verify that the following keys exist in all three locales (en, es, fr) after Plans 1 and 2 are merged:
- `classes:materialsTab`
- `classes:myMaterials`
- `classes:noMyMaterials`
- `classes:deliveryStatus.Pending`
- `classes:deliveryStatus.PartiallyDelivered`
- `classes:deliveryStatus.Delivered`
- `classes:loadMaterialsError` (defined in Plan 1)

---

## Dependency Checklist

Before implementing Plan 3, verify:
- [ ] `ClassMaterial` and `StudentMaterialDelivery` models exist in the database (Plan 1 migration applied).
- [ ] `GET /api/classes/:classId/materials/my-status` endpoint is live (Plan 1 backend).
- [ ] `ClassMaterialsTab.tsx` exists with the role-conditional rendering stub (Plan 1 frontend).
- [ ] `CourseMaterial.externalUrl` field exists (Plan 2 migration applied).
- [ ] `CourseMaterial.notes` field exists (Plan 2 migration applied) — required for `BookPages` type rendering.
- [ ] `SessionMaterials.tsx` handles `BookPages`, `Presentation`, and `Link` types (Plan 2 frontend).

---

## Out of Scope

- Student view of the full delivery grid for other students.
- Filtering/searching materials.
- Push notifications when delivery status changes.
