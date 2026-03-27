# Student Materials View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire up the student-facing read-only view inside the `ClassMaterialsTab` that was scaffolded in Plan 1, and verify that session materials (from Plan 2) are already accessible to students.

**Architecture:** Plan 1 created `ClassMaterialsTab` with `MyMaterialsView` already complete. Plan 2 updated `SessionMaterials` to correctly render all material types for students. This plan only adds missing pieces: confirming the student session detail route is accessible, and verifying the end-to-end student flow works.

**Tech Stack:** TypeScript, Next.js App Router, Express 5, react-i18next

**Prerequisites:** Plan 1 AND Plan 2 must be fully merged and deployed before this plan.

---

## Prerequisite Checklist

Before starting any task, verify:

- [ ] `class_materials` table exists in the database (Plan 1 migration applied)
- [ ] `student_material_deliveries` table exists (Plan 1 migration applied)
- [ ] `CourseMaterial.externalUrl` column exists (Plan 2 migration applied)
- [ ] `CourseMaterial.notes` column exists (Plan 2 migration applied)
- [ ] `GET /api/classes/:classId/class-materials/my-status` endpoint responds (Plan 1 backend)
- [ ] `ClassMaterialsTab.tsx` exists with `MyMaterialsView` (Plan 1 frontend)
- [ ] `SessionMaterials.tsx` handles `BookPages`, `Presentation`, `Link` types (Plan 2 frontend)

---

## File Map

| Action | Path | Responsibility |
|---|---|---|
| Verify/Modify | `backend/src/routes/class.routes.ts` | Confirm `getSession` route is accessible to enrolled students |
| Verify/Modify | `backend/src/services/classSession.service.ts` | Confirm `getSession` does not block students |

> Note: If both Plans 1 and 2 were implemented correctly, no new files need to be created for Plan 3. The student materials view (`MyMaterialsView`) was already implemented as part of Plan 1's `ClassMaterialsTab.tsx`. This plan is primarily a verification and integration task.

---

### Task 1: Verify student access to session detail

**Files:**
- Verify: `backend/src/routes/class.routes.ts`
- Verify: `backend/src/services/classSession.service.ts`

The student needs to call `GET /api/classes/:classId/sessions/:sessionId` to see session materials. Verify it is not restricted to teachers/admins only.

- [ ] **Step 1: Check route authorization**

In `backend/src/routes/class.routes.ts`, find:

```ts
router.get('/:classId/sessions/:sessionId', authenticate, sessionController.getSession);
```

Confirm it uses only `authenticate` and does **not** have `authorize('Teacher', 'Administrator')`. If it has an `authorize` call, remove it — any authenticated user should be able to read session detail (authorization is enforced by enrollment checks in the service if needed).

- [ ] **Step 2: Check service for role restrictions**

Open `backend/src/services/classSession.service.ts` and read `getSession`. Confirm it only validates that the session exists and belongs to the class — it does not check the caller's role. No changes needed if that is the case.

- [ ] **Step 3: Verify student can see `my-status` endpoint**

In `backend/src/routes/class.routes.ts`, confirm the route registered in Plan 1 (using the `/class-materials` prefix to avoid conflicts with the legacy `/materials` route):

```ts
router.get('/:classId/class-materials/my-status', authenticate, classMaterialController.getMyStatus);
```

This route has no `authorize` call — any authenticated user can call it, but the service enforces that the user is enrolled. This is correct.

- [ ] **Step 4: Commit if any changes were needed**

If no changes were required (the routes were already correct), no commit needed. If you had to remove an `authorize` call:

```bash
git add backend/src/routes/class.routes.ts
git commit -m "fix(backend): allow enrolled students to access session detail endpoint"
```

---

### Task 2: Verify translation keys are present

All translation keys needed for the student view were defined in Plan 1. This task confirms they are present in all three locales.

- [ ] **Step 1: Check English locale**

Open `frontend/public/locales/en/classes.json` and confirm these keys exist:
- `materialsTab`
- `myMaterials`
- `noMyMaterials`
- `loadMaterialsError`
- `deliveryStatus.Pending`
- `deliveryStatus.PartiallyDelivered`
- `deliveryStatus.Delivered`

- [ ] **Step 2: Check Spanish locale**

Open `frontend/public/locales/es/classes.json` and confirm the same keys exist.

- [ ] **Step 3: Check French locale**

Open `frontend/public/locales/fr/classes.json` and confirm the same keys exist.

If any keys are missing, add them using the translations from Plan 1's Task 6.

- [ ] **Step 4: Commit if any keys were missing**

```bash
git add frontend/public/locales/
git commit -m "i18n: add missing student materials translation keys"
```

---

### Task 3: End-to-end student flow verification

- [ ] **Step 1: Start the full stack**

```bash
# Terminal 1
cd backend && pnpm dev

# Terminal 2
cd frontend && pnpm dev
```

- [ ] **Step 2: Log in as a teacher and set up test data**

1. Add at least 2 supply items to a class (via the Materials tab).
2. Mark delivery status for an enrolled student (e.g., one Delivered, one Pending).
3. Add a session with at least one material of each type (BookPages, Link, and a Presentation if a file is available).

- [ ] **Step 3: Log in as a student enrolled in that class**

Navigate to the class detail page.

Verify the **Materials tab**:
- The tab label reads the translated `materialsTab` key (e.g., "Materials" / "Materiales" / "Matériaux").
- Supply items are listed with their delivery status badges.
- No "Add item", "Delete", or save buttons are visible.
- The delivery grid is not shown to students.

- [ ] **Step 4: Verify session materials**

Click a class session that has materials attached.

Verify:
- BookPages material: shows the `notes` text (page reference), no link.
- Link material: shows "Open" link, opens in new tab.
- Presentation material: shows "View" and "Download" buttons. "View" opens the modal (Viewer may fail on localhost — download fallback must appear).
- No "Delete" or "Add material" buttons visible for students.

- [ ] **Step 5: Run final test suite**

```bash
cd backend
pnpm test
```

Expected: All tests pass.

- [ ] **Step 6: Final commit**

Stage only files that were actually changed during this plan (routes or locale files if any keys were missing):

```bash
git add backend/src/routes/class.routes.ts
git add frontend/public/locales/
git commit -m "feat: complete student materials view integration (Plan 3)"
```

If no files were changed (everything was already correct from Plans 1 and 2), skip the commit.

---

### Done

All three plans are now complete:
- **Plan 1**: Class supply list + per-student delivery tracking
- **Plan 2**: Session material inline form + file upload
- **Plan 3**: Student read-only materials view (this plan)
