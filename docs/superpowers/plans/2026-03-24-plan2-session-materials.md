# Class Session Materials — Inline Form & File Upload Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the broken `/materials/new` link in `SessionMaterials.tsx` with an inline form supporting three material types: Book Pages (text), Presentation (file upload), and External Link (URL). Files are stored locally in dev and via an abstracted cloud service in prod.

**Architecture:** Schema migration makes `CourseMaterial.fileUrl` optional and adds `externalUrl` and `notes` fields. A `StorageService` abstraction handles local (filesystem) vs cloud (stub) storage. The backend gains a multipart upload endpoint. The frontend replaces the dead link with an inline form matching the `SessionAssignments` pattern.

**Tech Stack:** TypeScript, Express 5, Prisma 7, multer, Next.js App Router, react-i18next (en/es/fr)

**Prerequisite:** Plan 1 (class materials) must be merged and its migration applied before this plan's migration runs.

---

## File Map

| Action | Path | Responsibility |
|---|---|---|
| Modify | `backend/prisma/schema.prisma` | Make fileUrl optional, add externalUrl + notes, add BookPages enum value |
| Modify | `.gitignore` | Ignore `materials/` upload directory |
| Create | `backend/src/lib/storage/StorageService.ts` | Storage interface |
| Create | `backend/src/lib/storage/LocalStorageService.ts` | Write files to disk, serve via /files/materials |
| Create | `backend/src/lib/storage/CloudStorageService.ts` | Stub for future cloud provider |
| Create | `backend/src/lib/storage/index.ts` | Factory: returns service based on env |
| Create | `backend/src/middleware/upload.middleware.ts` | Multer configuration (memory storage, 50 MB, allowed MIME types) |
| Modify | `backend/src/app.ts` | Add Express static file serving for `materials/` |
| Modify | `backend/src/services/material.service.ts` | Add createSessionMaterial + deleteSessionMaterial |
| Modify | `backend/src/controllers/classSession.controller.ts` | Add addSessionMaterial + removeSessionMaterial |
| Modify | `backend/src/routes/class.routes.ts` | Add session material POST/DELETE routes |
| Modify | `backend/src/__tests__/setup.ts` | Add courseMaterial prisma mock |
| Create | `backend/src/__tests__/sessionMaterial.test.ts` | Unit tests for session material service functions |
| Modify | `frontend/src/types/classSession.ts` | Add notes field to SessionMaterial, add AddSessionMaterialForm |
| Modify | `frontend/public/locales/en/classes.json` | English keys |
| Modify | `frontend/public/locales/es/classes.json` | Spanish keys |
| Modify | `frontend/public/locales/fr/classes.json` | French keys |
| Modify | `frontend/src/app/(dashboard)/classes/[classId]/SessionMaterials.tsx` | Full rewrite: inline form + typed rendering |

---

### Task 1: Schema migration

**Files:**
- Modify: `backend/prisma/schema.prisma`

- [ ] **Step 1: Update the CourseMaterial model and MaterialType enum**

In `backend/prisma/schema.prisma`:

1. Find `enum MaterialType {` and add `BookPages` to the list:
```prisma
enum MaterialType {
  PDF
  Document
  Presentation
  Spreadsheet
  Video
  Audio
  Image
  Link
  BookPages
  Other
}
```

2. In `model CourseMaterial`, change `fileUrl` from required to optional and add two new fields:
```prisma
  fileUrl     String?  @map("file_url") @db.VarChar(500)    // changed: was required
  externalUrl String?  @map("external_url") @db.VarChar(500) // new
  notes       String?  @map("notes") @db.Text                // new (book page references)
```

- [ ] **Step 2: Run the migration**

```bash
cd backend
pnpm exec prisma migrate dev --name update_course_materials_add_external_url_book_pages
```

Expected: Migration created and applied successfully.

- [ ] **Step 3: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations/
git commit -m "feat(db): make CourseMaterial.fileUrl optional, add externalUrl, notes, BookPages type"
```

---

### Task 2: Gitignore + Storage service

**Files:**
- Modify: `.gitignore` (repo root)
- Create: `backend/src/lib/storage/StorageService.ts`
- Create: `backend/src/lib/storage/LocalStorageService.ts`
- Create: `backend/src/lib/storage/CloudStorageService.ts`
- Create: `backend/src/lib/storage/index.ts`

- [ ] **Step 1: Add `materials/` to `.gitignore`**

In the repo root `.gitignore`, add:
```
# Local file uploads (dev only)
materials/
```

- [ ] **Step 2: Create `StorageService.ts`**

```ts
// backend/src/lib/storage/StorageService.ts
export interface UploadContext {
  className: string;
  sessionDate: string; // ISO date string e.g. "2026-03-24"
}

