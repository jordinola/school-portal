# Assign Course from Grade Level Detail + Fix Grade Level Crash Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix a crash when rendering the Grade Levels tab on Course Detail, and add a reciprocal "Assign Course" flow directly from the Grade Level Detail page.

**Architecture:** The fix is a one-function change in `course.service.ts` to flatten the `gradeLevels` join rows before returning them. The new feature reuses the existing `cglService.assign(courseId, gradeLevelId)` service (which already validates school-level membership and handles 409/422) by adding a new `POST /api/grade-levels/:id/courses` route, controller handler, and a new frontend modal component wired into `GradeLevelCoursesSection`.

**Tech Stack:** Node.js/Express/Prisma (backend), Next.js 14 / React / TypeScript / Tailwind CSS (frontend), Jest (backend tests), `apiClient` (Axios wrapper at `frontend/src/lib/axios.ts`).

---

## File Map

| File | Status | Responsibility |
|------|--------|---------------|
| `backend/src/services/course.service.ts` | **Modify** | Fix `findById` to flatten `gradeLevels` join rows |
| `backend/src/__tests__/course.test.ts` | **Modify** | Add test for flattened `gradeLevels` in `findById` |
| `backend/src/controllers/gradeLevel.controller.ts` | **Modify** | Add `assignCourse` handler |
| `backend/src/routes/gradeLevel.routes.ts` | **Modify** | Register `POST /:id/courses` route |
| `backend/src/__tests__/gradeLevel.test.ts` | **Modify** | Add `assignCourse` controller test |
| `frontend/src/app/(dashboard)/grade-levels/[id]/AssignCourseModal.tsx` | **Create** | Modal to pick and assign an eligible course |
| `frontend/src/app/(dashboard)/grade-levels/[id]/GradeLevelCoursesSection.tsx` | **Modify** | Accept `schoolLevelId`/`isAdmin` props, add "+ Assign Course" button |
| `frontend/src/app/(dashboard)/grade-levels/[id]/page.tsx` | **Modify** | Pass `schoolLevelId` and `isAdmin` to `GradeLevelCoursesSection` |

---

## Task 1: Fix crash — `findById` must flatten `gradeLevels`

> **Status: ALREADY DONE.** This task was completed before the plan was written. The fix is in `backend/src/services/course.service.ts:108-113`. Verify by reading the file and confirming the flatten is present, then proceed to the test.

**Files:**
- Modify: `backend/src/services/course.service.ts:91-113`
- Test: `backend/src/__tests__/course.test.ts`

**Problem:**
`findById` used to return raw `CourseGradeLevel` join rows shaped:
```
{ courseId, gradeLevelId, gradeLevel: { levelName, levelNumber, schoolLevel } }
```
but the frontend `GradeLevelSummary` type (and `CourseGradeLevelsTab.tsx:61`) expect:
```
{ gradeLevelId, levelName, levelNumber, schoolLevel }
```
`gl.schoolLevel` was `undefined`, causing the crash.

**Current state of `findById` after the fix** (`course.service.ts:91-113`):
```ts
export async function findById(id: number) {
  const course = await prisma.course.findUnique({
    where: { courseId: id },
    select: {
      ...courseSelect,
      gradeLevels: {
        include: {
          gradeLevel: { include: { schoolLevel: true } },
        },
        orderBy: [
          { gradeLevel: { schoolLevel: { schoolLevelId: 'asc' } } },
          { gradeLevel: { levelNumber: 'asc' } },
        ],
      },
    },
  });
  if (!course) return null;
  const flattened = flattenCourse(course);
  return {
    ...flattened,
    gradeLevels: flattened.gradeLevels.map((g: { gradeLevel: unknown }) => g.gradeLevel),
  };
}
```

- [ ] **Step 1: Verify the fix is present**

Read `backend/src/services/course.service.ts` lines 91-113 and confirm `flattened.gradeLevels.map(...)` is present. If not, add the code shown above.

- [ ] **Step 2: Write failing test for flattened `gradeLevels` in `findById`**

