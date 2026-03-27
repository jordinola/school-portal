# Class Materials — Supply List & Delivery Tracking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a plain-text supply list per class with per-student delivery tracking (Pending / Partially Delivered / Delivered), accessible from a new Materials tab in the class detail page.

**Architecture:** Two new Prisma models (`ClassMaterial`, `StudentMaterialDelivery`) with a new service/controller/routes layer following the existing class sub-route pattern. The class detail page gains a new Materials tab that renders management UI for teachers/admins and a read-only status view for students.

**Tech Stack:** TypeScript, Express 5, Prisma 7, Next.js App Router, react-hook-form, react-i18next (en/es/fr)

---

## File Map

| Action | Path | Responsibility |
|---|---|---|
| Modify | `backend/prisma/schema.prisma` | Add ClassMaterial, StudentMaterialDelivery, MaterialDeliveryStatus |
| Modify | `backend/src/__tests__/setup.ts` | Add classMaterial + studentMaterialDelivery prisma mocks |
| Create | `backend/src/services/classMaterial.service.ts` | Business logic: CRUD, delivery grid, my-status |
| Create | `backend/src/__tests__/classMaterial.test.ts` | Unit tests for service |
| Create | `backend/src/controllers/classMaterial.controller.ts` | HTTP handlers |
| Modify | `backend/src/routes/class.routes.ts` | Wire class-material routes (static before dynamic) |
| Create | `frontend/src/types/classMaterial.ts` | TypeScript types |
| Modify | `frontend/public/locales/en/classes.json` | English keys |
| Modify | `frontend/public/locales/es/classes.json` | Spanish keys |
| Modify | `frontend/public/locales/fr/classes.json` | French keys |
| Create | `frontend/src/app/(dashboard)/classes/[classId]/ClassMaterialsTab.tsx` | Tab component (teacher+student views) |
| Modify | `frontend/src/app/(dashboard)/classes/[classId]/page.tsx` | Add Materials tab |

---

### Task 1: Prisma schema — add models and enum

**Files:**
- Modify: `backend/prisma/schema.prisma`

- [ ] **Step 1: Add the enum and two new models to the schema**

Open `backend/prisma/schema.prisma`. After the existing `model ClassSession { ... }` block, add:

```prisma
enum MaterialDeliveryStatus {
  Pending
  PartiallyDelivered
  Delivered
}

model ClassMaterial {
  id        Int      @id @default(autoincrement())
  classId   Int      @map("class_id")
  name      String   @db.VarChar(300)
  sortOrder Int      @default(0) @map("sort_order")
  createdAt DateTime @default(now()) @map("created_at")

  class      Class                     @relation(fields: [classId], references: [classId], onDelete: Cascade)
  deliveries StudentMaterialDelivery[]

  @@map("class_materials")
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
  updater       User          @relation("MaterialDeliveryUpdater", fields: [updatedBy], references: [userId], onDelete: Restrict)

  @@unique([classMaterialId, enrollmentId])
  @@map("student_material_deliveries")
}
```

- [ ] **Step 2: Add relations to existing models**

In the `Class` model block, add inside the model body (with the other relation fields):
```prisma
  classMaterials ClassMaterial[]
```

In the `Enrollment` model block, add:
```prisma
  materialDeliveries StudentMaterialDelivery[]
```

In the `User` model block, add:
```prisma
  materialDeliveryUpdates StudentMaterialDelivery[] @relation("MaterialDeliveryUpdater")
```

- [ ] **Step 3: Run the migration**

```bash
cd backend
pnpm exec prisma migrate dev --name add_class_materials_and_delivery_tracking
```

Expected: Migration created and applied. `prisma generate` runs automatically (via `postinstall`).

- [ ] **Step 4: Verify**

```bash
pnpm exec prisma studio
```

Check that `class_materials` and `student_material_deliveries` tables exist. Then close Prisma Studio (Ctrl+C).