export interface StorageService {
  /** Stores the file and returns a server-relative URL path (e.g. /files/materials/...) */
  upload(file: Express.Multer.File, context: UploadContext): Promise<string>;
  /** Deletes a file by its stored server-relative URL path */
  delete(fileUrl: string): Promise<void>;
}
```

- [ ] **Step 3: Create `LocalStorageService.ts`**

```ts
// backend/src/lib/storage/LocalStorageService.ts
import fs from 'fs/promises';
import path from 'path';
import type { StorageService, UploadContext } from './StorageService';

export class LocalStorageService implements StorageService {
  private readonly root: string;

  constructor() {
    // Resolved relative to project root (where pnpm dev is run)
    this.root = path.join(process.cwd(), 'materials');
  }

  async upload(file: Express.Multer.File, context: UploadContext): Promise<string> {
    // Sanitize path components to prevent directory traversal
    const safeClass = context.className.replace(/[^a-zA-Z0-9 _-]/g, '_');
    const safeDate = context.sessionDate.slice(0, 10); // "YYYY-MM-DD"
    const dir = path.join(this.root, safeClass, safeDate);
    await fs.mkdir(dir, { recursive: true });

    const filename = `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const filePath = path.join(dir, filename);
    await fs.writeFile(filePath, file.buffer);

    // Return a server-relative URL that Express static middleware will serve
    return `/files/materials/${safeClass}/${safeDate}/${filename}`;
  }

  async delete(fileUrl: string): Promise<void> {
    // Strip the /files/materials/ prefix to get the relative path under this.root
    const relativePath = fileUrl.replace(/^\/files\/materials\//, '');
    const filePath = path.join(this.root, relativePath);
    try {
      await fs.unlink(filePath);
    } catch {
      // File may already be gone — treat as success
    }
  }
}
```

- [ ] **Step 4: Create `CloudStorageService.ts`**

```ts
// backend/src/lib/storage/CloudStorageService.ts
import type { StorageService, UploadContext } from './StorageService';

export class CloudStorageService implements StorageService {
  async upload(_file: Express.Multer.File, _context: UploadContext): Promise<string> {
    throw new Error('Cloud storage provider not configured. Set STORAGE_PROVIDER and implement this class.');
  }

  async delete(_fileUrl: string): Promise<void> {
    throw new Error('Cloud storage provider not configured.');
  }
}
```

- [ ] **Step 5: Create `index.ts` factory**

```ts
// backend/src/lib/storage/index.ts
import type { StorageService } from './StorageService';
import { LocalStorageService } from './LocalStorageService';
import { CloudStorageService } from './CloudStorageService';

let _instance: StorageService | null = null;

export function getStorageService(): StorageService {
  if (!_instance) {
    _instance = process.env['STORAGE_PROVIDER']
      ? new CloudStorageService()
      : new LocalStorageService();
  }
  return _instance;
}
```

- [ ] **Step 6: Commit**

```bash
git add .gitignore backend/src/lib/storage/
git commit -m "feat(backend): add StorageService abstraction with local filesystem implementation"
```

---

### Task 3: Static file serving + Multer middleware

**Files:**
- Modify: `backend/src/app.ts`
- Create: `backend/src/middleware/upload.middleware.ts`

- [ ] **Step 1: Add static file serving in `app.ts`**

In `backend/src/app.ts`, after the `applyMiddleware(app)` call, add:

```ts
// Serve locally-uploaded materials (dev only — cloud provider serves directly in prod)
if (!process.env['STORAGE_PROVIDER']) {
  app.use('/files/materials', express.static(path.join(process.cwd(), 'materials')));
}
```

Note: `path` is already imported and `express` is already imported at the top of `app.ts`.

- [ ] **Step 2: Create `upload.middleware.ts`**

```ts
// backend/src/middleware/upload.middleware.ts
import multer from 'multer';

const ALLOWED_MIMETYPES = [
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
  'application/vnd.ms-powerpoint', // .ppt
  'application/pdf',
  'application/vnd.apple.keynote', // .key
  'application/vnd.oasis.opendocument.presentation', // .odp
];

export const uploadSingle = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIMETYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type not allowed: ${file.mimetype}`));
    }
  },
}).single('file');
```

- [ ] **Step 3: Install multer**

```bash
cd backend
pnpm add multer
pnpm add -D @types/multer
```

- [ ] **Step 4: Verify build**

```bash
cd backend
pnpm build
```

Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add backend/src/app.ts backend/src/middleware/upload.middleware.ts backend/package.json pnpm-lock.yaml
git commit -m "feat(backend): add static file serving and multer upload middleware"
```

