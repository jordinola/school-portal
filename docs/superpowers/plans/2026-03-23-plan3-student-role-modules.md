# Plan 3: Student Role Modules

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gate the sidebar navigation and key page views behind role detection so that users with the `Student` role see a simplified, read-only experience — their own courses, classes, schedule, session attendance status, and assignment grades — while staff (Administrator / Teacher) views remain completely unchanged.

**Architecture:** Role is read client-side from the persisted Zustand auth store (`user.roles: string[]`). Each page component branches on `const isStudent = user?.roles?.includes('Student') ?? false`. Backend enforces access at the route level via dedicated `/students/me/...` endpoints that resolve the student from `req.user.userId` (the JWT payload), ensuring one student can never read another's data. No new Prisma schema changes are required — this plan queries existing `Enrollment`, `ClassAttendance`, and `ScheduleSlot` relations.

**Tech Stack:** Prisma 7 + PostgreSQL, Express 5, TypeScript strict, Jest + ts-jest, Next.js 16 App Router, Tailwind CSS v4, react-i18next

**Depends on:**
- Plan 1 (Session Homework → SessionAssignments rename): `SessionHomework.tsx` is referenced as `SessionAssignments.tsx` from Task 5 onward.
- Plan 2 (Student `/me` endpoints): `GET /students/me/courses` and `GET /students/me/schedule` must already exist. This plan extends the same service file and routes file with two additional functions.

---

## File Map

### Backend — modified files
- `backend/src/services/student.service.ts` — add `getStudentClasses`, `getStudentSessionAttendance`
- `backend/src/controllers/student.controller.ts` — add `getMyClasses`, `getMySessionAttendance` controller functions
- `backend/src/routes/student.routes.ts` — add `GET /me/classes`, `GET /me/sessions/:sessionId/attendance`
- `backend/src/__tests__/student.test.ts` — extend with new describe blocks for the two new service functions
- `backend/src/__tests__/setup.ts` — add `prisma.classAttendance` mock entry (if not already present from Plan 2)

### Frontend — modified files
- `frontend/src/components/layout/Sidebar.tsx` — import `useAuthStore`, render `studentNav` vs `staffNav`
- `frontend/src/app/(dashboard)/courses/page.tsx` — student branch fetches `/students/me/courses`
- `frontend/src/app/(dashboard)/classes/page.tsx` — student branch fetches `/students/me/classes`
- `frontend/src/app/(dashboard)/classes/[classId]/SessionDetail.tsx` — read-only for students, own attendance status label
- `frontend/src/app/(dashboard)/classes/[classId]/SessionAssignments.tsx` — hide "+ Add" and "Grade students" buttons for students (verify / add `isStudent` guard)
- `frontend/src/app/(dashboard)/schedule/page.tsx` — student branch fetches `/students/me/schedule` and renders read-only grid
- `frontend/src/app/(dashboard)/announcements/page.tsx` — already fully implemented; no change needed
- `frontend/src/app/(dashboard)/messages/page.tsx` — already fully implemented; no change needed

### Frontend — locale files (no new keys required)
All string keys used in this plan already exist in:
- `frontend/public/locales/{en,es,fr}/classes.json` (uses `attendanceStatus.*`)
- `frontend/public/locales/{en,es,fr}/announcements.json`
- `frontend/public/locales/{en,es,fr}/messages.json`
- `frontend/public/locales/{en,es,fr}/nav.json`

---

## Task 1: Backend — `getStudentClasses` and `getStudentSessionAttendance`

**Files:**
- Modify: `backend/src/services/student.service.ts`
- Modify: `backend/src/controllers/student.controller.ts`
- Modify: `backend/src/routes/student.routes.ts`
- Modify: `backend/src/__tests__/student.test.ts`
- Modify: `backend/src/__tests__/setup.ts`

### Step 1.1 — Add service functions

- [ ] Open `backend/src/services/student.service.ts`. Append the following two exported functions at the bottom of the file (after `getReportCard`):