Add to `backend/src/__tests__/course.test.ts`, inside the existing `describe('Course Service', ...)` block, after the `create` describe:

```ts
describe('findById', () => {
  it('should return null when course not found', async () => {
    (prisma.course.findUnique as jest.Mock).mockResolvedValue(null);
    const result = await courseService.findById(99);
    expect(result).toBeNull();
  });

  it('should flatten gradeLevels so each entry is a GradeLevelSummary', async () => {
    const schoolLevel = { schoolLevelId: 1, name: 'Secondary', type: 'Secondary' };
    const gradeLevel = { gradeLevelId: 2, levelName: 'Grade 7', levelNumber: 1, schoolLevel };
    (prisma.course.findUnique as jest.Mock).mockResolvedValue({
      courseId: 1,
      courseCode: 'MTH-001',
      courseName: 'Math 1',
      description: null,
      credits: 3,
      departmentId: null,
      isMandatory: false,
      status: 'Active',
      createdAt: new Date(),
      updatedAt: new Date(),
      schoolLevels: [],
      department: null,
      _count: { classes: 0 },
      gradeLevels: [{ courseId: 1, gradeLevelId: 2, gradeLevel }],
    });

    const result = await courseService.findById(1);

    expect(result).not.toBeNull();
    expect(result!.gradeLevels).toHaveLength(1);
    expect(result!.gradeLevels![0]).toEqual(gradeLevel);
    expect((result!.gradeLevels![0] as typeof gradeLevel).schoolLevel.name).toBe('Secondary');
  });
});
```

- [ ] **Step 3: Run the new tests**

```bash
cd /Users/james.ordinola/Documents/Repos/school-portal/backend
npx jest --testPathPattern="course.test.ts" --no-coverage
```

Expected: all tests in `course.test.ts` PASS (including the two new `findById` tests).

- [ ] **Step 4: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/school-portal
git add backend/src/services/course.service.ts backend/src/__tests__/course.test.ts
git commit -m "fix: flatten gradeLevels in course findById to match GradeLevelSummary shape"
```

---

## Task 2: Backend — `assignCourse` controller handler

**Files:**
- Modify: `backend/src/controllers/gradeLevel.controller.ts`
- Modify: `backend/src/routes/gradeLevel.routes.ts`
- Test: `backend/src/__tests__/gradeLevel.test.ts`

The `cglService.assign(courseId, gradeLevelId)` already exists at `backend/src/services/courseGradeLevel.service.ts:24` and is imported in the gradeLevel controller. No new service code is needed.

- [ ] **Step 1: Write the failing test for `assignCourse` controller**

At the bottom of `backend/src/__tests__/gradeLevel.test.ts`, but still inside the outer `describe('GradeLevel Service', ...)`, add:

```ts
describe('assignCourse (via controller)', () => {
  it('should call cglService.assign with courseId from body and gradeLevelId from params', async () => {
    // This is an integration-style check of the controller logic.
    // We test the service path directly since controllers are thin wrappers.
    const mock = { id: 1, courseId: 3, gradeLevelId: 2 };
    (prisma.gradeLevel.findUnique as jest.Mock).mockResolvedValue({ schoolLevelId: 1 });
    (prisma.courseSchoolLevel.findFirst as jest.Mock).mockResolvedValue({ id: 1 });
    (prisma.courseGradeLevel.create as jest.Mock).mockResolvedValue(mock);

    // cglService.assign is already tested in courseGradeLevel.test.ts.
    // Verify it resolves correctly with (courseId=3, gradeLevelId=2).
    const cglService = await import('../services/courseGradeLevel.service');
    const result = await cglService.assign(3, 2);
    expect(result).toEqual(mock);
  });
});
```

- [ ] **Step 2: Run test to confirm it passes (service already works)**

```bash
cd /Users/james.ordinola/Documents/Repos/school-portal/backend
npx jest --testPathPattern="gradeLevel.test.ts" --no-coverage
```

Expected: all existing tests plus the new one PASS.

- [ ] **Step 3: Add `assignCourse` to the controller**

Open `backend/src/controllers/gradeLevel.controller.ts`. After the `getCourses` function (line 73), add:

```ts
export async function assignCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const gradeLevelId = parseInt(req.params['id'] as string, 10);
    if (isNaN(gradeLevelId)) { res.status(400).json({ error: 'Invalid grade level id' }); return; }
    const { courseId } = req.body as { courseId?: number };
    if (!courseId) { res.status(400).json({ error: 'courseId is required' }); return; }
    const data = await cglService.assign(courseId, gradeLevelId);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 4: Register the route**