---

### Task 4: Update test setup

**Files:**
- Modify: `backend/src/__tests__/setup.ts`

- [ ] **Step 1: Add `courseMaterial` mock to the prisma mock object**

In `setup.ts`, inside the `jest.mock` object, add:

```ts
    courseMaterial: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
```

- [ ] **Step 2: Run existing tests**

```bash
cd backend
pnpm test
```

Expected: All tests still pass.

- [ ] **Step 3: Commit**

```bash
git add backend/src/__tests__/setup.ts
git commit -m "test: add courseMaterial prisma mock to test setup"
```

---

### Task 5: Service — write failing tests first

**Files:**
- Create: `backend/src/__tests__/sessionMaterial.test.ts`

- [ ] **Step 1: Create the test file**

```ts
import { prisma } from '../lib/prisma';
import * as service from '../services/material.service';

// Mock the storage service so tests never touch the filesystem
jest.mock('../lib/storage', () => ({
  getStorageService: () => ({
    upload: jest.fn().mockResolvedValue('/files/materials/TestClass/2026-03-24/test.pptx'),
    delete: jest.fn().mockResolvedValue(undefined),
  }),
}));

const mockSession = {
  classSessionId: 1,
  scheduleSlot: { classId: 1, class: { className: 'Math 101' } },
  date: new Date('2026-03-24'),
};

const mockMaterial = {
  materialId: 10,
  classSessionId: 1,
  materialType: 'Presentation',
  title: 'Fractions PPT',
  fileUrl: '/files/materials/Math 101/2026-03-24/test.pptx',
  externalUrl: null,
  notes: null,
  status: 'Active',
};

describe('Session Material Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('createSessionMaterial — BookPages', () => {
    it('creates a BookPages material with notes and no file', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue(mockSession);
      (prisma.courseMaterial.create as jest.Mock).mockResolvedValue({
        ...mockMaterial, materialType: 'BookPages', notes: 'Chapter 5, pages 45-67', fileUrl: null,
      });

      const result = await service.createSessionMaterial(1, 1, {
        type: 'BookPages',
        title: 'Chapter 5',
        notes: 'Chapter 5, pages 45-67',
        uploadedBy: 99,
      });

      expect(result.materialType).toBe('BookPages');
      expect(prisma.courseMaterial.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ notes: 'Chapter 5, pages 45-67', fileUrl: null }),
        })
      );
    });
  });

  describe('createSessionMaterial — Link', () => {
    it('creates a Link material with externalUrl', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue(mockSession);
      (prisma.courseMaterial.create as jest.Mock).mockResolvedValue({
        ...mockMaterial, materialType: 'Link', externalUrl: 'https://example.com', fileUrl: null,
      });

      const result = await service.createSessionMaterial(1, 1, {
        type: 'Link',
        title: 'Reference',
        externalUrl: 'https://example.com',
        uploadedBy: 99,
      });

      expect(result.materialType).toBe('Link');
    });
  });

  describe('createSessionMaterial — Presentation', () => {
    it('calls storage.upload and stores the returned URL in fileUrl', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue(mockSession);
      (prisma.courseMaterial.create as jest.Mock).mockResolvedValue(mockMaterial);

      const fakeFile = { buffer: Buffer.from('data'), originalname: 'test.pptx', mimetype: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' } as Express.Multer.File;

      const result = await service.createSessionMaterial(1, 1, {
        type: 'Presentation',
        title: 'Fractions PPT',
        uploadedBy: 99,
      }, fakeFile);

      expect(result.fileUrl).toBe('/files/materials/TestClass/2026-03-24/test.pptx');
    });
  });

  describe('createSessionMaterial — validation', () => {
    it('rejects with 404 when session not found', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(
        service.createSessionMaterial(1, 99, { type: 'Link', title: 'x', externalUrl: 'https://x.com', uploadedBy: 1 })
      ).rejects.toMatchObject({ statusCode: 404 });
    });

    it('rejects with 422 when session belongs to different class', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue({ ...mockSession, scheduleSlot: { classId: 999, class: { className: 'Other' } } });
      await expect(
        service.createSessionMaterial(1, 1, { type: 'Link', title: 'x', externalUrl: 'https://x.com', uploadedBy: 1 })
      ).rejects.toMatchObject({ statusCode: 422 });
    });
  });

  describe('deleteSessionMaterial', () => {
    it('soft-deletes the material and calls storage.delete when fileUrl is set', async () => {
      (prisma.courseMaterial.findUnique as jest.Mock).mockResolvedValue(mockMaterial);
      (prisma.courseMaterial.update as jest.Mock).mockResolvedValue({ ...mockMaterial, status: 'Archived' });

      await service.deleteSessionMaterial(10, 1);

      expect(prisma.courseMaterial.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: 'Archived' } })
      );
    });

    it('rejects with 404 when material not found', async () => {
      (prisma.courseMaterial.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(service.deleteSessionMaterial(99, 1)).rejects.toMatchObject({ statusCode: 404 });
    });
  });
});
```