```ts
// Returns all active-enrolled classes for the authenticated student.
// "Active" means the Enrollment.status = 'Enrolled'.
export async function getStudentClasses(userId: number) {
  // Resolve studentId from userId
  const student = await prisma.student.findUnique({
    where: { userId },
    select: { studentId: true },
  });
  if (!student) throw new Error('Student not found');

  const enrollments = await prisma.enrollment.findMany({
    where: { studentId: student.studentId, status: 'Enrolled' },
    include: {
      class: {
        include: {
          course: { select: { courseId: true, courseName: true, courseCode: true } },
          teacher: {
            include: {
              user: { select: { firstName: true, lastName: true } },
            },
          },
          section: {
            include: {
              gradeLevel: { select: { gradeLevelId: true, levelName: true } },
            },
          },
          academicYear: { select: { academicYearId: true, yearName: true } },
          scheduleSlots: {
            select: {
              scheduleSlotId: true,
              dayOfWeek: true,
              startTime: true,
              endTime: true,
              roomNumber: true,
            },
          },
        },
      },
    },
    orderBy: { enrollmentDate: 'desc' },
  });

  return enrollments.map((e) => ({
    enrollmentId: e.enrollmentId,
    classId: e.class.classId,
    className: e.class.className,
    course: e.class.course,
    teacher: e.class.teacher,
    section: e.class.section,
    academicYear: e.class.academicYear,
    scheduleSlots: e.class.scheduleSlots,
    currentEnrollment: e.class.currentEnrollment,
  }));
}

// Returns the attendance status for the authenticated student at a specific session.
// Returns { status: AttendanceStatus | null } — null means no record exists.
export async function getStudentSessionAttendance(
  userId: number,
  sessionId: number,
): Promise<{ status: 'Present' | 'Absent' | 'Late' | 'Excused' | null }> {
  // Resolve student
  const student = await prisma.student.findUnique({
    where: { userId },
    select: { studentId: true },
  });
  if (!student) throw new Error('Student not found');

  // Find the session to get its date
  const session = await prisma.classSession.findUnique({
    where: { classSessionId: sessionId },
    select: { scheduleSlotId: true, date: true, scheduleSlot: { select: { classId: true } } },
  });
  if (!session) return { status: null };

  // Find the enrollment for this class
  const enrollment = await prisma.enrollment.findFirst({
    where: {
      studentId: student.studentId,
      classId: session.scheduleSlot.classId,
      status: 'Enrolled',
    },
    select: { enrollmentId: true },
  });
  if (!enrollment) return { status: null };

  // Look up attendance record
  const record = await prisma.classAttendance.findFirst({
    where: {
      enrollmentId: enrollment.enrollmentId,
      attendanceDate: session.date,
    },
    select: { status: true },
  });

  return { status: (record?.status as 'Present' | 'Absent' | 'Late' | 'Excused') ?? null };
}
```

**Note on Prisma model name:** The `ClassAttendance` table maps to `prisma.classAttendance` in the Prisma client. Verify the exact model name in `backend/prisma/schema.prisma` — if the model is named `Attendance` (not `ClassAttendance`), use `prisma.attendance` instead and adjust the `findFirst` call accordingly.

### Step 1.2 — Add controller functions

- [ ] Open `backend/src/controllers/student.controller.ts`. Append the following two functions at the bottom (after `getReportCard`):

```ts
export async function getMyClasses(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const classes = await studentService.getStudentClasses(userId);
    res.json({ data: classes });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Student not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function getMySessionAttendance(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const sessionId = parseInt(req.params['sessionId'] as string, 10);
    if (isNaN(sessionId)) {
      res.status(400).json({ error: 'Invalid sessionId' });
      return;
    }
    const result = await studentService.getStudentSessionAttendance(userId, sessionId);
    res.json({ data: result });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Student not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}
```

### Step 1.3 — Register routes

- [ ] Open `backend/src/routes/student.routes.ts`. Add the two new `/me` routes **before** the existing `router.get('/search', ...)` line (all `/me` routes must precede `/:id` routes to avoid Express treating `me` as an id):

```ts
// Student self-service routes — must be registered before /:id routes
router.get('/me/classes', authenticate, authorize('Student'), studentController.getMyClasses);
router.get(
  '/me/sessions/:sessionId/attendance',
  authenticate,
  authorize('Student'),
  studentController.getMySessionAttendance,
);
```

The `authorize` middleware accepts a role string — confirm the signature in `backend/src/middleware/authorize.ts`. If it accepts multiple roles (rest params), the calls above are already correct. If Plan 2 added `/me/assignments`, `/me/schedule`, and `/me/courses` routes, place the two new routes adjacent to those, maintaining the `/me` prefix block together.

### Step 1.4 — Extend the Prisma mock in setup.ts

- [ ] Open `backend/src/__tests__/setup.ts`. Make two additions:

**1. Add `findFirst` to the `enrollment` mock block** (the tests call `prisma.enrollment.findFirst` — without this mock entry the tests will throw at runtime):

```ts
enrollment: {
  findFirst: jest.fn(),   // ← add this line
  findMany: jest.fn(),
  findUnique: jest.fn(),
  // ... rest of existing enrollment mock entries
},
```

**2. Add `classAttendance` mock** (or `attendance` — match the exact Prisma model name from the schema). If it does not already exist, add inside the `prisma:` object:

```ts
classAttendance: {
  findFirst: jest.fn(),
  findMany: jest.fn(),
  findUnique: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  upsert: jest.fn(),
  createMany: jest.fn(),
  count: jest.fn(),
},
```

Also ensure `prisma.classSession` has a `findUnique` mock — it already does based on the current `setup.ts`.

### Step 1.5 — Write Jest tests

- [ ] Open `backend/src/__tests__/student.test.ts`. Append the following two `describe` blocks after the existing `remove` describe block (inside the outer `describe('Student Service', ...)`):