- [ ] **Step 5: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations/
git commit -m "feat(db): add ClassMaterial and StudentMaterialDelivery models"
```

---

### Task 2: Update test setup with new Prisma mocks

**Files:**
- Modify: `backend/src/__tests__/setup.ts`

- [ ] **Step 1: Add mocks for the two new models**

In `setup.ts`, inside the `jest.mock('../lib/prisma', () => ({ prisma: { ... } }))` object, add these two entries alongside the existing ones:

```ts
    classMaterial: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    studentMaterialDelivery: {
      findMany: jest.fn(),
      upsert: jest.fn(),
    },
```

- [ ] **Step 2: Run existing tests to ensure nothing broke**

```bash
cd backend
pnpm test
```

Expected: All existing tests pass.

- [ ] **Step 3: Commit**

```bash
git add backend/src/__tests__/setup.ts
git commit -m "test: add prisma mocks for classMaterial and studentMaterialDelivery"
```

---

### Task 3: Service — write failing tests first

**Files:**
- Create: `backend/src/__tests__/classMaterial.test.ts`

- [ ] **Step 1: Create the test file**

```ts
import { prisma } from '../lib/prisma';
import * as service from '../services/classMaterial.service';

const mockClass = { classId: 1, teacherId: 5 };
const mockMaterial = { id: 1, classId: 1, name: '2 books', sortOrder: 0, createdAt: new Date() };
const mockEnrollment = { enrollmentId: 10, classId: 1, status: 'Enrolled', studentId: 100 };