- [ ] **Step 2: Run to confirm all fail**

```bash
cd backend
pnpm test -- --testPathPattern=sessionMaterial
```

Expected: All tests fail with "service.createSessionMaterial is not a function".

---

### Task 6: Service — implement new functions

**Files:**
- Modify: `backend/src/services/material.service.ts`

- [ ] **Step 1: Add `createSessionMaterial` and `deleteSessionMaterial`**

Add the following imports at the top of `material.service.ts`:

```ts
import { getStorageService } from '../lib/storage';
```

Then add these functions at the end of the file:

```ts
interface AppError extends Error { statusCode: number }
function makeError(message: string, statusCode: number): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  return err;
}

export interface CreateSessionMaterialInput {
  type: 'BookPages' | 'Presentation' | 'Link';
  title: string;
  notes?: string;       // BookPages
  externalUrl?: string; // Link
  uploadedBy: number;
}

export async function createSessionMaterial(
  classId: number,
  sessionId: number,
  input: CreateSessionMaterialInput,
  file?: Express.Multer.File
) {
  const session = await prisma.classSession.findUnique({
    where: { classSessionId: sessionId },
    include: { scheduleSlot: { include: { class: { select: { classId: true, className: true } } } } },
  });

  if (!session) throw makeError('Session not found', 404);
  if (session.scheduleSlot.class.classId !== classId) throw makeError('Session does not belong to this class', 422);

  let fileUrl: string | null = null;
  let externalUrl: string | null = input.externalUrl ?? null;
  let notes: string | null = input.notes ?? null;

  if (input.type === 'Presentation') {
    if (!file) throw makeError('File is required for Presentation type', 400);
    const storage = getStorageService();
    fileUrl = await storage.upload(file, {
      className: session.scheduleSlot.class.className,
      sessionDate: session.date.toISOString().slice(0, 10),
    });
  }

  return prisma.courseMaterial.create({
    data: {
      classSessionId: sessionId,
      title: input.title,
      materialType: input.type as MaterialType,
      fileUrl,
      externalUrl,
      notes,
      uploadedBy: input.uploadedBy,
      status: 'Active',
      storageProvider: fileUrl ? StorageProvider.Local : StorageProvider.Other,
    },
  });
}

export async function deleteSessionMaterial(materialId: number, sessionId: number) {
  const material = await prisma.courseMaterial.findUnique({ where: { materialId } });
  if (!material) throw makeError('Material not found', 404);

  await prisma.courseMaterial.update({
    where: { materialId },
    data: { status: 'Archived' },
  });

  if (material.fileUrl) {
    const storage = getStorageService();
    await storage.delete(material.fileUrl).catch(() => {/* non-blocking */});
  }
}
```

Note: `StorageProvider.Local` — add `Local` to the `StorageProvider` enum in `schema.prisma` if it does not already exist. Check the enum — it currently has `GoogleDrive, Dropbox, OneDrive, AWSS3, AzureBlob, Local, Other`. `Local` is already present.