```ts
// ─── getStudentClasses ────────────────────────────────────────────────────

describe('getStudentClasses', () => {
  it('should throw when no student record exists for the userId', async () => {
    (prisma.student.findUnique as jest.Mock).mockResolvedValue(null);
    await expect(studentService.getStudentClasses(99)).rejects.toThrow('Student not found');
  });

  it('should return mapped class list for enrolled student', async () => {
    (prisma.student.findUnique as jest.Mock).mockResolvedValue({ studentId: 5 });
    (prisma.enrollment.findMany as jest.Mock).mockResolvedValue([
      {
        enrollmentId: 10,
        enrollmentDate: new Date('2026-01-10'),
        class: {
          classId: 1,
          className: 'Math 10-A',
          currentEnrollment: 25,
          course: { courseId: 2, courseName: 'Mathematics', courseCode: 'MATH10' },
          teacher: { teacherId: 3, user: { firstName: 'Ana', lastName: 'Garcia' } },
          section: { sectionId: 4, sectionName: 'A', gradeLevel: { gradeLevelId: 5, levelName: 'Grade 10' } },
          academicYear: { academicYearId: 1, yearName: '2025-2026' },
          scheduleSlots: [],
        },
      },
    ]);

    const result = await studentService.getStudentClasses(7);

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      enrollmentId: 10,
      classId: 1,
      className: 'Math 10-A',
    });
    expect(prisma.enrollment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { studentId: 5, status: 'Enrolled' },
      })
    );
  });
});

// ─── getStudentSessionAttendance ──────────────────────────────────────────

describe('getStudentSessionAttendance', () => {
  it('should throw when no student record exists for the userId', async () => {
    (prisma.student.findUnique as jest.Mock).mockResolvedValue(null);
    await expect(studentService.getStudentSessionAttendance(99, 1)).rejects.toThrow(
      'Student not found',
    );
  });

  it('should return { status: null } when the session does not exist', async () => {
    (prisma.student.findUnique as jest.Mock).mockResolvedValue({ studentId: 5 });
    (prisma.classSession.findUnique as jest.Mock).mockResolvedValue(null);

    const result = await studentService.getStudentSessionAttendance(7, 999);
    expect(result).toEqual({ status: null });
  });

  it('should return { status: null } when student is not enrolled in the session class', async () => {
    (prisma.student.findUnique as jest.Mock).mockResolvedValue({ studentId: 5 });
    (prisma.classSession.findUnique as jest.Mock).mockResolvedValue({
      classSessionId: 1,
      scheduleSlotId: 10,
      date: new Date('2026-02-01'),
      scheduleSlot: { classId: 3 },
    });
    (prisma.enrollment.findFirst as jest.Mock).mockResolvedValue(null);

    const result = await studentService.getStudentSessionAttendance(7, 1);
    expect(result).toEqual({ status: null });
  });

  it('should return the attendance status when a record exists', async () => {
    (prisma.student.findUnique as jest.Mock).mockResolvedValue({ studentId: 5 });
    (prisma.classSession.findUnique as jest.Mock).mockResolvedValue({
      classSessionId: 1,
      scheduleSlotId: 10,
      date: new Date('2026-02-01'),
      scheduleSlot: { classId: 3 },
    });
    (prisma.enrollment.findFirst as jest.Mock).mockResolvedValue({ enrollmentId: 20 });
    // Use whichever mock key matches the Prisma model name (classAttendance or attendance)
    (prisma.classAttendance.findFirst as jest.Mock).mockResolvedValue({ status: 'Present' });

    const result = await studentService.getStudentSessionAttendance(7, 1);
    expect(result).toEqual({ status: 'Present' });
  });

  it('should return { status: null } when enrollment exists but no attendance record', async () => {
    (prisma.student.findUnique as jest.Mock).mockResolvedValue({ studentId: 5 });
    (prisma.classSession.findUnique as jest.Mock).mockResolvedValue({
      classSessionId: 2,
      scheduleSlotId: 11,
      date: new Date('2026-02-05'),
      scheduleSlot: { classId: 4 },
    });
    (prisma.enrollment.findFirst as jest.Mock).mockResolvedValue({ enrollmentId: 21 });
    (prisma.classAttendance.findFirst as jest.Mock).mockResolvedValue(null);

    const result = await studentService.getStudentSessionAttendance(7, 2);
    expect(result).toEqual({ status: null });
  });
});
```

### Step 1.6 — Run tests

