# Plan 1 — Class Materials (Supply List + Delivery Tracking)

**Date:** 2026-03-24
**Branch:** feat/013-implement-class-session-materials
**Execution order:** Must be implemented before Plan 3.

---

## Goal

Allow admins/teachers to manage a plain-text supply list per class (e.g., "2 books", "1 box of colors") and track delivery status per enrolled student. Students can view their own delivery status from their class detail page.

---

## Schema Changes

Two new models added to `backend/prisma/schema.prisma`. No existing models are modified.

```prisma
model ClassMaterial {
  id        Int      @id @default(autoincrement())
  classId   Int      @map("class_id")
  name      String   @db.VarChar(300)
  sortOrder Int      @default(0) @map("sort_order")  // reserved for future reordering; v1 always 0
  createdAt DateTime @default(now()) @map("created_at")

  class      Class                     @relation(fields: [classId], references: [classId], onDelete: Cascade)
  deliveries StudentMaterialDelivery[]

  @@map("class_materials")
}

enum MaterialDeliveryStatus {
  Pending
  PartiallyDelivered
  Delivered
}

model StudentMaterialDelivery {
  id              Int                    @id @default(autoincrement())
  classMaterialId Int                    @map("class_material_id")
  enrollmentId    Int                    @map("enrollment_id")
  status          MaterialDeliveryStatus @default(Pending)
  updatedAt       DateTime               @updatedAt @map("updated_at")
  updatedBy       Int                    @map("updated_by")

  classMaterial ClassMaterial @relation(fields: [classMaterialId], references: [id], onDelete: Cascade)
  enrollment    Enrollment    @relation(fields: [enrollmentId], references: [enrollmentId], onDelete: Cascade)
  updater       User          @relation(fields: [updatedBy], references: [userId], onDelete: Restrict)

  @@unique([classMaterialId, enrollmentId])
  @@map("student_material_deliveries")
}
```

Add `classMaterials ClassMaterial[]` relation to the `Class` model.
Add `materialDeliveries StudentMaterialDelivery[]` relation to the `Enrollment` model.
Add `materialDeliveryUpdates StudentMaterialDelivery[]` relation to the `User` model.

---

## Backend

### New service: `backend/src/services/classMaterial.service.ts`

- `listMaterials(classId)` — returns all `ClassMaterial` records for a class, ordered by `sortOrder ASC, createdAt ASC` (tiebreaker ensures deterministic creation order since `sortOrder` defaults to 0 for all items in v1).
- `createMaterial(classId, name)` — creates a new supply item. Validates `name` is non-empty and at most 300 characters.
- `deleteMaterial(materialId, classId)` — deletes a supply item (cascades to deliveries).
- `getDeliveryGrid(classId)` — returns all enrolled students × all class materials with their current delivery status. Rows = students (from `Enrollment` where `status = Enrolled`), columns = materials. Missing `StudentMaterialDelivery` records are treated as `Pending`.
- `bulkUpsertDeliveries(classId, updates: Array<{ classMaterialId, enrollmentId, status }>, updatedBy)` — upserts delivery records in a transaction. Validates that all `enrollmentId`s and `classMaterialId`s belong to the given `classId` before writing.

### New routes: `backend/src/routes/classMaterial.routes.ts`

Routes must be registered in this exact order to prevent Express from matching static path segments (`delivery`, `my-status`) against the dynamic `:materialId` parameter:

```
GET    /api/classes/:classId/materials            → list supply items
POST   /api/classes/:classId/materials            → add supply item (admin/teacher)
GET    /api/classes/:classId/materials/delivery   → delivery grid (admin/teacher)      ← static, before /:materialId
PUT    /api/classes/:classId/materials/delivery   → bulk upsert delivery statuses       ← static, before /:materialId
GET    /api/classes/:classId/materials/my-status  → student's own delivery statuses    ← static, before /:materialId
DELETE /api/classes/:classId/materials/:materialId → remove supply item (admin/teacher) ← dynamic, must be last
```

Authorization: edit/delivery endpoints require the authenticated user to be Administrator or the class's assigned teacher. The `my-status` endpoint requires the user to be an enrolled student of that class.

### New controller: `backend/src/controllers/classMaterial.controller.ts`

Follows the Express 5 pattern (`Promise<void>`, bracket notation for `req.params`).

---

## Frontend

### New tab in Class Detail page

In `frontend/src/app/(dashboard)/classes/[classId]/page.tsx`, add a `materials` tab to the existing tab list. Use i18n key `classes:materialsTab`.

### New component: `ClassMaterialsTab.tsx`

Located at `frontend/src/app/(dashboard)/classes/[classId]/ClassMaterialsTab.tsx`.

**Teacher/Admin view:**

Two sections rendered vertically:

1. **Supply List panel** — displays existing items as a simple list. Inline "add item" text input at the bottom (like homework/assignment inline forms). Each item has a delete button. No drag-to-reorder in v1 — items ordered by creation.

2. **Delivery Tracking panel** — a table where rows are enrolled students and columns are supply items. Each cell shows a `<select>` with three options: Pending / Partially Delivered / Delivered. A "Save" button at the bottom of the table bulk-saves all changes. Loading/saving states use i18n strings.

**Student view:**

A read-only list. Each supply item is shown with the student's own delivery status as a colored badge:
- Pending → gray
- Partially Delivered → amber
- Delivered → green

### New frontend type: `frontend/src/types/classMaterial.ts`

```ts
export type MaterialDeliveryStatus = 'Pending' | 'PartiallyDelivered' | 'Delivered';

export interface ClassMaterial {
  id: number;
  classId: number;
  name: string;
  sortOrder: number;
  createdAt: string;
}

export interface DeliveryGridRow {
  enrollmentId: number;
  studentName: string;
  statuses: Record<number, MaterialDeliveryStatus>; // key = classMaterialId
}

export interface MyMaterialStatus {
  classMaterialId: number;
  materialName: string;
  status: MaterialDeliveryStatus;
}
```

---

## Translations

All three locales (en, es, fr) must be updated. The `classes` namespace is extended — no new namespace file needed.

**New keys in `classes.json` (all three locales):**

```json
{
  "materialsTab": "Materials",
  "supplyList": "Supply List",
  "addSupplyItem": "+ Add item",
  "supplyItemPlaceholder": "e.g. 2 books, 1 box of colors",
  "noSupplyItems": "No supply items added yet.",
  "deleteSupplyItem": "Delete",
  "deliveryTracking": "Delivery Tracking",
  "saveDelivery": "Save",
  "savingDelivery": "Saving...",
  "deliverySuccess": "Delivery statuses saved",
  "deliveryError": "Failed to save delivery statuses",
  "studentColumn": "Student",
  "deliveryStatus": {
    "Pending": "Pending",
    "PartiallyDelivered": "Partially Delivered",
    "Delivered": "Delivered"
  },
  "myMaterials": "My Materials",
  "noMyMaterials": "No required materials for this class.",
  "loadMaterialsError": "Failed to load materials."
}
```

---

## Migration

New Prisma migration: `add_class_materials_and_delivery_tracking`.

---

## Out of Scope

- Reordering supply items (drag-and-drop) — deferred.
- Per-item notes or quantities as structured data — name is free text, quantity is part of the string.
- Notifications to students when delivery status changes.