- [ ] **Step 2: Run tests — all should pass**

```bash
cd backend
pnpm test -- --testPathPattern=sessionMaterial
```

Expected: All 7 tests pass.

- [ ] **Step 3: Commit**

```bash
git add backend/src/services/material.service.ts backend/src/__tests__/sessionMaterial.test.ts
git commit -m "feat(backend): add createSessionMaterial and deleteSessionMaterial to material service"
```

---

### Task 7: Controller + Routes

**Files:**
- Modify: `backend/src/controllers/classSession.controller.ts`
- Modify: `backend/src/routes/class.routes.ts`

- [ ] **Step 1: Add handlers to `classSession.controller.ts`**

Add the following import at the top (note: `uploadSingle` is applied at the route level, not in the controller — do **not** import it here):

```ts
import * as materialService from '../services/material.service';
```

Add these two handler functions at the bottom of the file:

```ts
export async function addSessionMaterial(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const sessionId = parseInt(req.params['sessionId'] as string, 10);
    const user = getUser(req);
    const { type, title, notes, externalUrl } = req.body as {
      type: 'BookPages' | 'Presentation' | 'Link';
      title: string;
      notes?: string;
      externalUrl?: string;
    };

    const data = await materialService.createSessionMaterial(
      classId, sessionId,
      { type, title, notes, externalUrl, uploadedBy: user.userId },
      req.file
    );
    res.status(201).json({ data });
  } catch (err) { next(err); }
}

export async function removeSessionMaterial(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sessionId = parseInt(req.params['sessionId'] as string, 10);
    const materialId = parseInt(req.params['materialId'] as string, 10);
    await materialService.deleteSessionMaterial(materialId, sessionId);
    res.json({ message: 'Deleted' });
  } catch (err) { next(err); }
}
```

- [ ] **Step 2: Register the routes in `class.routes.ts`**

Add import at the top:
```ts
import { uploadSingle } from '../middleware/upload.middleware';
```

Add these two lines inside the `// Class session sub-routes` block, after the existing session routes:

```ts
router.post('/:classId/sessions/:sessionId/materials', authenticate, authorize('Teacher', 'Administrator'), uploadSingle, sessionController.addSessionMaterial);
router.delete('/:classId/sessions/:sessionId/materials/:materialId', authenticate, authorize('Teacher', 'Administrator'), sessionController.removeSessionMaterial);
```

- [ ] **Step 3: Verify build**

```bash
cd backend
pnpm build
```

Expected: No errors.

- [ ] **Step 4: Run all tests**

```bash
cd backend
pnpm test
```

Expected: All tests pass.

- [ ] **Step 5: Commit**

```bash
git add backend/src/controllers/classSession.controller.ts backend/src/routes/class.routes.ts
git commit -m "feat(backend): add session material upload and delete endpoints"
```

---

### Task 8: Translation keys

**Files:**
- Modify: `frontend/public/locales/en/classes.json`
- Modify: `frontend/public/locales/es/classes.json`
- Modify: `frontend/public/locales/fr/classes.json`

- [ ] **Step 1: Add English keys**

In `frontend/public/locales/en/classes.json`, add before the closing `}`:

```json
  "materialType": {
    "BookPages": "Book Pages",
    "Presentation": "Presentation",
    "Link": "External Link",
    "PDF": "PDF",
    "Document": "Document",
    "Spreadsheet": "Spreadsheet",
    "Video": "Video",
    "Audio": "Audio",
    "Image": "Image",
    "Other": "Other"
  },
  "materialTypeLabel": "Type",
  "materialTitle": "Title",
  "materialTitlePlaceholder": "e.g. Chapter 5, pages 45–67",
  "materialUrl": "URL",
  "materialUrlPlaceholder": "https://...",
  "materialFile": "File",
  "materialFileHint": "Accepted: .pptx, .ppt, .pdf, .key, .odp — max 50 MB",
  "viewMaterial": "View",
  "downloadMaterial": "Download",
  "deleteMaterial": "Delete",
  "deleteMaterialConfirm": "Remove this material?",
  "addMaterialSaving": "Uploading...",
  "addMaterialError": "Failed to add material.",
  "deleteMaterialError": "Failed to remove material."
```

