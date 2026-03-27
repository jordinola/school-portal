# Plan 2 — Class Session Materials (Inline Form + File Upload)

**Date:** 2026-03-24
**Branch:** feat/013-implement-class-session-materials
**Execution order:** Must be implemented before Plan 3. Can run in parallel with Plan 1.

---

## Goal

Complete the class session materials feature: allow teachers to add materials to a session inline (no page navigation), supporting three types — book page references (text), PPT/file uploads, and external links. Students can view session materials, with uploaded files rendered in-app via Google Docs Viewer with a download fallback.

---

## Schema Changes

Modifications to the existing `CourseMaterial` model in `backend/prisma/schema.prisma`:

1. `fileUrl` changed from `String` (required) to `String?` (optional) — a material may have a file OR an external URL, not necessarily both.
2. New optional field: `externalUrl String? @map("external_url") @db.VarChar(500)` — stores external links separately from uploaded file URLs. Note: the frontend `SessionMaterial` type already has `externalUrl: string | null` speculatively. The migration makes the backend match what the frontend already expects — no frontend type change needed for this field.
3. New optional field: `notes String? @map("notes") @db.Text` — stores book page reference text (e.g., "Chapter 5, pages 45–67") for `BookPages` type materials.
4. `MaterialType` enum: add `BookPages` value.

```prisma
// Updated CourseMaterial model (changed fields only)
fileUrl     String?  @map("file_url") @db.VarChar(500)    // was required, now optional
externalUrl String?  @map("external_url") @db.VarChar(500) // new field
notes       String?  @map("notes") @db.Text                // new field — book page references

// Updated MaterialType enum
enum MaterialType {
  PDF
  Document
  Presentation
  Spreadsheet
  Video
  Audio
  Image
  Link
  BookPages  // new
  Other
}
```

No other models are modified.

---

## Backend

### Storage service abstraction

New directory: `backend/src/lib/storage/`

**`StorageService.ts`** — interface:
```ts
export interface StorageService {
  upload(file: Express.Multer.File, context: { className: string; sessionDate: string }): Promise<string>;
  delete(fileUrl: string): Promise<void>;
}
```

**`LocalStorageService.ts`** — saves files to `materials/[className]/[sessionDate]/[originalname]` relative to the project root. Creates directories as needed. Returns a **server-relative URL path** (e.g., `/files/materials/ClassName/2026-03-24/file.pptx`) as the stored `fileUrl` — not a raw filesystem path. This allows the Express static middleware (see File Serving below) to resolve and serve the file from the same URL that is stored in the database. The `delete` method strips the `/files/` prefix and resolves the remainder against `process.cwd()` to get the absolute filesystem path. `NODE_ENV=development` (or absence of `STORAGE_PROVIDER` env var) activates this.

**`CloudStorageService.ts`** — stub that throws `Error('Cloud storage provider not configured')` until a provider is chosen. Activated when `STORAGE_PROVIDER` env var is set.

**`index.ts`** — exports `getStorageService(): StorageService` based on `process.env.STORAGE_PROVIDER`:
- Undefined or `local` → `LocalStorageService`
- Any other value → `CloudStorageService`

The `materials/` folder at repo root must be added to `.gitignore`.

### File serving (local dev)

Add Express static middleware in `backend/src/app.ts` (or equivalent entry point):

```ts
import path from 'path';
import express from 'express';

// Serve locally uploaded materials under /files/materials/...
app.use('/files/materials', express.static(path.join(process.cwd(), 'materials')));
```

This makes files stored at `materials/ClassName/2026-03-24/file.pptx` accessible at `http://localhost:PORT/files/materials/ClassName/2026-03-24/file.pptx`. The Google Docs Viewer receives this full URL, which must be publicly accessible. For local dev, this requires the backend URL to be reachable from the browser — if both frontend and backend are on localhost this works. For cloud storage (prod), files are served directly from the external provider; no static middleware is needed.

### File upload middleware

Add `multer` as a backend dependency. Create `backend/src/middleware/upload.middleware.ts` with a configured multer instance using memory storage (for local env, the service writes to disk; for cloud, streams from buffer). File size limit: 50 MB. Accepted MIME types: `.pptx`, `.ppt`, `.pdf`, `.key`, `.odp`.

### Updated service: `backend/src/services/material.service.ts`