- [ ] Run:
  ```
  pnpm --filter backend test
  ```

  Expected output:
  ```
  PASS src/__tests__/student.test.ts
  Student Service
    findAll
      ✓ should return paginated students with correct metadata
      ✓ should compute the correct skip value for page 2
      ✓ should use default page=1 and limit=20 when not specified
      ✓ should apply a nested search filter under `user` when search is provided
      ✓ should apply a status filter when provided
      ✓ should pass both count and findMany the same where clause
    findById
      ✓ should throw when the student does not exist
      ✓ should return the student record when found
    resetPassword
      ✓ should hash a new temp password and update the user record
      ✓ should throw if student not found
    getEnrollmentStatus
      ✓ should return null when student has no history for the given year
      ✓ should return formatted enrollment when found
    remove
      ✓ should throw when student does not exist
      ✓ should set status to Dropped when student exists
    getStudentClasses
      ✓ should throw when no student record exists for the userId
      ✓ should return mapped class list for enrolled student
    getStudentSessionAttendance
      ✓ should throw when no student record exists for the userId
      ✓ should return { status: null } when the session does not exist
      ✓ should return { status: null } when student is not enrolled in the session class
      ✓ should return the attendance status when a record exists
      ✓ should return { status: null } when enrollment exists but no attendance record

  Test Suites: 1 passed, 1 total (plus other suites)
  ```

  All pre-existing tests must still pass. If `prisma.classAttendance` is not the right key, adjust to `prisma.attendance` and re-run.

### Step 1.7 — Commit

- [ ] Commit:
  ```
  git add backend/src/services/student.service.ts \
          backend/src/controllers/student.controller.ts \
          backend/src/routes/student.routes.ts \
          backend/src/__tests__/student.test.ts \
          backend/src/__tests__/setup.ts
  git commit -m "feat(backend): add getStudentClasses and getStudentSessionAttendance to student service and routes"
  ```

---

## Task 2: Role-aware Sidebar

**Files:**
- Modify: `frontend/src/components/layout/Sidebar.tsx`

### Step 2.1 — Rewrite Sidebar to branch on role

- [ ] Replace the entire content of `frontend/src/components/layout/Sidebar.tsx` with:

```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store/authStore';

export default function Sidebar() {
  const pathname = usePathname();
  const { t } = useTranslation('nav');
  const { user } = useAuthStore();

  const isStudent = user?.roles?.includes('Student') ?? false;

  const staffNav = [
    { href: "/", label: t('dashboard'), icon: "⊞" },
    { href: "/students", label: t('students'), icon: "🎓" },
    { href: "/teachers", label: t('teachers'), icon: "👨‍🏫" },
    { href: "/courses", label: t('courses'), icon: "📚" },
    { href: "/classes", label: t('classes'), icon: "📋" },
    { href: "/departments", label: t('departments'), icon: "🏛️" },
    { href: "/grade-levels", label: t('gradeLevels'), icon: "🏷️" },
    { href: "/academic-years", label: t('academicYears'), icon: "📆" },
    { href: "/schedule", label: t('schedule'), icon: "🗓️" },
    { href: "/attendance", label: t('attendance'), icon: "✅" },
    { href: "/grades", label: t('grades'), icon: "📊" },
    { href: "/announcements", label: t('announcements'), icon: "📢" },
    { href: "/calendar", label: t('calendar'), icon: "📅" },
    { href: "/messages", label: t('messages'), icon: "✉" },
    { href: "/settings", label: t('settings'), icon: "⚙️" },
  ];

  const studentNav = [
    { href: "/", label: t('dashboard'), icon: "⊞" },
    { href: "/courses", label: t('courses'), icon: "📚" },
    { href: "/classes", label: t('classes'), icon: "🏫" },
    { href: "/schedule", label: t('schedule'), icon: "📅" },
    { href: "/announcements", label: t('announcements'), icon: "📢" },
    { href: "/messages", label: t('messages'), icon: "💬" },
  ];

  const navItems = isStudent ? studentNav : staffNav;

  return (
    <aside className="w-64 bg-bg-sidebar text-white fixed top-0 left-0 h-full z-20 flex flex-col">
      <div className="h-16 flex items-center px-6 border-b border-gray-700">
        <span className="text-xl font-bold tracking-wide">🏫 {t('appName')}</span>
      </div>

      <nav className="flex-1 overflow-y-auto py-4">
        <ul className="space-y-1 px-3">
          {navItems.map(({ href, label, icon }) => {
            const isActive =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-primary text-white"
                      : "text-white/70 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span>{icon}</span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
```

**What changed:** Added `import { useAuthStore }`, defined `staffNav` (identical to the old `navItems`), defined `studentNav` with the six student-facing routes, and branched on `isStudent`.

### Step 2.2 — Verify TypeScript

- [ ] Run:
  ```
  pnpm --filter frontend typecheck
  ```
  Expected: no new errors.

### Step 2.3 — Commit

- [ ] Commit:
  ```
  git add frontend/src/components/layout/Sidebar.tsx
  git commit -m "feat(frontend): role-aware sidebar — student nav vs staff nav based on authStore roles"
  ```

---

## Task 3: Courses page — student branch

**Files:**
- Modify: `frontend/src/app/(dashboard)/courses/page.tsx`

### Step 3.1 — Add student branch to `CoursesPageContent`

The existing `courses/page.tsx` already imports `useAuthStore` and reads `isAdmin`. It only needs a student branch that fetches from `/students/me/courses` and renders a read-only card grid. The non-student path is completely untouched.

- [ ] Open `frontend/src/app/(dashboard)/courses/page.tsx`.

