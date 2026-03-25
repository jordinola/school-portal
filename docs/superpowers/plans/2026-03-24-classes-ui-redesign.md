# Classes UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the admin/teacher classes table with a card grid, add a Details tab to the class detail page with inline edit/delete, and rework the Materials tab with a two-view supply-list / student-status-accordion toggle.

**Architecture:** Frontend-only changes across 4 existing files and 1 new component. No backend changes. The Details tab lazy-loads reference data on admin "Edit" click. The Materials tab replaces the always-visible delivery grid with an on-demand Status Update view that fetches the grid fresh and presents a one-at-a-time student accordion.

**Tech Stack:** TypeScript, Next.js App Router, Tailwind CSS v4, react-i18next, axios

**Spec:** `docs/superpowers/specs/2026-03-24-classes-ui-redesign-design.md`

---

## File Map

| Action | File | Responsibility |
|---|---|---|
| Modify | `frontend/src/types/classSession.ts` | Add `gradeLevelId` + `maxCapacity` to `ClassDetail` |
| Modify | `frontend/public/locales/en/classes.json` | New i18n keys |
| Modify | `frontend/public/locales/es/classes.json` | New i18n keys |
| Modify | `frontend/public/locales/fr/classes.json` | New i18n keys |
| Modify | `frontend/src/app/(dashboard)/classes/page.tsx` | Replace table with card grid |
| Create | `frontend/src/app/(dashboard)/classes/[classId]/ClassDetailsTab.tsx` | Details tab: read / edit / delete |
| Modify | `frontend/src/app/(dashboard)/classes/[classId]/page.tsx` | 3-tab layout, Details first |
| Modify | `frontend/src/app/(dashboard)/classes/[classId]/ClassMaterialsTab.tsx` | Two-view supply list / student accordion |

---

### Task 1: Update `ClassDetail` type

**Files:**
- Modify: `frontend/src/types/classSession.ts:63-77`

The `ClassDetail` interface is missing `gradeLevelId` in its `gradeLevel` nested object (needed to pre-populate the grade level select in edit mode) and `maxCapacity` (needed to pre-populate that field).

- [ ] **Step 1: Open the type file and update `ClassDetail`**

In `frontend/src/types/classSession.ts`, find the `ClassDetail` interface (around line 63) and replace it with:

```ts
export interface ClassDetail {
  classId: number;
  className: string;
  maxCapacity: number | null;
  course: { courseId: number; courseName: string };
  section: { sectionId: number; sectionName: string; gradeLevel: { gradeLevelId: number; levelName: string } };
  teacher: { teacherId: number; user: { firstName: string; lastName: string } };
  academicYear: { academicYearId: number; yearName: string; startDate: string; endDate: string };
  scheduleSlots: Array<{
    scheduleSlotId: number;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    roomNumber: string | null;
  }>;
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit
```

Expected: no errors (the backend already returns these fields — only the type was incomplete).

- [ ] **Step 3: Commit**

```bash
git add frontend/src/types/classSession.ts
git commit -m "feat(types): add gradeLevelId and maxCapacity to ClassDetail"
```

---

### Task 2: Add i18n keys to all three locales

**Files:**
- Modify: `frontend/public/locales/en/classes.json`
- Modify: `frontend/public/locales/es/classes.json`
- Modify: `frontend/public/locales/fr/classes.json`

New keys needed: `detailsTab`, `editDetails`, `updateStatus`, `backToSupplyList`, `statusUpdateHeading`, `studentStatusSaved`, `studentStatusError`.

- [ ] **Step 1: Add keys to English locale**

Open `frontend/public/locales/en/classes.json` and append these keys before the closing `}`:

```json
  "detailsTab": "Details",
  "editDetails": "Edit Details",
  "updateStatus": "Update Status",
  "backToSupplyList": "Back",
  "statusUpdateHeading": "Student Delivery Status",
  "studentStatusSaved": "Status saved",
  "studentStatusError": "Failed to save status"
```

- [ ] **Step 2: Add keys to Spanish locale**

Open `frontend/public/locales/es/classes.json` and append:

```json
  "detailsTab": "Detalles",
  "editDetails": "Editar detalles",
  "updateStatus": "Actualizar Estado",
  "backToSupplyList": "Volver",
  "statusUpdateHeading": "Estado de entrega por estudiante",
  "studentStatusSaved": "Estado guardado",
  "studentStatusError": "Error al guardar el estado"
```

- [ ] **Step 3: Add keys to French locale**

Open `frontend/public/locales/fr/classes.json` and append:

```json
  "detailsTab": "Détails",
  "editDetails": "Modifier les détails",
  "updateStatus": "Mettre à jour le statut",
  "backToSupplyList": "Retour",
  "statusUpdateHeading": "État de remise par élève",
  "studentStatusSaved": "Statut enregistré",
  "studentStatusError": "Erreur lors de la sauvegarde"
```

- [ ] **Step 4: Verify JSON is valid**

```bash
node -e "require('./frontend/public/locales/en/classes.json'); require('./frontend/public/locales/es/classes.json'); require('./frontend/public/locales/fr/classes.json'); console.log('JSON valid')"
```

Expected: `JSON valid`

- [ ] **Step 5: Commit**

```bash
git add frontend/public/locales/
git commit -m "i18n: add classes UI redesign translation keys"
```

---

### Task 3: Classes list page — replace table with card grid

**Files:**
- Modify: `frontend/src/app/(dashboard)/classes/page.tsx`

Remove the data table and its edit/delete inline actions. Replace with a responsive card grid. Clean up now-unused state (`editTarget`, `deleteTarget`, `deleteError`, `handleDelete`). Keep the "+ Add Class" modal (create-only).

- [ ] **Step 1: Remove unused state and handlers**

In `frontend/src/app/(dashboard)/classes/page.tsx`, remove these lines:

```ts
// Remove these state declarations:
const [editTarget, setEditTarget] = useState<ClassRecord | null>(null);
const [deleteTarget, setDeleteTarget] = useState<ClassRecord | null>(null);
const [deleteError, setDeleteError] = useState<string | null>(null);

// Remove this handler:
const handleDelete = useCallback(async (cls: ClassRecord) => { ... }, [...]);
```

- [ ] **Step 2: Replace the table JSX block with a card grid**

Find the section starting with `{/* Table */}` (the `loading ? ... : classes.length === 0 ? ... : <div className="overflow-x-auto...">` block) and its closing `}`. Replace the entire block with:

```tsx
{/* Card grid */}
{loading ? (
  <div className="py-8 text-center text-gray-400 text-sm">Loading…</div>
) : classes.length === 0 ? (
  <div className="py-8 text-center text-gray-400 text-sm">{t('noClasses')}</div>
) : (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
    {classes.map((cls) => (
      <div key={cls.classId} className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-sm">
        {/* Indigo header */}
        <div className="bg-indigo-700 text-white px-4 py-3">
          <p className="font-bold text-sm leading-snug">{cls.className}</p>
          <p className="text-xs opacity-75 mt-0.5">
            {cls.section.gradeLevel.levelName} — {cls.section.sectionName}
          </p>
        </div>
        {/* Body */}
        <div className="px-4 py-3 space-y-1.5 text-xs text-gray-600">
          <p>
            <span className="font-medium text-gray-700">{t('teacher')}:</span>{' '}
            {cls.teacher.user.firstName} {cls.teacher.user.lastName}
          </p>
          <p>
            <span className="font-medium text-gray-700">{t('academicYear')}:</span>{' '}
            {cls.academicYear.yearName}
          </p>
          <div className="pt-1">
            <span className="inline-block bg-violet-100 text-violet-700 rounded-full px-2.5 py-0.5 text-xs font-medium">
              {cls.currentEnrollment} {t('enrolled')}
            </span>
          </div>
        </div>
        {/* Footer */}
        <div className="px-4 py-3 border-t border-gray-100 flex justify-end">
          <Link
            href={`/classes/${cls.classId}`}
            className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
          >
            {t('view')} →
          </Link>
        </div>
      </div>
    ))}
  </div>
)}
```

- [ ] **Step 3: Remove the delete confirmation modal JSX**

Find and remove the entire `{/* Delete confirmation */}` block (the `deleteTarget && (...)` block with the fixed overlay).

- [ ] **Step 4: Update the ClassModal call (create-only)**

Find the `{showModal && selectedYearId && (<ClassModal .../>)}` block and replace it with:

```tsx
{showModal && selectedYearId && (
  <ClassModal
    academicYearId={selectedYearId}
    editTarget={null}
    onSuccess={() => { setShowModal(false); load(); }}
    onClose={() => setShowModal(false)}
  />
)}
```

- [ ] **Step 5: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/app/(dashboard)/classes/page.tsx
git commit -m "feat(classes): replace table with card grid for admin/teacher"
```

---

### Task 4: Create `ClassDetailsTab` component

**Files:**
- Create: `frontend/src/app/(dashboard)/classes/[classId]/ClassDetailsTab.tsx`

This component handles read mode (class info display), edit mode (inline form — admin only), and delete confirmation (admin only). Reference data (courses, teachers, grade levels, sections) is loaded lazily only when admin clicks "Edit Details".

- [ ] **Step 1: Create the file with full implementation**

Create `frontend/src/app/(dashboard)/classes/[classId]/ClassDetailsTab.tsx`:

```tsx
'use client';

import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import apiClient from '@/lib/axios';
import type { ClassDetail } from '@/types/classSession';

interface GradeLevel { gradeLevelId: number; levelName: string }
interface Section { sectionId: number; sectionName: string }
interface Course { courseId: number; courseName: string; courseCode: string }
interface Teacher { teacherId: number; user: { firstName: string; lastName: string } }

interface Props {
  classId: number;
  classDetail: ClassDetail | null;
  isAdmin: boolean;
  onUpdated: () => void;
}