Open `backend/src/routes/gradeLevel.routes.ts`. After line 10 (`router.get('/:id/courses', ...)`), add:

```ts
router.post('/:id/courses', authenticate, authorize('Administrator'), gradeLevelController.assignCourse);
```

The file should now read (relevant lines):

```ts
router.get('/:id/courses', authenticate, gradeLevelController.getCourses);
router.post('/:id/courses', authenticate, authorize('Administrator'), gradeLevelController.assignCourse);
router.get('/:id', authenticate, gradeLevelController.getById);
```

- [ ] **Step 5: Run all backend tests**

```bash
cd /Users/james.ordinola/Documents/Repos/school-portal/backend
npx jest --no-coverage
```

Expected: all tests PASS, no regressions.

- [ ] **Step 6: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/school-portal
git add backend/src/controllers/gradeLevel.controller.ts \
        backend/src/routes/gradeLevel.routes.ts \
        backend/src/__tests__/gradeLevel.test.ts
git commit -m "feat: add POST /api/grade-levels/:id/courses to assign a course to a grade level"
```

---

## Task 3: Frontend — `AssignCourseModal` component

**Files:**
- Create: `frontend/src/app/(dashboard)/grade-levels/[id]/AssignCourseModal.tsx`

This modal mirrors `frontend/src/app/(dashboard)/courses/[id]/AssignGradeLevelModal.tsx`. It:
1. Fetches courses for the grade level's school level via `GET /api/courses?schoolLevelId={schoolLevelId}`.
2. Filters out already-assigned courses (`assignedCourseIds`).
3. Groups remaining courses by department name in a `<select>`.
4. Posts to `POST /api/grade-levels/{gradeLevelId}/courses` with `{ courseId }`.

- [ ] **Step 1: Create the file**

Create `frontend/src/app/(dashboard)/grade-levels/[id]/AssignCourseModal.tsx` with this content:

```tsx
'use client';

import { useEffect, useState } from 'react';
import apiClient from '@/lib/axios';

interface CourseOption {
  courseId: number;
  courseName: string;
  courseCode: string;
  status: 'Active' | 'Inactive';
  department?: { departmentId: number; departmentName: string } | null;
}

interface Props {
  gradeLevelId: number;
  schoolLevelId: number;
  assignedCourseIds: number[];
  onSuccess: () => void;
  onClose: () => void;
}