After the existing `const isAdmin = user?.roles?.includes('Administrator') ?? false;` line, add:

```ts
const isStudent = user?.roles?.includes('Student') ?? false;
```

Inside `CoursesPageContent`, add a new state variable for the student-specific list:

```ts
const [studentCourses, setStudentCourses] = useState<StudentCourse[]>([]);
const [studentCoursesLoading, setStudentCoursesLoading] = useState(false);
const [studentCoursesError, setStudentCoursesError] = useState<string | null>(null);
```

Add the `StudentCourse` interface at the top of the file (before `CoursesPageContent`):

```ts
interface StudentCourse {
  enrollmentId: number;
  classId: number;
  className: string;
  course: { courseId: number; courseName: string; courseCode: string };
  teacher: { teacherId: number; user: { firstName: string; lastName: string } };
  section: { sectionId: number; sectionName: string; gradeLevel: { levelName: string } };
  academicYear: { academicYearId: number; yearName: string };
}
```

Add a `useEffect` that fetches student courses when `isStudent` is true:

```ts
useEffect(() => {
  if (!isStudent) return;
  setStudentCoursesLoading(true);
  setStudentCoursesError(null);
  apiClient
    .get<{ data: StudentCourse[] }>('/api/students/me/courses')
    .then((res) => setStudentCourses(res.data.data))
    .catch(() => setStudentCoursesError(t('loadError')))
    .finally(() => setStudentCoursesLoading(false));
}, [isStudent, t]);
```

Replace the outer `return (...)` to gate on `isStudent`:

```tsx
if (isStudent) {
  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>
      {studentCoursesError && <p className="text-sm text-red-500">{studentCoursesError}</p>}
      {studentCoursesLoading ? (
        <div className="flex justify-center py-20"><p className="text-text-muted">Loading...</p></div>
      ) : studentCourses.length === 0 ? (
        <div className="bg-bg-surface rounded-xl border border-border-subtle p-12 text-center">
          <p className="text-text-muted">{t('noCourses')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {studentCourses.map((sc) => (
            <div
              key={sc.enrollmentId}
              className="rounded-xl border border-border-subtle bg-bg-surface shadow-sm p-5 space-y-2 hover:shadow-md transition-shadow"
            >
              <div className="text-xs font-mono text-text-muted">{sc.course.courseCode}</div>
              <div className="text-base font-semibold text-text-primary">{sc.course.courseName}</div>
              <div className="text-sm text-text-secondary">
                {sc.teacher.user.firstName} {sc.teacher.user.lastName}
              </div>
              <div className="text-xs text-text-muted">
                {sc.section.gradeLevel.levelName} — {sc.section.sectionName}
              </div>
              <div className="text-xs text-text-muted">{sc.academicYear.yearName}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Non-student (staff) path: existing JSX unchanged below
return ( /* ... existing JSX ... */ );
```

**Note:** The actual edit inserts the `if (isStudent) { return (...) }` block at the top of the `return` statement in `CoursesPageContent`, before the existing `return (` for staff. The existing staff JSX does not need to change at all.

### Step 3.2 — Typecheck

- [ ] Run:
  ```
  pnpm --filter frontend typecheck
  ```

### Step 3.3 — Commit

- [ ] Commit:
  ```
  git add frontend/src/app/(dashboard)/courses/page.tsx
  git commit -m "feat(frontend): courses page — student branch renders read-only enrolled courses from /students/me/courses"
  ```

---

## Task 4: Classes page — student branch

**Files:**
- Modify: `frontend/src/app/(dashboard)/classes/page.tsx`

### Step 4.1 — Add student branch

- [ ] Open `frontend/src/app/(dashboard)/classes/page.tsx`.

The file already imports `useAuthStore` and reads `isAdmin`. Add:

```ts
const isStudent = user?.roles?.includes('Student') ?? false;
```

Add a `StudentClass` interface at the top of the file:

```ts
interface StudentClass {
  enrollmentId: number;
  classId: number;
  className: string;
  course: { courseId: number; courseName: string; courseCode: string };
  teacher: { teacherId: number; user: { firstName: string; lastName: string } };
  section: { sectionId: number; sectionName: string; gradeLevel: { levelName: string } };
  academicYear: { academicYearId: number; yearName: string };
  scheduleSlots: Array<{
    scheduleSlotId: number;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    roomNumber: string | null;
  }>;
  currentEnrollment: number;
}
```

Add state for the student class list:

```ts
const [studentClasses, setStudentClasses] = useState<StudentClass[]>([]);
const [studentClassesLoading, setStudentClassesLoading] = useState(false);
const [studentClassesError, setStudentClassesError] = useState<string | null>(null);
```

Add a `useEffect` for the student fetch:

```ts
useEffect(() => {
  if (!isStudent) return;
  setStudentClassesLoading(true);
  setStudentClassesError(null);
  apiClient
    .get<{ data: StudentClass[] }>('/api/students/me/classes')
    .then((res) => setStudentClasses(res.data.data))
    .catch(() => setStudentClassesError(t('loadError')))
    .finally(() => setStudentClassesLoading(false));
}, [isStudent, t]);
```