describe('ClassMaterial Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('listMaterials', () => {
    it('returns materials ordered by sortOrder ASC, createdAt ASC', async () => {
      (prisma.classMaterial.findMany as jest.Mock).mockResolvedValue([mockMaterial]);
      const result = await service.listMaterials(1);
      expect(prisma.classMaterial.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { classId: 1 },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        })
      );
      expect(result).toHaveLength(1);
    });
  });

  describe('createMaterial', () => {
    it('creates a supply item', async () => {
      (prisma.classMaterial.create as jest.Mock).mockResolvedValue(mockMaterial);
      const result = await service.createMaterial(1, '2 books');
      expect(result).toMatchObject({ name: '2 books' });
    });

    it('rejects empty name with 400', async () => {
      await expect(service.createMaterial(1, '  ')).rejects.toMatchObject({ statusCode: 400 });
    });

    it('rejects name exceeding 300 chars with 400', async () => {
      await expect(service.createMaterial(1, 'x'.repeat(301))).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  describe('deleteMaterial', () => {
    it('deletes a material that belongs to the class', async () => {
      (prisma.classMaterial.findUnique as jest.Mock).mockResolvedValue(mockMaterial);
      (prisma.classMaterial.delete as jest.Mock).mockResolvedValue(mockMaterial);
      await service.deleteMaterial(1, 1);
      expect(prisma.classMaterial.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it('rejects with 404 when material not found', async () => {
      (prisma.classMaterial.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(service.deleteMaterial(1, 99)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('rejects with 403 when material belongs to different class', async () => {
      (prisma.classMaterial.findUnique as jest.Mock).mockResolvedValue({ ...mockMaterial, classId: 99 });
      await expect(service.deleteMaterial(1, 1)).rejects.toMatchObject({ statusCode: 403 });
    });
  });

  describe('getDeliveryGrid', () => {
    it('returns rows with Pending status when no delivery record exists', async () => {
      (prisma.classMaterial.findMany as jest.Mock).mockResolvedValue([mockMaterial]);
      (prisma.enrollment.findMany as jest.Mock).mockResolvedValue([{
        ...mockEnrollment,
        student: { user: { firstName: 'Ana', lastName: 'García' } },
      }]);
      (prisma.studentMaterialDelivery.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.getDeliveryGrid(1);

      expect(result.materials).toHaveLength(1);
      expect(result.rows).toHaveLength(1);
      expect(result.rows[0].statuses[1]).toBe('Pending');
    });
  });

  describe('bulkUpsertDeliveries', () => {
    it('upserts only records whose materialId and enrollmentId belong to the class', async () => {
      (prisma.classMaterial.findMany as jest.Mock).mockResolvedValue([mockMaterial]);
      (prisma.enrollment.findMany as jest.Mock).mockResolvedValue([mockEnrollment]);
      (prisma.$transaction as jest.Mock).mockResolvedValue([{}]);

      const result = await service.bulkUpsertDeliveries(1, [
        { classMaterialId: 1, enrollmentId: 10, status: 'Delivered' },
        { classMaterialId: 1, enrollmentId: 999, status: 'Delivered' }, // invalid
      ], 42);

      expect(result.updated).toBe(1);
    });
  });

  describe('getMyStatus', () => {
    it('returns delivery statuses for the authenticated student', async () => {
      (prisma.enrollment.findFirst as jest.Mock).mockResolvedValue(mockEnrollment);
      (prisma.classMaterial.findMany as jest.Mock).mockResolvedValue([mockMaterial]);
      (prisma.studentMaterialDelivery.findMany as jest.Mock).mockResolvedValue([
        { classMaterialId: 1, status: 'Delivered' },
      ]);

      const result = await service.getMyStatus(1, 100);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({ classMaterialId: 1, materialName: '2 books', status: 'Delivered' });
    });

    it('returns Pending for items with no delivery record', async () => {
      (prisma.enrollment.findFirst as jest.Mock).mockResolvedValue(mockEnrollment);
      (prisma.classMaterial.findMany as jest.Mock).mockResolvedValue([mockMaterial]);
      (prisma.studentMaterialDelivery.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.getMyStatus(1, 100);

      expect(result[0].status).toBe('Pending');
    });

    it('rejects with 403 when student is not enrolled', async () => {
      (prisma.enrollment.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(service.getMyStatus(1, 100)).rejects.toMatchObject({ statusCode: 403 });
    });
  });
});
```

- [ ] **Step 2: Run tests to confirm they all fail**

```bash
cd backend
pnpm test -- --testPathPattern=classMaterial
```

Expected: All tests fail with "Cannot find module '../services/classMaterial.service'".

---

### Task 4: Service — implement

**Files:**
- Create: `backend/src/services/classMaterial.service.ts`

- [ ] **Step 1: Implement the service**

```ts
import { prisma } from '../lib/prisma';
import { MaterialDeliveryStatus } from '@prisma/client';

interface AppError extends Error { statusCode: number }
function makeError(message: string, statusCode: number): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  return err;
}

export async function listMaterials(classId: number) {
  return prisma.classMaterial.findMany({
    where: { classId },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
}

export async function createMaterial(classId: number, name: string) {
  const trimmed = name.trim();
  if (!trimmed) throw makeError('Material name cannot be empty', 400);
  if (trimmed.length > 300) throw makeError('Material name cannot exceed 300 characters', 400);
  return prisma.classMaterial.create({
    data: { classId, name: trimmed },
  });
}

export async function deleteMaterial(materialId: number, classId: number) {
  const existing = await prisma.classMaterial.findUnique({ where: { id: materialId } });
  if (!existing) throw makeError('Material not found', 404);
  if (existing.classId !== classId) throw makeError('Material does not belong to this class', 403);
  await prisma.classMaterial.delete({ where: { id: materialId } });
}

export async function getDeliveryGrid(classId: number) {
  const [materials, enrollments] = await Promise.all([
    listMaterials(classId),
    prisma.enrollment.findMany({
      where: { classId, status: 'Enrolled' },
      include: { student: { include: { user: { select: { firstName: true, lastName: true } } } } },
      orderBy: { student: { user: { lastName: 'asc' } } },
    }),
  ]);

  const deliveries = await prisma.studentMaterialDelivery.findMany({
    where: { classMaterialId: { in: materials.map((m) => m.id) } },
  });

  const deliveryMap = new Map<string, MaterialDeliveryStatus>();
  for (const d of deliveries) {
    deliveryMap.set(`${d.classMaterialId}:${d.enrollmentId}`, d.status);
  }

  const rows = enrollments.map((e) => ({
    enrollmentId: e.enrollmentId,
    studentName: `${e.student.user.firstName} ${e.student.user.lastName}`,
    statuses: Object.fromEntries(
      materials.map((m) => [m.id, deliveryMap.get(`${m.id}:${e.enrollmentId}`) ?? 'Pending'])
    ) as Record<number, MaterialDeliveryStatus>,
  }));

  return { materials, rows };
}

export async function bulkUpsertDeliveries(
  classId: number,
  updates: Array<{ classMaterialId: number; enrollmentId: number; status: string }>,
  updatedBy: number
) {
  const [validMaterials, validEnrollments] = await Promise.all([
    prisma.classMaterial.findMany({ where: { classId }, select: { id: true } }),
    prisma.enrollment.findMany({ where: { classId, status: 'Enrolled' }, select: { enrollmentId: true } }),
  ]);

  const validMaterialIds = new Set(validMaterials.map((m) => m.id));
  const validEnrollmentIds = new Set(validEnrollments.map((e) => e.enrollmentId));

  const safeUpdates = updates.filter(
    (u) => validMaterialIds.has(u.classMaterialId) && validEnrollmentIds.has(u.enrollmentId)
  );

  await prisma.$transaction(
    safeUpdates.map((u) =>
      prisma.studentMaterialDelivery.upsert({
        where: { classMaterialId_enrollmentId: { classMaterialId: u.classMaterialId, enrollmentId: u.enrollmentId } },
        create: {
          classMaterialId: u.classMaterialId,
          enrollmentId: u.enrollmentId,
          status: u.status as MaterialDeliveryStatus,
          updatedBy,
        },
        update: {
          status: u.status as MaterialDeliveryStatus,
          updatedBy,
        },
      })
    )
  );

  return { updated: safeUpdates.length };
}

export async function getMyStatus(classId: number, userId: number) {
  const enrollment = await prisma.enrollment.findFirst({
    where: { student: { userId }, classId },
    select: { enrollmentId: true },
  });
  if (!enrollment) throw makeError('You are not enrolled in this class', 403);

  const materials = await listMaterials(classId);
  const deliveries = await prisma.studentMaterialDelivery.findMany({
    where: {
      enrollmentId: enrollment.enrollmentId,
      classMaterialId: { in: materials.map((m) => m.id) },
    },
  });

  const deliveryMap = new Map(deliveries.map((d) => [d.classMaterialId, d.status]));

  return materials.map((m) => ({
    classMaterialId: m.id,
    materialName: m.name,
    status: (deliveryMap.get(m.id) ?? 'Pending') as MaterialDeliveryStatus,
  }));
}
```

- [ ] **Step 2: Run tests — all should pass**

```bash
cd backend
pnpm test -- --testPathPattern=classMaterial
```

Expected: All 10 tests pass.

- [ ] **Step 3: Commit**

```bash
git add backend/src/services/classMaterial.service.ts backend/src/__tests__/classMaterial.test.ts
git commit -m "feat(backend): add classMaterial service with delivery tracking"
```

---

### Task 5: Controller and routes

**Files:**
- Create: `backend/src/controllers/classMaterial.controller.ts`
- Modify: `backend/src/routes/class.routes.ts`

- [ ] **Step 1: Create the controller**

```ts
/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import * as service from '../services/classMaterial.service';

function getUser(req: Request) {
  if (!req.user) throw new Error('Unauthenticated');
  return req.user;
}

export async function listMaterials(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const data = await service.listMaterials(classId);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function createMaterial(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const { name } = req.body as { name: string };
    const data = await service.createMaterial(classId, name ?? '');
    res.status(201).json({ data });
  } catch (err) { next(err); }
}

export async function deleteMaterial(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const materialId = parseInt(req.params['materialId'] as string, 10);
    await service.deleteMaterial(materialId, classId);
    res.json({ message: 'Deleted' });
  } catch (err) { next(err); }
}

export async function getDeliveryGrid(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const data = await service.getDeliveryGrid(classId);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function bulkUpsertDeliveries(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const user = getUser(req);
    const { updates } = req.body as {
      updates: Array<{ classMaterialId: number; enrollmentId: number; status: string }>;
    };
    const data = await service.bulkUpsertDeliveries(classId, updates ?? [], user.userId);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function getMyStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const user = getUser(req);
    const data = await service.getMyStatus(classId, user.userId);
    res.json({ data });
  } catch (err) { next(err); }
}
```

- [ ] **Step 2: Register routes in `class.routes.ts`**

Add the following import at the top of `class.routes.ts` alongside the existing imports:

```ts
import * as classMaterialController from '../controllers/classMaterial.controller';
```

Then add these routes **before** the `// Class session sub-routes` comment block. Static-segment routes must come before the dynamic `/:materialId` route:

```ts
// Class material sub-routes (static routes BEFORE dynamic /:materialId)
router.get('/:classId/class-materials', authenticate, classMaterialController.listMaterials);
router.post('/:classId/class-materials', authenticate, authorize('Teacher', 'Administrator'), classMaterialController.createMaterial);
router.get('/:classId/class-materials/delivery', authenticate, authorize('Teacher', 'Administrator'), classMaterialController.getDeliveryGrid);
router.put('/:classId/class-materials/delivery', authenticate, authorize('Teacher', 'Administrator'), classMaterialController.bulkUpsertDeliveries);
router.get('/:classId/class-materials/my-status', authenticate, classMaterialController.getMyStatus);
router.delete('/:classId/class-materials/:materialId', authenticate, authorize('Teacher', 'Administrator'), classMaterialController.deleteMaterial);
```

Note: using `/class-materials` (not `/materials`) to avoid conflict with the existing `/:classId/materials` route used by the old `CourseMaterial` system.

- [ ] **Step 3: Verify the server compiles**

```bash
cd backend
pnpm build
```

Expected: No TypeScript errors.

- [ ] **Step 4: Commit**

```bash
git add backend/src/controllers/classMaterial.controller.ts backend/src/routes/class.routes.ts
git commit -m "feat(backend): add classMaterial controller and routes"
```

---

### Task 6: Translation keys

**Files:**
- Modify: `frontend/public/locales/en/classes.json`
- Modify: `frontend/public/locales/es/classes.json`
- Modify: `frontend/public/locales/fr/classes.json`

- [ ] **Step 1: Add English keys**

In `frontend/public/locales/en/classes.json`, add before the closing `}`:

```json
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
```

- [ ] **Step 2: Add Spanish keys**

In `frontend/public/locales/es/classes.json`, add the same keys translated:

```json
  "materialsTab": "Materiales",
  "supplyList": "Lista de materiales",
  "addSupplyItem": "+ Agregar ítem",
  "supplyItemPlaceholder": "Ej. 2 libros, 1 caja de colores",
  "noSupplyItems": "No hay ítems de materiales todavía.",
  "deleteSupplyItem": "Eliminar",
  "deliveryTracking": "Seguimiento de entrega",
  "saveDelivery": "Guardar",
  "savingDelivery": "Guardando...",
  "deliverySuccess": "Estados de entrega guardados",
  "deliveryError": "Error al guardar los estados de entrega",
  "studentColumn": "Estudiante",
  "deliveryStatus": {
    "Pending": "Pendiente",
    "PartiallyDelivered": "Entregado parcialmente",
    "Delivered": "Entregado"
  },
  "myMaterials": "Mis materiales",
  "noMyMaterials": "No hay materiales requeridos para esta clase.",
  "loadMaterialsError": "Error al cargar los materiales."
```

- [ ] **Step 3: Add French keys**

In `frontend/public/locales/fr/classes.json`:

```json
  "materialsTab": "Matériaux",
  "supplyList": "Liste de matériaux",
  "addSupplyItem": "+ Ajouter un élément",
  "supplyItemPlaceholder": "Ex. 2 livres, 1 boîte de couleurs",
  "noSupplyItems": "Aucun matériau ajouté pour l'instant.",
  "deleteSupplyItem": "Supprimer",
  "deliveryTracking": "Suivi des remises",
  "saveDelivery": "Enregistrer",
  "savingDelivery": "Enregistrement...",
  "deliverySuccess": "Statuts de remise enregistrés",
  "deliveryError": "Échec de l'enregistrement des statuts de remise",
  "studentColumn": "Élève",
  "deliveryStatus": {
    "Pending": "En attente",
    "PartiallyDelivered": "Partiellement remis",
    "Delivered": "Remis"
  },
  "myMaterials": "Mes matériaux",
  "noMyMaterials": "Aucun matériau requis pour cette classe.",
  "loadMaterialsError": "Échec du chargement des matériaux."
```

- [ ] **Step 4: Commit**

```bash
git add frontend/public/locales/
git commit -m "i18n: add class materials translation keys (en/es/fr)"
```

---

### Task 7: Frontend types

**Files:**
- Create: `frontend/src/types/classMaterial.ts`

- [ ] **Step 1: Create the types file**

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
  statuses: Record<number, MaterialDeliveryStatus>;
}

export interface DeliveryGrid {
  materials: ClassMaterial[];
  rows: DeliveryGridRow[];
}

export interface MyMaterialStatus {
  classMaterialId: number;
  materialName: string;
  status: MaterialDeliveryStatus;
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/types/classMaterial.ts
git commit -m "feat(frontend): add classMaterial TypeScript types"
```

---

### Task 8: ClassMaterialsTab component

**Files:**
- Create: `frontend/src/app/(dashboard)/classes/[classId]/ClassMaterialsTab.tsx`

- [ ] **Step 1: Create the component**

```tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import type { ClassMaterial, DeliveryGrid, MaterialDeliveryStatus, MyMaterialStatus } from '@/types/classMaterial';

interface Props {
  classId: number;
}

const STATUS_BADGE: Record<MaterialDeliveryStatus, string> = {
  Pending: 'bg-gray-100 text-gray-600',
  PartiallyDelivered: 'bg-amber-100 text-amber-700',
  Delivered: 'bg-green-100 text-green-700',
};

// ── Student read-only view ──────────────────────────────────────────────────

function MyMaterialsView({ classId }: { classId: number }) {
  const { t } = useTranslation('classes');
  const [items, setItems] = useState<MyMaterialStatus[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get<{ data: MyMaterialStatus[] }>(`/api/classes/${classId}/class-materials/my-status`)
      .then((res) => setItems(res.data.data))
      .catch(() => setError(t('loadMaterialsError')));
  }, [classId, t]);

  if (error) return <p className="text-sm text-red-500">{error}</p>;
  if (!items) return <p className="text-sm text-text-muted">Loading...</p>;
  if (items.length === 0) return <p className="text-sm text-text-muted">{t('noMyMaterials')}</p>;

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-text-primary">{t('myMaterials')}</h3>
      <ul className="divide-y divide-border-subtle rounded-md border border-border-subtle overflow-hidden">
        {items.map((item) => (
          <li key={item.classMaterialId} className="flex items-center justify-between px-3 py-2 gap-3">
            <span className="text-sm text-text-primary">{item.materialName}</span>
            <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[item.status]}`}>
              {t(`deliveryStatus.${item.status}`)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Teacher/Admin view ──────────────────────────────────────────────────────

function TeacherMaterialsView({ classId }: { classId: number }) {
  const { t } = useTranslation('classes');

  // Supply list state
  const [materials, setMaterials] = useState<ClassMaterial[]>([]);
  const [newItemName, setNewItemName] = useState('');
  const [addingItem, setAddingItem] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // Delivery grid state
  const [grid, setGrid] = useState<DeliveryGrid | null>(null);
  const [localStatuses, setLocalStatuses] = useState<Record<string, MaterialDeliveryStatus>>({});
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [deliveryMsg, setDeliveryMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadMaterials = useCallback(() => {
    apiClient
      .get<{ data: ClassMaterial[] }>(`/api/classes/${classId}/class-materials`)
      .then((res) => setMaterials(res.data.data))
      .catch(() => setListError(t('loadMaterialsError')));
  }, [classId, t]);

  const loadGrid = useCallback(() => {
    apiClient
      .get<{ data: DeliveryGrid }>(`/api/classes/${classId}/class-materials/delivery`)
      .then((res) => {
        setGrid(res.data.data);
        // Initialize localStatuses from loaded data
        const init: Record<string, MaterialDeliveryStatus> = {};
        for (const row of res.data.data.rows) {
          for (const [matId, status] of Object.entries(row.statuses)) {
            init[`${matId}:${row.enrollmentId}`] = status as MaterialDeliveryStatus;
          }
        }
        setLocalStatuses(init);
      })
      .catch(() => {/* grid load silently degrades */});
  }, [classId]);

  useEffect(() => {
    loadMaterials();
    loadGrid();
  }, [loadMaterials, loadGrid]);

  const handleAddItem = async () => {
    if (!newItemName.trim()) return;
    setAddingItem(true);
    try {
      await apiClient.post(`/api/classes/${classId}/class-materials`, { name: newItemName.trim() });
      setNewItemName('');
      loadMaterials();
      loadGrid();
    } catch {
      setListError(t('loadMaterialsError'));
    } finally {
      setAddingItem(false);
    }
  };

  const handleDelete = async (materialId: number) => {
    try {
      await apiClient.delete(`/api/classes/${classId}/class-materials/${materialId}`);
      loadMaterials();
      loadGrid();
    } catch {
      setListError(t('loadMaterialsError'));
    }
  };

  const handleStatusChange = (materialId: number, enrollmentId: number, status: MaterialDeliveryStatus) => {
    setLocalStatuses((prev) => ({ ...prev, [`${materialId}:${enrollmentId}`]: status }));
  };

  const handleSaveDelivery = async () => {
    if (!grid) return;
    setSavingDelivery(true);
    setDeliveryMsg(null);
    try {
      const updates = grid.rows.flatMap((row) =>
        grid.materials.map((mat) => ({
          classMaterialId: mat.id,
          enrollmentId: row.enrollmentId,
          status: localStatuses[`${mat.id}:${row.enrollmentId}`] ?? 'Pending',
        }))
      );
      await apiClient.put(`/api/classes/${classId}/class-materials/delivery`, { updates });
      setDeliveryMsg({ type: 'success', text: t('deliverySuccess') });
    } catch {
      setDeliveryMsg({ type: 'error', text: t('deliveryError') });
    } finally {
      setSavingDelivery(false);
    }
  };

  const DELIVERY_OPTIONS: MaterialDeliveryStatus[] = ['Pending', 'PartiallyDelivered', 'Delivered'];

  return (
    <div className="space-y-8">
      {/* Supply List */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-text-primary">{t('supplyList')}</h3>
        {listError && <p className="text-xs text-red-500">{listError}</p>}

        {materials.length > 0 && (
          <ul className="divide-y divide-border-subtle rounded-md border border-border-subtle overflow-hidden">
            {materials.map((m) => (
              <li key={m.id} className="flex items-center justify-between px-3 py-2 gap-3">
                <span className="text-sm text-text-primary">{m.name}</span>
                <button
                  type="button"
                  onClick={() => handleDelete(m.id)}
                  className="text-xs text-red-500 hover:underline shrink-0"
                >
                  {t('deleteSupplyItem')}
                </button>
              </li>
            ))}
          </ul>
        )}

        {materials.length === 0 && <p className="text-sm text-text-muted">{t('noSupplyItems')}</p>}

        <div className="flex gap-2">
          <input
            type="text"
            value={newItemName}
            onChange={(e) => setNewItemName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddItem()}
            placeholder={t('supplyItemPlaceholder')}
            maxLength={300}
            className="flex-1 rounded border border-border-subtle px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            type="button"
            onClick={handleAddItem}
            disabled={addingItem || !newItemName.trim()}
            className="rounded bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary/90 disabled:opacity-50"
          >
            {t('addSupplyItem')}
          </button>
        </div>
      </div>

      {/* Delivery Tracking */}
      {grid && grid.materials.length > 0 && grid.rows.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-text-primary">{t('deliveryTracking')}</h3>
          <div className="overflow-x-auto rounded-md border border-border-subtle">
            <table className="min-w-full text-sm">
              <thead className="bg-bg-subtle">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-text-secondary">{t('studentColumn')}</th>
                  {grid.materials.map((m) => (
                    <th key={m.id} className="px-3 py-2 text-left text-xs font-semibold text-text-secondary">
                      {m.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {grid.rows.map((row) => (
                  <tr key={row.enrollmentId}>
                    <td className="px-3 py-2 text-sm text-text-primary whitespace-nowrap">{row.studentName}</td>
                    {grid.materials.map((mat) => (
                      <td key={mat.id} className="px-3 py-2">
                        <select
                          value={localStatuses[`${mat.id}:${row.enrollmentId}`] ?? 'Pending'}
                          onChange={(e) =>
                            handleStatusChange(mat.id, row.enrollmentId, e.target.value as MaterialDeliveryStatus)
                          }
                          className="rounded border border-border-subtle px-1.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                        >
                          {DELIVERY_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>{t(`deliveryStatus.${opt}`)}</option>
                          ))}
                        </select>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {deliveryMsg && (
            <p className={`text-xs ${deliveryMsg.type === 'success' ? 'text-green-600' : 'text-red-500'}`}>
              {deliveryMsg.text}
            </p>
          )}

          <button
            type="button"
            onClick={handleSaveDelivery}
            disabled={savingDelivery}
            className="rounded bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
          >
            {savingDelivery ? t('savingDelivery') : t('saveDelivery')}
          </button>
        </div>
      )}
    </div>
  );
}

// ── Main export ─────────────────────────────────────────────────────────────

export default function ClassMaterialsTab({ classId }: Props) {
  const { user } = useAuthStore();
  const isStudent = user?.roles?.includes('Student') ?? false;

  return isStudent
    ? <MyMaterialsView classId={classId} />
    : <TeacherMaterialsView classId={classId} />;
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/app/(dashboard)/classes/\[classId\]/ClassMaterialsTab.tsx
git commit -m "feat(frontend): add ClassMaterialsTab with teacher management and student read-only views"
```

---

### Task 9: Add Materials tab to class detail page

**Files:**
- Modify: `frontend/src/app/(dashboard)/classes/[classId]/page.tsx`

- [ ] **Step 1: Import the new component**

At the top of `page.tsx`, alongside the existing imports, add:

```ts
import ClassMaterialsTab from './ClassMaterialsTab';
```

- [ ] **Step 2: Add 'materials' to the Tab type and tabs array**

Find:
```ts
type Tab = 'sessions' | ...
```
and add `'materials'` to it.

Find the `tabs` array and add:
```ts
{ key: 'materials', label: t('materialsTab') },
```

Ensure the `useTranslation('classes')` call is already present (it is).

- [ ] **Step 3: Render the new tab**

In the JSX where the other tab panels are conditionally rendered, add:

```tsx
{activeTab === 'materials' && <ClassMaterialsTab classId={classId} />}
```

- [ ] **Step 4: Verify the frontend builds**

```bash
cd frontend
pnpm build
```

Expected: No TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/app/(dashboard)/classes/\[classId\]/page.tsx
git commit -m "feat(frontend): add Materials tab to class detail page"
```

---

### Task 10: Final smoke test

- [ ] **Step 1: Run all backend tests**

```bash
cd backend
pnpm test
```

Expected: All tests pass including the new classMaterial tests.

- [ ] **Step 2: Start the app and manually verify**

```bash
# Terminal 1
cd backend && pnpm dev

# Terminal 2
cd frontend && pnpm dev
```

Verify:
- Admin/Teacher: Class detail page shows a "Materials" tab.
- Add a supply item → appears in list.
- Delete an item → removed from list.
- Delivery grid shows enrolled students and dropdowns.
- Save delivery → success message.
- Student: Materials tab shows read-only list with status badges.

- [ ] **Step 3: Run the full test suite one final time**

```bash
cd backend && pnpm test
```

Expected: All tests pass.