export default function ClassDetailsTab({ classId, classDetail, isAdmin, onUpdated }: Props) {
  const { t } = useTranslation('classes');
  const router = useRouter();

  const [mode, setMode] = useState<'read' | 'edit'>('read');

  // Reference data (loaded on first Edit click)
  const [gradeLevels, setGradeLevels] = useState<GradeLevel[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  // Edit form fields
  const [selectedGl, setSelectedGl] = useState<number | ''>('');
  const [sectionId, setSectionId] = useState<number | ''>('');
  const [courseId, setCourseId] = useState<number | ''>('');
  const [teacherId, setTeacherId] = useState<number | ''>('');
  const [className, setClassName] = useState('');
  const [maxCapacity, setMaxCapacity] = useState('');

  const [refLoading, setRefLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Delete state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleEnterEdit = useCallback(async () => {
    if (!classDetail) return;
    setRefLoading(true);
    try {
      const glId = classDetail.section.gradeLevel.gradeLevelId;
      const [glRes, courseRes, teacherRes, secRes] = await Promise.all([
        apiClient.get<{ data: GradeLevel[] }>('/api/grade-levels'),
        apiClient.get<{ data: Course[] }>('/api/courses'),
        apiClient.get<{ data: Teacher[] }>('/api/teachers'),
        apiClient.get<{ data: Section[] }>(
          `/api/sections?gradeLevelId=${glId}&academicYearId=${classDetail.academicYear.academicYearId}`
        ),
      ]);
      setGradeLevels(glRes.data.data);
      setCourses(courseRes.data.data);
      setTeachers(teacherRes.data.data);
      setSections(secRes.data.data);
      setSelectedGl(glId);
      setSectionId(classDetail.section.sectionId);
      setCourseId(classDetail.course.courseId);
      setTeacherId(classDetail.teacher.teacherId);
      setClassName(classDetail.className);
      setMaxCapacity(classDetail.maxCapacity != null ? String(classDetail.maxCapacity) : '');
      setSaveMsg(null);
      setMode('edit');
    } catch {
      // silently stay in read mode on reference data fetch failure
    } finally {
      setRefLoading(false);
    }
  }, [classDetail]);

  const handleGlChange = useCallback(async (glId: number | '') => {
    setSelectedGl(glId);
    setSectionId('');
    if (!glId || !classDetail) { setSections([]); return; }
    try {
      const res = await apiClient.get<{ data: Section[] }>(
        `/api/sections?gradeLevelId=${glId}&academicYearId=${classDetail.academicYear.academicYearId}`
      );
      setSections(res.data.data);
    } catch {
      setSections([]);
    }
  }, [classDetail]);

  const handleSave = useCallback(async () => {
    if (!classDetail || !courseId || !sectionId || !teacherId || !className) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      await apiClient.put(`/api/classes/${classId}`, {
        courseId: Number(courseId),
        sectionId: Number(sectionId),
        teacherId: Number(teacherId),
        academicYearId: classDetail.academicYear.academicYearId,
        className,
        maxCapacity: maxCapacity ? Number(maxCapacity) : null,
      });
      onUpdated();
      setMode('read');
      setSaveMsg({ type: 'success', text: t('saveSuccess') });
    } catch (err: unknown) {
      const e = err as { response?: { status?: number } };
      setSaveMsg({
        type: 'error',
        text: e.response?.status === 409 ? t('duplicateError') : t('saveError'),
      });
    } finally {
      setSaving(false);
    }
  }, [classDetail, classId, courseId, sectionId, teacherId, className, maxCapacity, onUpdated, t]);

  const handleDelete = useCallback(async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiClient.delete(`/api/classes/${classId}`);
      router.push('/classes');
    } catch (err: unknown) {
      const e = err as { response?: { status?: number } };
      setDeleteError(e.response?.status === 422 ? t('deleteBlocked') : t('deleteError'));
    } finally {
      setDeleting(false);
    }
  }, [classId, router, t]);

  if (!classDetail) {
    return <p className="text-sm text-gray-400">Loading…</p>;
  }

  if (mode === 'edit') {
    return (
      <div className="max-w-md space-y-4">
        <h3 className="text-sm font-semibold text-gray-900">{t('editDetails')}</h3>

        {/* Course */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">{t('course')}</label>
          <select
            value={courseId}
            onChange={(e) => setCourseId(Number(e.target.value) || '')}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">{t('selectCourse')}</option>
            {courses.map((c) => (
              <option key={c.courseId} value={c.courseId}>{c.courseName} ({c.courseCode})</option>
            ))}
          </select>
        </div>

        {/* Grade level → Section */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">{t('gradeLevel')}</label>
            <select
              value={selectedGl}
              onChange={(e) => handleGlChange(Number(e.target.value) || '')}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">{t('selectGradeLevel')}</option>
              {gradeLevels.map((gl) => (
                <option key={gl.gradeLevelId} value={gl.gradeLevelId}>{gl.levelName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">{t('section')}</label>
            <select
              value={sectionId}
              onChange={(e) => setSectionId(Number(e.target.value) || '')}
              disabled={!sections.length}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm disabled:opacity-50"
            >
              <option value="">{t('selectSection')}</option>
              {sections.map((s) => (
                <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Teacher */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">{t('teacher')}</label>
          <select
            value={teacherId}
            onChange={(e) => setTeacherId(Number(e.target.value) || '')}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">{t('selectTeacher')}</option>
            {teachers.map((tc) => (
              <option key={tc.teacherId} value={tc.teacherId}>
                {tc.user.firstName} {tc.user.lastName}
              </option>
            ))}
          </select>
        </div>

        {/* Class name */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">{t('className')}</label>
          <input
            type="text"
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          />
        </div>

        {/* Max capacity */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            {t('maxCapacity')} <span className="text-gray-400 font-normal">(optional)</span>
          </label>
          <input
            type="number"
            min={1}
            value={maxCapacity}
            onChange={(e) => setMaxCapacity(e.target.value)}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          />
        </div>

        {saveMsg && (
          <p className={`text-sm ${saveMsg.type === 'error' ? 'text-red-600' : 'text-green-600'}`}>
            {saveMsg.text}
          </p>
        )}

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !courseId || !sectionId || !teacherId || !className}
            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? t('saving') : t('save')}
          </button>
          <button
            type="button"
            onClick={() => setMode('read')}
            className="text-sm text-gray-600 hover:underline"
          >
            {t('cancel')}
          </button>
        </div>
      </div>
    );
  }

  // Read mode
  return (
    <div className="max-w-md space-y-5">
      {isAdmin && (
        <div className="flex gap-2 justify-end">
          <button
            type="button"
            onClick={handleEnterEdit}
            disabled={refLoading}
            className="rounded border border-blue-300 px-3 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 disabled:opacity-50"
          >
            {refLoading ? t('saving') : t('editDetails')}
          </button>
          <button
            type="button"
            onClick={() => { setShowDeleteConfirm(true); setDeleteError(null); }}
            className="rounded border border-red-300 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
          >
            {t('deleteClass')}
          </button>
        </div>
      )}

      {saveMsg?.type === 'success' && (
        <p className="text-sm text-green-600">{saveMsg.text}</p>
      )}

      <dl className="space-y-4">
        <DetailRow label={t('className')} value={classDetail.className} />
        <DetailRow label={t('course')} value={classDetail.course.courseName} />
        <DetailRow
          label={t('teacher')}
          value={`${classDetail.teacher.user.firstName} ${classDetail.teacher.user.lastName}`}
        />
        <DetailRow
          label={t('gradeLevel')}
          value={`${classDetail.section.gradeLevel.levelName} — ${classDetail.section.sectionName}`}
        />
        <DetailRow label={t('academicYear')} value={classDetail.academicYear.yearName} />
        {classDetail.scheduleSlots.length > 0 && (
          <div>
            <dt className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('schedule')}</dt>
            <dd className="mt-1 space-y-0.5">
              {classDetail.scheduleSlots.map((s) => (
                <p key={s.scheduleSlotId} className="text-sm text-gray-800">
                  {s.dayOfWeek} · {s.startTime}–{s.endTime}{s.roomNumber ? ` · ${s.roomNumber}` : ''}
                </p>
              ))}
            </dd>
          </div>
        )}
      </dl>

      {/* Delete confirmation modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl space-y-4">
            <p className="text-sm text-gray-700">{t('deleteConfirm')}</p>
            <p className="text-sm font-medium">{classDetail.className}</p>
            {deleteError && <p className="text-sm text-red-600">{deleteError}</p>}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => { setShowDeleteConfirm(false); setDeleteError(null); }}
                className="text-sm text-gray-600 hover:underline"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="rounded bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {t('deleteClass')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</dt>
      <dd className="mt-1 text-sm text-gray-800">{value}</dd>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/(dashboard)/classes/[classId]/ClassDetailsTab.tsx
git commit -m "feat(classes): add ClassDetailsTab with inline edit and delete"
```

---

### Task 5: Wire Details tab into the class detail page

**Files:**
- Modify: `frontend/src/app/(dashboard)/classes/[classId]/page.tsx`

Changes needed:
1. Derive `isAdmin` from auth store
2. Extract `loadClassDetail` as a stable callback so `ClassDetailsTab.onUpdated` can trigger a refresh
3. Change `Tab` type to `'details' | 'sessions' | 'materials'` and default to `'details'`
4. Add Details tab to the `tabs` array (first)
5. Import and render `ClassDetailsTab`

- [ ] **Step 1: Add `isAdmin` and extract `loadClassDetail`**

Find the top of the `ClassPage` function. After `const isStudent = user?.roles?.includes('Student') ?? false;`, add:

```ts
const isAdmin = user?.roles?.includes('Administrator') ?? false;
```

Find the existing `useEffect` that calls:
```ts
apiClient.get<{ data: ClassDetail }>(`/api/classes/${classId}`)
  .then((res) => { setClassDetail(res.data.data); })
  .catch(() => setNotFound(true));
```

Extract it into a `useCallback` above the effect:

```ts
const loadClassDetail = useCallback(() => {
  apiClient
    .get<{ data: ClassDetail }>(`/api/classes/${classId}`)
    .then((res) => setClassDetail(res.data.data))
    .catch(() => setNotFound(true));
}, [classId]);

useEffect(() => {
  loadClassDetail();
  loadSessions();
}, [loadClassDetail, loadSessions]);
```

- [ ] **Step 2: Change tab type and default**

Find:
```ts
type Tab = 'sessions' | 'materials';
const [activeTab, setActiveTab] = useState<Tab>('sessions');
```

Replace with:
```ts
type Tab = 'details' | 'sessions' | 'materials';
const [activeTab, setActiveTab] = useState<Tab>('details');
```

- [ ] **Step 3: Add Details to the tabs array**

Find:
```ts
const tabs: { key: Tab; label: string }[] = [
  { key: 'sessions', label: t('sessions') },
  { key: 'materials', label: t('materialsTab') },
];
```

Replace with:
```ts
const tabs: { key: Tab; label: string }[] = [
  { key: 'details', label: t('detailsTab') },
  { key: 'sessions', label: t('sessions') },
  { key: 'materials', label: t('materialsTab') },
];
```

- [ ] **Step 4: Add ClassDetailsTab import**

At the top of the file, after existing imports, add:

```ts
import ClassDetailsTab from './ClassDetailsTab';
```

- [ ] **Step 5: Add the Details tab panel**

Find the `{/* Sessions tab */}` block. Above it, insert:

```tsx
{/* Details tab */}
{activeTab === 'details' && (
  <div role="tabpanel" className="flex-1 overflow-y-auto p-6">
    <ClassDetailsTab
      classId={classId}
      classDetail={classDetail}
      isAdmin={isAdmin}
      onUpdated={loadClassDetail}
    />
  </div>
)}
```

- [ ] **Step 6: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/app/(dashboard)/classes/[classId]/page.tsx
git commit -m "feat(classes): add Details tab to class detail page"
```

---

### Task 6: Rework `ClassMaterialsTab` — two-view toggle

**Files:**
- Modify: `frontend/src/app/(dashboard)/classes/[classId]/ClassMaterialsTab.tsx`

The teacher view currently shows a supply list and a delivery grid side by side. Replace with two distinct views: a Supply List view (default) and a Status Update view (triggered by button click).

Key changes to `TeacherMaterialsView`:
- Remove the delivery grid table section entirely
- Remove `loadGrid`, `savingDelivery`, `deliveryMsg` state and the `handleSaveDelivery` / `handleStatusChange` handlers
- Add `view: 'supplyList' | 'statusUpdate'` state
- Add `handleOpenStatusUpdate` — fetches the grid fresh, initializes local statuses, switches to status update view
- Add student accordion (single-open) with per-student Save

- [ ] **Step 1: Replace `TeacherMaterialsView` with the new two-view implementation**

In `frontend/src/app/(dashboard)/classes/[classId]/ClassMaterialsTab.tsx`, replace the entire `TeacherMaterialsView` function (lines 58–258) with:

```tsx
function TeacherMaterialsView({ classId }: { classId: number }) {
  const { t } = useTranslation('classes');

  // Supply list state
  const [materials, setMaterials] = useState<ClassMaterial[]>([]);
  const [newItemName, setNewItemName] = useState('');
  const [addingItem, setAddingItem] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // View state
  const [view, setView] = useState<'supplyList' | 'statusUpdate'>('supplyList');

  // Status update view state
  const [grid, setGrid] = useState<DeliveryGrid | null>(null);
  const [gridLoading, setGridLoading] = useState(false);
  const [gridError, setGridError] = useState<string | null>(null);
  const [localStatuses, setLocalStatuses] = useState<Record<string, MaterialDeliveryStatus>>({});
  const [expandedEnrollmentId, setExpandedEnrollmentId] = useState<number | null>(null);
  const [savingFor, setSavingFor] = useState<number | null>(null);
  const [saveMsg, setSaveMsg] = useState<Record<number, { type: 'success' | 'error'; text: string }>>({});

  const loadMaterials = useCallback(() => {
    apiClient
      .get<{ data: ClassMaterial[] }>(`/api/classes/${classId}/class-materials`)
      .then((res) => setMaterials(res.data.data))
      .catch(() => setListError(t('loadMaterialsError')));
  }, [classId, t]);

  useEffect(() => { loadMaterials(); }, [loadMaterials]);

  const handleAddItem = async () => {
    if (!newItemName.trim()) return;
    setAddingItem(true);
    try {
      await apiClient.post(`/api/classes/${classId}/class-materials`, { name: newItemName.trim() });
      setNewItemName('');
      loadMaterials();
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
    } catch {
      setListError(t('loadMaterialsError'));
    }
  };

  const handleOpenStatusUpdate = async () => {
    setGridLoading(true);
    setGridError(null);
    try {
      const res = await apiClient.get<{ data: DeliveryGrid }>(
        `/api/classes/${classId}/class-materials/delivery`
      );
      const data = res.data.data;
      setGrid(data);
      const init: Record<string, MaterialDeliveryStatus> = {};
      for (const row of data.rows) {
        for (const [matId, status] of Object.entries(row.statuses)) {
          init[`${matId}:${row.enrollmentId}`] = status as MaterialDeliveryStatus;
        }
      }
      setLocalStatuses(init);
      setExpandedEnrollmentId(null);
      setSaveMsg({});
      setView('statusUpdate');
    } catch {
      setGridError(t('loadMaterialsError'));
    } finally {
      setGridLoading(false);
    }
  };

  const handleToggleStudent = (enrollmentId: number) => {
    setExpandedEnrollmentId((prev) => (prev === enrollmentId ? null : enrollmentId));
  };

  const handleStatusChange = (
    materialId: number,
    enrollmentId: number,
    status: MaterialDeliveryStatus
  ) => {
    setLocalStatuses((prev) => ({ ...prev, [`${materialId}:${enrollmentId}`]: status }));
  };

  const handleSaveStudent = async (enrollmentId: number) => {
    if (!grid) return;
    setSavingFor(enrollmentId);
    try {
      const updates = grid.materials.map((mat) => ({
        classMaterialId: mat.classMaterialId,
        enrollmentId,
        status: localStatuses[`${mat.classMaterialId}:${enrollmentId}`] ?? 'Pending',
      }));
      await apiClient.put(`/api/classes/${classId}/class-materials/delivery`, { updates });
      setSaveMsg((prev) => ({
        ...prev,
        [enrollmentId]: { type: 'success', text: t('studentStatusSaved') },
      }));
      setExpandedEnrollmentId(null);
    } catch {
      setSaveMsg((prev) => ({
        ...prev,
        [enrollmentId]: { type: 'error', text: t('studentStatusError') },
      }));
    } finally {
      setSavingFor(null);
    }
  };

  // ── Status Update view ────────────────────────────────────────────────────
  if (view === 'statusUpdate') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setView('supplyList')}
            className="text-sm text-blue-600 hover:underline"
          >
            ← {t('backToSupplyList')}
          </button>
          <h3 className="text-sm font-semibold text-gray-900">{t('statusUpdateHeading')}</h3>
        </div>

        {gridLoading && <p className="text-sm text-gray-400">{t('saving')}</p>}
        {gridError && <p className="text-sm text-red-500">{gridError}</p>}

        {grid && grid.rows.length === 0 && (
          <p className="text-sm text-gray-400">{t('noEnrolledStudents')}</p>
        )}

        {grid && grid.rows.length > 0 && (
          <ul className="divide-y divide-gray-100 rounded-md border border-gray-200 overflow-hidden">
            {grid.rows.map((row) => {
              const isExpanded = expandedEnrollmentId === row.enrollmentId;
              return (
                <li key={row.enrollmentId}>
                  <button
                    type="button"
                    onClick={() => handleToggleStudent(row.enrollmentId)}
                    className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50"
                  >
                    <span className="text-sm font-medium text-gray-900">{row.studentName}</span>
                    <span className="text-xs text-gray-400">{isExpanded ? '▼' : '▶'}</span>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 space-y-3 bg-gray-50 border-t border-gray-100">
                      <ul className="space-y-2 pt-3">
                        {grid.materials.map((mat) => (
                          <li key={mat.classMaterialId} className="flex items-center justify-between gap-3">
                            <span className="text-sm text-gray-800">{mat.name}</span>
                            <select
                              value={
                                localStatuses[`${mat.classMaterialId}:${row.enrollmentId}`] ?? 'Pending'
                              }
                              onChange={(e) =>
                                handleStatusChange(
                                  mat.classMaterialId,
                                  row.enrollmentId,
                                  e.target.value as MaterialDeliveryStatus
                                )
                              }
                              className="rounded border border-gray-300 px-1.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                              {DELIVERY_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {t(`deliveryStatus.${opt}`)}
                                </option>
                              ))}
                            </select>
                          </li>
                        ))}
                      </ul>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleSaveStudent(row.enrollmentId)}
                          disabled={savingFor === row.enrollmentId}
                          className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {savingFor === row.enrollmentId ? t('saving') : t('save')}
                        </button>
                        {saveMsg[row.enrollmentId] && (
                          <span
                            className={`text-xs ${
                              saveMsg[row.enrollmentId].type === 'success'
                                ? 'text-green-600'
                                : 'text-red-500'
                            }`}
                          >
                            {saveMsg[row.enrollmentId].text}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  // ── Supply List view ──────────────────────────────────────────────────────
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-900">{t('supplyList')}</h3>
        {materials.length > 0 && (
          <button
            type="button"
            onClick={handleOpenStatusUpdate}
            disabled={gridLoading}
            className="rounded border border-blue-300 px-3 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 disabled:opacity-50"
          >
            {gridLoading ? t('saving') : t('updateStatus')}
          </button>
        )}
      </div>

      {listError && <p className="text-xs text-red-500">{listError}</p>}

      {materials.length > 0 && (
        <ul className="divide-y divide-gray-100 rounded-md border border-gray-200 overflow-hidden">
          {materials.map((m) => (
            <li key={m.classMaterialId} className="flex items-center justify-between px-3 py-2 gap-3">
              <span className="text-sm text-gray-800">{m.name}</span>
              <button
                type="button"
                onClick={() => handleDelete(m.classMaterialId)}
                className="text-xs text-red-500 hover:underline shrink-0"
              >
                {t('deleteSupplyItem')}
              </button>
            </li>
          ))}
        </ul>
      )}

      {materials.length === 0 && <p className="text-sm text-gray-400">{t('noSupplyItems')}</p>}

      <div className="flex gap-2">
        <input
          type="text"
          value={newItemName}
          onChange={(e) => setNewItemName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAddItem()}
          placeholder={t('supplyItemPlaceholder')}
          maxLength={300}
          className="flex-1 rounded border border-gray-200 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="button"
          onClick={handleAddItem}
          disabled={addingItem || !newItemName.trim()}
          className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {t('addSupplyItem')}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/(dashboard)/classes/[classId]/ClassMaterialsTab.tsx
git commit -m "feat(classes): rework Materials tab with two-view supply list and student accordion"
```

---

### Task 7: Final verification

- [ ] **Step 1: Run a full TypeScript build**

```bash
cd frontend && pnpm build
```

Expected: Build succeeds with no TypeScript errors.

- [ ] **Step 2: Smoke-test as Admin**

Start the full stack (`cd backend && pnpm dev` in one terminal, `cd frontend && pnpm dev` in another).

Log in as an Administrator:
- Go to `/classes`. Confirm cards render with indigo header, teacher, year, enrolled badge, and "View →" button. Confirm "+ Add Class" button is visible.
- Click "View →" on any card. Confirm the class detail page opens on the **Details** tab.
- Confirm read mode shows class name, course, teacher, grade/section, academic year, schedule.
- Confirm "Edit Details" and "Delete" buttons are visible.
- Click "Edit Details": confirm the inline form pre-populates all fields, cascading section loads when grade level changes, Save/Cancel work.
- Click "Delete": confirm the modal overlay appears with class name, cancel works, confirm triggers deletion and redirects.
- Switch to the **Materials** tab. Confirm supply list + "Update Status" button (if items exist). Confirm "Update Status" loads students, accordion works, per-student Save works.
- Switch to the **Sessions** tab. Confirm it is unchanged.

- [ ] **Step 3: Smoke-test as Teacher**

Log in as a Teacher:
- Go to `/classes`. Confirm cards render (same as admin but no "+ Add Class" button).
- Enter a class detail. Confirm Details tab shows read mode only — no "Edit Details" or "Delete" buttons.

- [ ] **Step 4: Smoke-test as Student**

Log in as a Student:
- Go to `/classes`. Confirm student card view still shows (unchanged `StudentClassCards` component).
- Enter a class via "View sessions". Confirm the 3-tab layout is visible, Details tab shows correctly with no admin actions.
- Materials tab: confirm `MyMaterialsView` (student read-only supply status list) still renders.

- [ ] **Step 5: Final commit (if no changes needed)**

If no fixes were needed during smoke-testing, the branch is ready for review:

```bash
git log --oneline -6
```

Expected commits (roughly):
```
feat(classes): rework Materials tab with two-view supply list and student accordion
feat(classes): add Details tab to class detail page
feat(classes): add ClassDetailsTab with inline edit and delete
feat(classes): replace table with card grid for admin/teacher
i18n: add classes UI redesign translation keys
feat(types): add gradeLevelId and maxCapacity to ClassDetail
```