Add an early return for the student branch, just before the existing staff `return (...)`:

```tsx
if (isStudent) {
  return (
    <div className="p-6 space-y-4">
      <h1 className="text-xl font-bold text-gray-900">{t('title')}</h1>
      {studentClassesError && (
        <p className="text-sm text-red-500">{studentClassesError}</p>
      )}
      {studentClassesLoading ? (
        <div className="py-8 text-center text-gray-400 text-sm">Loading…</div>
      ) : studentClasses.length === 0 ? (
        <div className="py-8 text-center text-gray-400 text-sm">{t('noClasses')}</div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3">{t('course')}</th>
                <th className="px-4 py-3">{t('teacher')}</th>
                <th className="px-4 py-3">{t('gradeLevel')}</th>
                <th className="px-4 py-3">{t('section')}</th>
                <th className="px-4 py-3">{t('className')}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {studentClasses.map((sc) => (
                <tr key={sc.classId} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{sc.course.courseName}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {sc.teacher.user.firstName} {sc.teacher.user.lastName}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{sc.section.gradeLevel.levelName}</td>
                  <td className="px-4 py-3 text-gray-600">{sc.section.sectionName}</td>
                  <td className="px-4 py-3 text-gray-600">{sc.className}</td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/classes/${sc.classId}`}
                      className="text-blue-600 hover:underline text-xs font-medium"
                    >
                      {t('viewSessions')}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
```

### Step 4.2 — Typecheck

- [ ] Run:
  ```
  pnpm --filter frontend typecheck
  ```

### Step 4.3 — Commit

- [ ] Commit:
  ```
  git add frontend/src/app/(dashboard)/classes/page.tsx
  git commit -m "feat(frontend): classes page — student branch shows read-only enrolled class list from /students/me/classes"
  ```

---

## Task 5: SessionDetail — student read-only view

**Files:**
- Modify: `frontend/src/app/(dashboard)/classes/[classId]/SessionDetail.tsx`
- Modify: `frontend/src/app/(dashboard)/classes/[classId]/SessionAssignments.tsx` (renamed from SessionHomework.tsx in Plan 1)

### Step 5.1 — Update SessionDetail.tsx

**Important:** After Plan 1, `SessionHomework.tsx` has been renamed to `SessionAssignments.tsx` and the import in `SessionDetail.tsx` has been updated accordingly. The steps below reference `SessionAssignments`.

- [ ] Open `frontend/src/app/(dashboard)/classes/[classId]/SessionDetail.tsx`.

Add the following imports at the top (after existing imports):

```ts
import { useAuthStore } from '@/store/authStore';
```

Add a new interface for the student attendance response and a state variable. Inside the component function body, after the existing `useState` calls:

```ts
const { user } = useAuthStore();
const isStudent = user?.roles?.includes('Student') ?? false;

const [studentAttendance, setStudentAttendance] = useState<
  'Present' | 'Absent' | 'Late' | 'Excused' | null | 'loading'
>('loading');
```

Add a `useEffect` that fetches the student's own attendance when `isStudent` is true:

```ts
useEffect(() => {
  if (!isStudent) return;
  setStudentAttendance('loading');
  apiClient
    .get<{ data: { status: 'Present' | 'Absent' | 'Late' | 'Excused' | null } }>(
      `/api/students/me/sessions/${session.classSessionId}/attendance`,
    )
    .then((res) => setStudentAttendance(res.data.data.status))
    .catch(() => setStudentAttendance(null));
}, [isStudent, session.classSessionId]);
```

Replace the **Topic & Notes** block (the `<div className="space-y-3">` block that contains the `<input>` and `<textarea>`) with a conditional:

```tsx
{/* Topic & Notes */}
<div className="space-y-3">
  <div>
    <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">
      {t('sessionTopic')}
    </label>
    {isStudent ? (
      <p className="text-sm text-gray-800 py-2">{topic || <span className="text-gray-400">{t('topicPlaceholder')}</span>}</p>
    ) : (
      <input
        type="text"
        value={topic}
        placeholder={t('topicPlaceholder')}
        maxLength={300}
        onChange={(e) => setTopic(e.target.value)}
        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    )}
  </div>

  <div>
    <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">
      {t('sessionNotes')}
    </label>
    {isStudent ? (
      <p className="text-sm text-gray-800 whitespace-pre-wrap py-2">
        {notes || <span className="text-gray-400">{t('notesPlaceholder')}</span>}
      </p>
    ) : (
      <textarea
        value={notes}
        placeholder={t('notesPlaceholder')}
        rows={3}
        onChange={(e) => setNotes(e.target.value)}
        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    )}
  </div>

  {!isStudent && (
    <div className="flex items-center gap-3">
      <button
        onClick={handleSave}
        disabled={saving}
        className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {saving ? t('savingSession') : t('saveSession')}
      </button>
      {saveError && <p className="text-sm text-red-600">{saveError}</p>}
    </div>
  )}