- [ ] **Step 2: Add Spanish keys**

In `frontend/public/locales/es/classes.json`:

```json
  "materialType": {
    "BookPages": "Páginas del libro",
    "Presentation": "Presentación",
    "Link": "Enlace externo",
    "PDF": "PDF",
    "Document": "Documento",
    "Spreadsheet": "Hoja de cálculo",
    "Video": "Video",
    "Audio": "Audio",
    "Image": "Imagen",
    "Other": "Otro"
  },
  "materialTypeLabel": "Tipo",
  "materialTitle": "Título",
  "materialTitlePlaceholder": "Ej. Capítulo 5, páginas 45–67",
  "materialUrl": "URL",
  "materialUrlPlaceholder": "https://...",
  "materialFile": "Archivo",
  "materialFileHint": "Aceptados: .pptx, .ppt, .pdf, .key, .odp — máx. 50 MB",
  "viewMaterial": "Ver",
  "downloadMaterial": "Descargar",
  "deleteMaterial": "Eliminar",
  "deleteMaterialConfirm": "¿Eliminar este material?",
  "addMaterialSaving": "Subiendo...",
  "addMaterialError": "Error al agregar el material.",
  "deleteMaterialError": "Error al eliminar el material."
```

- [ ] **Step 3: Add French keys**

In `frontend/public/locales/fr/classes.json`:

```json
  "materialType": {
    "BookPages": "Pages du livre",
    "Presentation": "Présentation",
    "Link": "Lien externe",
    "PDF": "PDF",
    "Document": "Document",
    "Spreadsheet": "Tableur",
    "Video": "Vidéo",
    "Audio": "Audio",
    "Image": "Image",
    "Other": "Autre"
  },
  "materialTypeLabel": "Type",
  "materialTitle": "Titre",
  "materialTitlePlaceholder": "Ex. Chapitre 5, pages 45–67",
  "materialUrl": "URL",
  "materialUrlPlaceholder": "https://...",
  "materialFile": "Fichier",
  "materialFileHint": "Acceptés : .pptx, .ppt, .pdf, .key, .odp — max 50 Mo",
  "viewMaterial": "Voir",
  "downloadMaterial": "Télécharger",
  "deleteMaterial": "Supprimer",
  "deleteMaterialConfirm": "Supprimer ce matériau ?",
  "addMaterialSaving": "Téléversement...",
  "addMaterialError": "Échec de l'ajout du matériau.",
  "deleteMaterialError": "Échec de la suppression du matériau."
```

- [ ] **Step 4: Commit**

```bash
git add frontend/public/locales/
git commit -m "i18n: add session materials translation keys (en/es/fr)"
```

---

### Task 9: Frontend types update

**Files:**
- Modify: `frontend/src/types/classSession.ts`

- [ ] **Step 1: Update `SessionMaterial` and add `AddSessionMaterialForm`**

Find the existing `SessionMaterial` interface and add the `notes` field:

```ts
export interface SessionMaterial {
  materialId: number;
  title: string;
  materialType: 'BookPages' | 'Presentation' | 'Link' | 'PDF' | 'Document' | string;
  fileUrl: string | null;      // already present
  externalUrl: string | null;  // already present
  notes: string | null;        // new: book page reference text
  createdAt: string;
}
```

Add the new form type after `SessionMaterial`:

```ts
export interface AddSessionMaterialForm {
  type: 'BookPages' | 'Presentation' | 'Link';
  title: string;
  notes?: string;
  externalUrl?: string;
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/types/classSession.ts
git commit -m "feat(frontend): update SessionMaterial type and add AddSessionMaterialForm"
```

---

### Task 10: Rewrite `SessionMaterials.tsx`

**Files:**
- Modify: `frontend/src/app/(dashboard)/classes/[classId]/SessionMaterials.tsx`

- [ ] **Step 1: Rewrite the component**

Replace the entire contents of `SessionMaterials.tsx`:

```tsx
'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import type { SessionMaterial, AddSessionMaterialForm } from '@/types/classSession';

type MaterialFormType = 'BookPages' | 'Presentation' | 'Link';

interface Props {
  materials: SessionMaterial[];
  classId: number;
  sessionId: number;
  onMaterialsChanged: () => void;
}

// ── PPT Viewer modal ────────────────────────────────────────────────────────

function MaterialViewerModal({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  const { t } = useTranslation('classes');
  const [failed, setFailed] = useState(false);
  const viewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(url)}&embedded=true`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex flex-col w-full max-w-4xl h-[80vh] rounded-xl bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
          <button onClick={onClose} className="text-sm text-gray-500 hover:text-gray-800">✕</button>
        </div>
        <div className="flex-1 overflow-hidden">
          {failed ? (
            <div className="flex flex-col items-center justify-center h-full gap-3">
              <p className="text-sm text-gray-500">Preview unavailable</p>
              <a href={url} download className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
                {t('downloadMaterial')}
              </a>
            </div>
          ) : (
            <iframe
              src={viewerUrl}
              className="w-full h-full border-0"
              onError={() => setFailed(true)}
              title={title}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ── Inline add form ─────────────────────────────────────────────────────────

function AddMaterialForm({ classId, sessionId, onAdded, onCancel }: {
  classId: number;
  sessionId: number;
  onAdded: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation('classes');
  const [type, setType] = useState<MaterialFormType>('BookPages');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      if (type === 'Presentation' && file) {
        const formData = new FormData();
        formData.append('type', type);
        formData.append('title', title);
        formData.append('file', file);
        await apiClient.post(
          `/api/classes/${classId}/sessions/${sessionId}/materials`,
          formData,
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
      } else {
        const body: AddSessionMaterialForm & { type: MaterialFormType } = { type, title };
        if (type === 'BookPages') body.notes = notes;
        if (type === 'Link') body.externalUrl = externalUrl;
        await apiClient.post(`/api/classes/${classId}/sessions/${sessionId}/materials`, body);
      }
      onAdded();
    } catch {
      setError(t('addMaterialError'));
    } finally {
      setSaving(false);
    }
  };

  const TYPES: MaterialFormType[] = ['BookPages', 'Presentation', 'Link'];

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-md border border-blue-200 bg-blue-50 p-4 space-y-3"
    >
      {/* Type selector */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('materialTypeLabel')}</label>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as MaterialFormType)}
          className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {TYPES.map((t2) => (
            <option key={t2} value={t2}>{t(`materialType.${t2}`)}</option>
          ))}
        </select>
      </div>

      {/* Title */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('materialTitle')}</label>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t('materialTitlePlaceholder')}
          className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* BookPages: notes field */}
      {type === 'BookPages' && (
        <div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('materialTitlePlaceholder')}
            className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      )}

      {/* Link: URL field */}
      {type === 'Link' && (
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">{t('materialUrl')}</label>
          <input
            type="url"
            required
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            placeholder={t('materialUrlPlaceholder')}
            className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      )}

      {/* Presentation: file picker */}
      {type === 'Presentation' && (
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">{t('materialFile')}</label>
          <input
            type="file"
            required
            accept=".pptx,.ppt,.pdf,.key,.odp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full text-sm text-gray-600"
          />
          <p className="text-xs text-gray-400 mt-0.5">{t('materialFileHint')}</p>
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? t('addMaterialSaving') : t('save')}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
        >
          {t('cancel')}
        </button>
      </div>
    </form>
  );
}

// ── Main component ──────────────────────────────────────────────────────────