- `createSessionMaterial(sessionId, classId, input, file?)` — new function handling all three types:
  - `BookPages`: stores `notes` field (book page reference text), `materialType = BookPages`, no file/URL required.
  - `Presentation`: receives uploaded file, calls `storageService.upload()`, stores result in `fileUrl`.
  - `Link`: stores URL in `externalUrl`, `materialType = Link`.
- `deleteSessionMaterial(materialId, sessionId)` — soft-deletes (Archived) and calls `storageService.delete()` if `fileUrl` is set.
- `listSessionMaterials(sessionId)` — already exists via `getSession`, but add a dedicated function for session-scoped material list.

The existing `create()` function is not removed — it's used for class-level materials elsewhere.

### Updated/new routes

Add to `backend/src/routes/classSession.routes.ts` (or a dedicated material sub-router mounted under sessions):

```
POST   /api/classes/:classId/sessions/:sessionId/materials
       → multipart/form-data, fields: type, title, notes?, externalUrl?
       → file field: file (optional, for Presentation type)
DELETE /api/classes/:classId/sessions/:sessionId/materials/:materialId
```

The existing `GET /api/classes/:classId/sessions/:sessionId` already returns `materials[]` — no change needed there.

### Updated controller: `backend/src/controllers/classSession.controller.ts`

Add `addSessionMaterial` and `removeSessionMaterial` handlers following the Express 5 pattern.

---

## Frontend

### Inline form in `SessionMaterials.tsx`

Remove the `<Link href="/materials/new?...">` link. Replace with an inline form pattern matching `SessionAssignments.tsx`.

**Behavior:**
- "Add Material" button (i18n: `classes:addMaterial`) toggles the inline form open.
- Form has a **type selector** (radio or segmented control): Book Pages / Presentation / External Link.
- Conditional fields per type:
  - **Book Pages**: `title` (text, e.g., "Chapter 5, pages 45–67"), rendered as a single text input.
  - **Presentation**: `title` + file picker (accept `.pptx,.ppt,.pdf,.key,.odp`) with upload progress indicator.
  - **External Link**: `title` + URL field.
- Submit and Cancel buttons.
- On success, list refreshes in place; form collapses.

### Material display in `SessionMaterials.tsx`

Each material in the list renders differently by type:
- **BookPages**: icon + text label only (no link).
- **Presentation**: icon + title + "View" button (opens Google Docs Viewer in a modal `<iframe>`) + "Download" fallback link.
- **Link**: icon + title + "Open" link (existing behavior, `target="_blank"`).
- Delete button (trash icon) for teacher/admin only.

**Google Docs Viewer integration:** For uploaded files served at a known URL, the View button opens a modal with:
```
<iframe src="https://docs.google.com/viewer?url={encodeURIComponent(fileUrl)}&embedded=true" />
```
If the iframe fails to load (onerror or empty), show a download link fallback.

### New frontend types in `frontend/src/types/classSession.ts`

Update `SessionMaterial` interface (add `notes`; `fileUrl` and `externalUrl` already exist):
```ts
export interface SessionMaterial {
  materialId: number;
  title: string;
  materialType: 'BookPages' | 'Presentation' | 'Link' | 'PDF' | 'Document' | 'Other' | string;
  fileUrl: string | null;      // already present in existing type
  externalUrl: string | null;  // already present in existing type
  notes: string | null;        // new — book page reference text
  createdAt: string;
}
```

Add form type:
```ts
export interface AddSessionMaterialForm {
  type: 'BookPages' | 'Presentation' | 'Link';
  title: string;
  notes?: string;       // BookPages
  file?: File;          // Presentation
  externalUrl?: string; // Link
}
```

---

## Translations

Extend the `classes` namespace in all three locales (en, es, fr).

**New keys in `classes.json`:**

```json
{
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
}
```

Note: `classes:addMaterial` and `classes:noMaterials` keys already exist — do not duplicate.

---

## Migration

New Prisma migration: `update_course_materials_add_external_url_book_pages`.

**Merge order note:** Plan 1 and Plan 2 both modify `schema.prisma`. To avoid merge conflicts, Plan 1's migration must be merged and applied first, then Plan 2's migration on top. Do not attempt to merge both PRs simultaneously.

---

## Environment

- Add `materials/` to root `.gitignore`.
- `STORAGE_PROVIDER` env var controls storage backend (unset = local).
- No new environment variables required for local development.

---

## Out of Scope

- In-browser PPT editing.
- Cloud storage provider implementation (stub only).
- Access logging (`MaterialAccessLog`) for session materials — not implemented in this plan.
- Material reordering within a session.