</div>
```

Replace the `<AttendanceRosterComponent .../>` call with a conditional block:

```tsx
{isStudent ? (
  <>
    <hr className="border-gray-200" />
    <div className="space-y-1">
      <h3 className="text-sm font-semibold text-gray-700">{t('attendance')}</h3>
      {studentAttendance === 'loading' ? (
        <p className="text-sm text-gray-400">…</p>
      ) : studentAttendance === 'Present' ? (
        <p className="text-sm text-green-700 font-medium">✓ {t('attendanceStatus.Present')}</p>
      ) : studentAttendance === 'Absent' ? (
        <p className="text-sm text-red-600 font-medium">✗ {t('attendanceStatus.Absent')}</p>
      ) : studentAttendance === 'Late' ? (
        <p className="text-sm text-yellow-600 font-medium">⏱ {t('attendanceStatus.Late')}</p>
      ) : studentAttendance === 'Excused' ? (
        <p className="text-sm text-blue-600 font-medium">◎ {t('attendanceStatus.Excused')}</p>
      ) : (
        <p className="text-sm text-gray-400">No attendance recorded</p>
      )}
    </div>
  </>
) : (
  <>
    <hr className="border-gray-200" />
    <AttendanceRosterComponent classId={classId} sessionId={session.classSessionId} />
  </>
)}
```

### Step 5.2 — Verify/update SessionAssignments.tsx

After Plan 1, `SessionAssignments.tsx` should already gate the "+ Add Assignment" link and any "Grade students" button behind a teacher/admin check. Verify this is the case.

- [ ] Open `frontend/src/app/(dashboard)/classes/[classId]/SessionAssignments.tsx`.

If the file does **not** yet check the user role before rendering "+ Add Assignment", add the guard:

```tsx
import { useAuthStore } from '@/store/authStore';
// Inside the component:
const { user } = useAuthStore();
const isStudent = user?.roles?.includes('Student') ?? false;
```

Then wrap **both** the "+ Add Assignment" link **and** the "Grade students" button:

```tsx
{!isStudent && (
  <Link
    href={`/assignments/new?classId=${classId}&classSessionId=${sessionId}&assignmentType=Homework`}
    className="text-xs font-medium text-blue-600 hover:underline"
  >
    {t('addHomework')}
  </Link>
)}
```

```tsx
{!isStudent && (
  <Link
    href={`/classes/${classId}/sessions/${sessionId}/assignments/${assignment.assignmentId}/grade`}
    className="text-xs font-medium text-blue-600 hover:underline"
  >
    {t('gradeStudents')}
  </Link>
)}
```

If the file already has both role guards from Plan 1, confirm `isStudent` evaluates correctly and leave them as-is.

### Step 5.3 — Typecheck

- [ ] Run:
  ```
  pnpm --filter frontend typecheck
  ```

### Step 5.4 — Commit

- [ ] Commit:
  ```
  git add frontend/src/app/(dashboard)/classes/[classId]/SessionDetail.tsx \
          frontend/src/app/(dashboard)/classes/[classId]/SessionAssignments.tsx
  git commit -m "feat(frontend): SessionDetail student view — read-only topic/notes, own attendance status, hide roster and save"
  ```

---

## Task 6: Schedule page — student branch

**Files:**
- Modify: `frontend/src/app/(dashboard)/schedule/page.tsx`

### Step 6.1 — Add student branch

The existing `schedule/page.tsx` already imports `useAuthStore` and reads `isAdmin`. It needs a student branch that:
1. Fetches `GET /api/students/me/schedule` on mount (same endpoint as Plan 2)
2. Renders `<ScheduleGrid ... readOnly />` without selection controls, slot creation modal, or compare panel

- [ ] Open `frontend/src/app/(dashboard)/schedule/page.tsx`.

After the existing `const isAdmin = user?.roles?.includes('Administrator');` line, add:

```ts
const isStudent = user?.roles?.includes('Student') ?? false;
```

Add state for the student schedule:

```ts
const [studentSlots, setStudentSlots] = useState<ScheduleSlot[]>([]);
const [studentScheduleError, setStudentScheduleError] = useState<string | null>(null);
const [studentRecessStart, setStudentRecessStart] = useState<string | null>(null);
const [studentRecessEnd, setStudentRecessEnd] = useState<string | null>(null);
const [studentRecessStart2, setStudentRecessStart2] = useState<string | null>(null);
const [studentRecessEnd2, setStudentRecessEnd2] = useState<string | null>(null);
```

Add the `useEffect` for the student fetch (the Plan 2 `/students/me/schedule` endpoint should return `{ slots, recessStart, recessEnd, recessStart2, recessEnd2 }` or a compatible shape — match whatever Plan 2 defined):

```ts
useEffect(() => {
  if (!isStudent) return;
  apiClient
    .get<{
      data: {
        slots: ScheduleSlot[];
        recessStart: string | null;
        recessEnd: string | null;
        recessStart2: string | null;
        recessEnd2: string | null;
      };
    }>('/api/students/me/schedule')
    .then((res) => {
      const d = res.data.data;
      setStudentSlots(d.slots);
      setStudentRecessStart(d.recessStart);
      setStudentRecessEnd(d.recessEnd);
      setStudentRecessStart2(d.recessStart2);
      setStudentRecessEnd2(d.recessEnd2);
    })
    .catch(() => setStudentScheduleError(t('selectSection')));
}, [isStudent, t]);
```

Add an early return for the student branch, placed just before the existing `return (` for the staff page:

```tsx
if (isStudent) {
  return (
    <div className="flex flex-col h-full p-6 gap-4">
      <h1 className="text-xl font-bold text-text-primary">{t('title')}</h1>
      {studentScheduleError && (
        <p className="text-sm text-red-500">{studentScheduleError}</p>
      )}
      {studentSlots.length === 0 && !studentScheduleError ? (
        <div className="flex-1 flex items-center justify-center text-text-muted text-sm">
          {t('selectSection')}
        </div>
      ) : (
        <div className="flex-1 overflow-auto">
          <ScheduleGrid
            slots={studentSlots}
            recessStart={studentRecessStart}
            recessEnd={studentRecessEnd}
            recessStart2={studentRecessStart2}
            recessEnd2={studentRecessEnd2}
            readOnly
          />
        </div>
      )}
    </div>
  );
}
```

**Note on schedule response shape:** Verify the exact shape returned by `GET /api/students/me/schedule` (defined in Plan 2). If it wraps slots differently (e.g., `{ data: ScheduleSlot[] }` without recess fields), adjust the `useEffect` accordingly. The recess times come from the student's section's grade level's school level. If Plan 2 does not return recess times, passing `null` for all four recess props is **explicitly acceptable** — `ScheduleGrid` handles `null` gracefully and simply renders no recess bands. The schedule grid will still work correctly; students just won't see a recess highlight.

### Step 6.2 — Typecheck

- [ ] Run:
  ```
  pnpm --filter frontend typecheck
  ```

### Step 6.3 — Commit

- [ ] Commit:
  ```
  git add frontend/src/app/(dashboard)/schedule/page.tsx
  git commit -m "feat(frontend): schedule page — student branch renders read-only ScheduleGrid from /students/me/schedule"
  ```

---

## Task 7: Announcements page — confirm student access

**Files:**
- No change required (file already exists and is fully implemented)

### Step 7.1 — Verify existing behavior

- [ ] Open `frontend/src/app/(dashboard)/announcements/page.tsx`.

Confirm:
1. The page fetches `GET /api/announcements/my` (role-filtered endpoint that returns announcements targeted at the authenticated user's role — already implemented).
2. The "New Announcement" button is gated on `canCreate` (Administrator or Teacher roles only) — `user?.roles?.some((r) => ['Administrator', 'Teacher'].includes(r)) ?? false`.
3. Students will see the page with their relevant announcements and no create button.

**No code changes are needed.** The announcements page is already role-aware and student-accessible.

### Step 7.2 — (No commit required for this task)

No files modified. Skip commit.

---

## Task 8: Messages page — confirm student access

**Files:**
- No change required (file already exists and is fully implemented)

### Step 8.1 — Verify existing behavior

- [ ] Open `frontend/src/app/(dashboard)/messages/page.tsx`.

Confirm:
1. The page fetches `GET /api/messages/inbox` and renders the full conversation UI.
2. There are no role guards — all authenticated users can access messages.
3. Students can use the full messages interface as-is.

**No code changes are needed.** The messages page is already accessible to students.

### Step 8.2 — (No commit required for this task)

No files modified. Skip commit.

---

## Final verification checklist

- [ ] Run the full backend test suite and confirm all tests pass:
  ```
  pnpm --filter backend test
  ```

- [ ] Run the frontend typecheck and confirm zero type errors:
  ```
  pnpm --filter frontend typecheck
  ```

- [ ] Manual smoke test with a Student-role account:
  - Sidebar shows: Dashboard, Courses, Classes, Schedule, Announcements, Messages — and nothing else.
  - `/courses` renders the student course card grid (no table, no Edit/Delete buttons).
  - `/classes` renders the read-only class table with View Sessions links (no Create Class button, no Edit/Delete).
  - `/classes/:classId` renders a class with sessions. Opening a session shows topic/notes as plain text, no Save button, no attendance roster — only the student's own attendance label.
  - `/schedule` renders the read-only schedule grid with no section selector, no slot creation, no compare button.
  - `/announcements` shows announcements with no "+ New Announcement" button.
  - `/messages` shows the full messaging UI.

- [ ] Manual smoke test with a non-Student (Administrator or Teacher) account:
  - Sidebar shows all 15 staff nav items.
  - All pages behave exactly as before this plan — no regressions.