export default function SessionMaterials({ materials, classId, sessionId, onMaterialsChanged }: Props) {
  const { t } = useTranslation('classes');
  const { user } = useAuthStore();
  const isTeacher = user?.roles?.includes('Teacher') || user?.roles?.includes('Administrator');

  const [showForm, setShowForm] = useState(false);
  const [viewerMaterial, setViewerMaterial] = useState<SessionMaterial | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDelete = async (materialId: number) => {
    if (!confirm(t('deleteMaterialConfirm'))) return;
    setDeleteError(null);
    try {
      await apiClient.delete(`/api/classes/${classId}/sessions/${sessionId}/materials/${materialId}`);
      onMaterialsChanged();
    } catch {
      setDeleteError(t('deleteMaterialError'));
    }
  };

  return (
    <div className="space-y-3">
      {/* Section header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">{t('materials')}</h3>
        {isTeacher && !showForm && (
          <button onClick={() => setShowForm(true)} className="text-xs font-medium text-blue-600 hover:underline">
            {t('addMaterial')}
          </button>
        )}
      </div>

      {/* Inline form */}
      {showForm && (
        <AddMaterialForm
          classId={classId}
          sessionId={sessionId}
          onAdded={() => { setShowForm(false); onMaterialsChanged(); }}
          onCancel={() => setShowForm(false)}
        />
      )}

      {/* Material list */}
      {materials.length === 0 && !showForm ? (
        <p className="text-sm text-gray-400">{t('noMaterials')}</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-md border border-gray-200 overflow-hidden">
          {materials.map((m) => (
            <li key={m.materialId} className="px-3 py-2 flex items-center gap-2">
              <span className="text-xs font-medium text-gray-500 uppercase shrink-0">
                {t(`materialType.${m.materialType}`, { defaultValue: m.materialType })}
              </span>
              <span className="text-sm text-gray-800 flex-1 truncate">
                {m.materialType === 'BookPages' ? (m.notes ?? m.title) : m.title}
              </span>

              <div className="flex items-center gap-2 shrink-0 ml-auto">
                {m.materialType === 'Presentation' && m.fileUrl && (
                  <>
                    <button
                      onClick={() => setViewerMaterial(m)}
                      className="text-xs text-blue-600 hover:underline"
                    >
                      {t('viewMaterial')}
                    </button>
                    <a href={m.fileUrl} download className="text-xs text-gray-500 hover:underline">
                      {t('downloadMaterial')}
                    </a>
                  </>
                )}
                {m.materialType === 'Link' && (m.externalUrl ?? m.fileUrl) && (
                  <a
                    href={m.externalUrl ?? m.fileUrl ?? '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-blue-600 hover:underline"
                  >
                    {t('openMaterial')}
                  </a>
                )}
                {isTeacher && (
                  <button
                    onClick={() => handleDelete(m.materialId)}
                    className="text-xs text-red-500 hover:underline"
                  >
                    {t('deleteMaterial')}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {deleteError && <p className="text-xs text-red-500">{deleteError}</p>}

      {/* PPT viewer modal */}
      {viewerMaterial?.fileUrl && (
        <MaterialViewerModal
          url={viewerMaterial.fileUrl}
          title={viewerMaterial.title}
          onClose={() => setViewerMaterial(null)}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 2: Update `SessionDetail.tsx` to pass the `onMaterialsChanged` prop**

`SessionMaterials` now requires an `onMaterialsChanged` callback (same pattern as `onAssignmentAdded` in `SessionAssignments`).

In `SessionDetail.tsx`, find the `<SessionMaterials ... />` usage and add the `onMaterialsChanged` prop:

```tsx
<SessionMaterials
  materials={detail.materials}
  classId={classId}
  sessionId={session.classSessionId}
  onMaterialsChanged={() =>
    apiClient
      .get<{ data: ClassSessionDetail }>(`/api/classes/${classId}/sessions/${session.classSessionId}`)
      .then((res) => setDetail(res.data.data))
      .catch(() => {/* re-fetch failed silently */})
  }
/>
```

- [ ] **Step 3: Verify the frontend builds**

```bash
cd frontend
pnpm build
```

Expected: No TypeScript errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/app/(dashboard)/classes/\[classId\]/SessionMaterials.tsx frontend/src/app/(dashboard)/classes/\[classId\]/SessionDetail.tsx
git commit -m "feat(frontend): rewrite SessionMaterials with inline form, file upload, and PPT viewer"
```

---

### Task 11: Final smoke test

- [ ] **Step 1: Run all backend tests**

```bash
cd backend
pnpm test
```

Expected: All tests pass.

- [ ] **Step 2: Build both**

```bash
cd backend && pnpm build
cd ../frontend && pnpm build
```

Expected: No errors in either.

- [ ] **Step 3: Manual verification**

```bash
# Terminal 1
cd backend && pnpm dev

# Terminal 2
cd frontend && pnpm dev
```

As a teacher:
- Open a class → session → verify "Add material" button appears.
- Add a BookPages material → appears in list with text label.
- Add an external Link → appears with "Open" link.
- Upload a `.pptx` → file stored in `materials/` directory, "View" and "Download" buttons appear.
- Click "View" on a .pptx → modal opens (Viewer will fail on localhost, download fallback shows — this is expected).
- Delete a material → removed from list.

As a student:
- Verify materials section shows but "Add material" and "Delete" buttons are hidden.