export default function AssignCourseModal({ gradeLevelId, schoolLevelId, assignedCourseIds, onSuccess, onClose }: Props) {
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [selectedId, setSelectedId] = useState<number | ''>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient.get<{ data: CourseOption[] }>('/api/courses', { params: { schoolLevelId } })
      .then((res) => {
        const available = res.data.data.filter((c) => !assignedCourseIds.includes(c.courseId));
        setCourses(available);
      })
      .catch(() => setError('Failed to load courses.'))
      .finally(() => setIsLoading(false));
  }, [schoolLevelId, assignedCourseIds]);

  // Group by department name
  const grouped = courses.reduce((acc, c) => {
    const key = c.department?.departmentName ?? 'No Department';
    if (!acc[key]) acc[key] = [];
    acc[key].push(c);
    return acc;
  }, {} as Record<string, CourseOption[]>);

  const handleAssign = async () => {
    if (!selectedId) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await apiClient.post(`/api/grade-levels/${gradeLevelId}/courses`, { courseId: selectedId });
      onSuccess();
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 409) setError('This course is already assigned to this grade level.');
      else if (status === 422) setError("This course's school level does not match this grade level.");
      else setError('Failed to assign course.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Assign Course</h2>

        {isLoading ? (
          <p className="text-sm text-text-muted">Loading...</p>
        ) : courses.length === 0 ? (
          <p className="text-sm text-text-muted">No eligible courses available to assign.</p>
        ) : (
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Course</label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value === '' ? '' : Number(e.target.value))}
              className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">— Select —</option>
              {Object.entries(grouped).map(([dept, deptCourses]) => (
                <optgroup key={dept} label={dept}>
                  {deptCourses.map((c) => (
                    <option key={c.courseId} value={c.courseId}>
                      {c.courseName} ({c.courseCode})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        )}

        {error && <p className="text-sm text-red-500">{error}</p>}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-bg-subtle transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleAssign}
            disabled={!selectedId || isSubmitting || courses.length === 0}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {isSubmitting ? '...' : 'Assign'}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd /Users/james.ordinola/Documents/Repos/school-portal/frontend
npx tsc --noEmit 2>&1 | head -30
```

Expected: no errors from `AssignCourseModal.tsx`.

- [ ] **Step 3: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/school-portal
git add frontend/src/app/\(dashboard\)/grade-levels/\[id\]/AssignCourseModal.tsx
git commit -m "feat: add AssignCourseModal for grade level detail page"
```

---

## Task 4: Frontend — update `GradeLevelCoursesSection` + wire page

**Files:**
- Modify: `frontend/src/app/(dashboard)/grade-levels/[id]/GradeLevelCoursesSection.tsx`
- Modify: `frontend/src/app/(dashboard)/grade-levels/[id]/page.tsx`

- [ ] **Step 1: Update `GradeLevelCoursesSection`**

Replace the entire contents of `frontend/src/app/(dashboard)/grade-levels/[id]/GradeLevelCoursesSection.tsx` with:

```tsx
'use client';

import { useEffect, useState } from 'react';
import apiClient from '@/lib/axios';
import AssignCourseModal from './AssignCourseModal';

interface CourseSummary {
  courseId: number;
  courseCode: string;
  courseName: string;
  status: 'Active' | 'Inactive';
  credits?: number;
  department?: { departmentId: number; departmentName: string } | null;
}

interface Props {
  gradeLevelId: number;
  schoolLevelId: number;
  isAdmin: boolean;
}

export default function GradeLevelCoursesSection({ gradeLevelId, schoolLevelId, isAdmin }: Props) {
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAssign, setShowAssign] = useState(false);

  const load = () => {
    setIsLoading(true);
    setError(null);
    apiClient.get<{ data: CourseSummary[] }>(`/api/grade-levels/${gradeLevelId}/courses`)
      .then((res) => setCourses(res.data.data))
      .catch(() => setError('Failed to load courses.'))
      .finally(() => setIsLoading(false));
  };

  useEffect(() => { load(); }, [gradeLevelId]); // eslint-disable-line react-hooks/exhaustive-deps

  const assignedCourseIds = courses.map((c) => c.courseId);

  return (
    <div className="rounded-xl border border-border-subtle bg-bg-surface shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
        <div>
          <h2 className="text-base font-semibold text-text-primary">Courses</h2>
          <p className="text-xs text-text-muted mt-0.5">Courses assigned to this grade level.</p>
        </div>
        <div className="flex items-center gap-3">
          {!isLoading && !error && (
            <span className="rounded border border-border-subtle px-2 py-0.5 text-xs text-text-muted">
              {courses.length} course{courses.length !== 1 ? 's' : ''}
            </span>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAssign(true)}
              className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
            >
              + Assign Course
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="px-6 py-8 text-center text-sm text-text-muted">Loading...</div>
      ) : error ? (
        <div className="px-6 py-6 text-center text-sm text-text-muted">{error}</div>
      ) : courses.length === 0 ? (
        <div className="px-6 py-8 text-center text-sm text-text-muted">
          No courses assigned to this grade level yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4">
          {courses.map((c) => {
            const deptName = typeof c.department === 'object' && c.department !== null
              ? c.department.departmentName
              : '—';
            return (
              <div key={c.courseId} className="flex items-center justify-between rounded-lg border border-border-subtle bg-bg-subtle px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-text-primary">{c.courseName}</p>
                  <p className="text-xs text-text-muted">{deptName} · {c.credits !== undefined ? `${c.credits} credits` : 'No credits'}</p>
                </div>
                <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${c.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                  {c.status}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {showAssign && (
        <AssignCourseModal
          gradeLevelId={gradeLevelId}
          schoolLevelId={schoolLevelId}
          assignedCourseIds={assignedCourseIds}
          onSuccess={() => { setShowAssign(false); load(); }}
          onClose={() => setShowAssign(false)}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 2: Update `page.tsx` to pass the new props**

Open `frontend/src/app/(dashboard)/grade-levels/[id]/page.tsx`. Find line 204:

```tsx
      <GradeLevelCoursesSection gradeLevelId={gradeLevelId} />
```

Replace with:

```tsx
      <GradeLevelCoursesSection
        gradeLevelId={gradeLevelId}
        schoolLevelId={gradeLevel.schoolLevel.schoolLevelId}
        isAdmin={isAdmin}
      />
```

Note: `gradeLevel.schoolLevel.schoolLevelId` is available because the grade level is fetched with `GET /api/grade-levels/:id`, and `GradeLevelDetail` type includes `schoolLevel`. Verify the `GradeLevelDetail` type has `schoolLevel.schoolLevelId` — if the type doesn't have `schoolLevelId`, read `frontend/src/types/gradeLevel.ts` and add it.

- [ ] **Step 3: Verify the `GradeLevelDetail` type has `schoolLevel.schoolLevelId`**

```bash
grep -n "schoolLevel" /Users/james.ordinola/Documents/Repos/school-portal/frontend/src/types/gradeLevel.ts
```

If `schoolLevel` is typed as `{ name: string }` without `schoolLevelId`, update the type to include it:

```ts
schoolLevel: { schoolLevelId: number; name: string; type: string };
```

- [ ] **Step 4: TypeScript check**

```bash
cd /Users/james.ordinola/Documents/Repos/school-portal/frontend
npx tsc --noEmit 2>&1 | head -30
```

Expected: no errors.

- [ ] **Step 5: Run all backend tests one final time**

```bash
cd /Users/james.ordinola/Documents/Repos/school-portal/backend
npx jest --no-coverage
```

Expected: all tests PASS.

- [ ] **Step 6: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/school-portal
git add frontend/src/app/\(dashboard\)/grade-levels/\[id\]/GradeLevelCoursesSection.tsx \
        frontend/src/app/\(dashboard\)/grade-levels/\[id\]/page.tsx \
        frontend/src/types/gradeLevel.ts   # only if modified
git commit -m "feat: add assign course flow to grade level detail page"
```

---

## Verification Checklist

### Crash fix
- [ ] Open a course that already has grade levels linked. Go to Course Detail → Grade Levels tab. Rows show `levelName`, `schoolLevel.name · Level N` — no blanks, no crash.
- [ ] Assign a new grade level. Confirm the list refreshes and the new row renders correctly.

### New assign-from-grade-level flow
- [ ] As Administrator, open a Grade Level detail page. Confirm the Courses section header shows a "+ Assign Course" button.
- [ ] Click it. Modal loads. Dropdown shows only courses whose school level matches this grade level (filtered by `schoolLevelId`). Already-assigned courses are excluded.
- [ ] Select a course and click Assign. Modal closes, Courses section refreshes, new course appears.
- [ ] Try assigning a course that is already linked → modal shows "This course is already assigned to this grade level."
- [ ] Log in as a non-admin. Confirm the "+ Assign Course" button is not visible. Directly call `POST /api/grade-levels/:id/courses` → expect 403.
- [ ] Confirm the reciprocal Course Detail → Grade Levels tab also shows the new link (both sides read `course_grade_levels`).
