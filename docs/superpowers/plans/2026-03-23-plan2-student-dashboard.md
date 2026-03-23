# Plan 2: Student Dashboard

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enhance the student home page with a rich two-column dashboard: a full-width WelcomeBanner at the top, a left column showing the student's weekly schedule (read-only `ScheduleGrid`) and course cards, and a right column showing pending assignments, past assignments table, and an announcements placeholder. Requires fixing an existing analytics type mismatch before new features are added.

**Architecture:** Three new backend service methods (`getStudentAssignments`, `getStudentSchedule`, `getStudentCourses`) added to `student.service.ts`; three matching `GET /students/me/*` routes registered in the existing student router. Six new frontend components are created under `frontend/src/components/dashboard/student/`. The refactored `StudentDashboard.tsx` fires three parallel axios requests on mount and composes the new sub-components. Translation keys are added to all three locale files.

**Tech Stack:** Prisma 7, Express 5, TypeScript strict, Next.js 16 App Router, Tailwind CSS v4, react-i18next, Jest with ts-jest (backend tests only — no frontend test framework).

---

## File Map

**Create:**
- `frontend/src/components/dashboard/student/WelcomeBanner.tsx`
- `frontend/src/components/dashboard/student/StudentCourseCards.tsx`
- `frontend/src/components/dashboard/student/StudentCurrentAssignments.tsx`
- `frontend/src/components/dashboard/student/StudentPastAssignments.tsx`
- `frontend/src/components/dashboard/student/AnnouncementsPlaceholder.tsx`

**Modify:**
- `frontend/src/types/analytics.ts` — fix `StudentAttendanceSummary` field names; update `StudentRecentGrade`
- `frontend/src/components/dashboard/StudentDashboard.tsx` — refactor to new two-column layout; consume new sub-components and new endpoints
- `backend/src/services/student.service.ts` — add `getStudentAssignments`, `getStudentSchedule`, `getStudentCourses`
- `backend/src/controllers/student.controller.ts` — add `getMeAssignments`, `getMeSchedule`, `getMeCourses` handler functions
- `backend/src/routes/student.routes.ts` — add `GET /me/assignments`, `GET /me/schedule`, `GET /me/courses` (before `/:id` catch-all)
- `backend/src/__tests__/student.test.ts` — add test suites for the three new service methods
- `frontend/public/locales/es/dashboard.json` — add new i18n keys
- `frontend/public/locales/en/dashboard.json` — add new i18n keys
- `frontend/public/locales/fr/dashboard.json` — add new i18n keys

---

## Task 1: Fix analytics type mismatches (prerequisite)

**Files:**
- Modify: `frontend/src/types/analytics.ts`
- Modify: `frontend/src/components/dashboard/StudentDashboard.tsx`

**Context:** `StudentAttendanceSummary` in `analytics.ts` declares `presentCount`, `absentCount`, `lateCount`, but `analytics.service.ts → getStudentDashboard` returns `{ present, absent, late, attendanceRate }` (no `Count` suffix). The existing `StudentDashboard.tsx` reads `attendanceSummary.presentCount` etc. and is therefore broken. `StudentRecentGrade` also needs updating: replace `grade: number` and `letterGrade: string` with `score: string | null` to match the post-Plan-1 `Grade.score` column.

- [ ] **Step 1.1: Fix `StudentAttendanceSummary` in `frontend/src/types/analytics.ts`**

In `/Users/james.ordinola/Documents/Repos/shool-portal/frontend/src/types/analytics.ts`, replace the `StudentAttendanceSummary` interface (lines 74–79):

```ts
// BEFORE
export interface StudentAttendanceSummary {
  presentCount: number;
  absentCount: number;
  lateCount: number;
  attendanceRate: number;
}
```

with:

```ts
// AFTER
export interface StudentAttendanceSummary {
  present: number;
  absent: number;
  late: number;
  attendanceRate: number;
  total: number;
}
```

Note: `total` is added because the WelcomeBanner needs `attended / total` stats. The analytics service `getStudentDashboard` already queries `totalAttendance` — it will be included in the return value in Task 9.

- [ ] **Step 1.2: Fix `StudentRecentGrade` in `frontend/src/types/analytics.ts`**

Replace the `StudentRecentGrade` interface (lines 81–87):

```ts
// BEFORE
export interface StudentRecentGrade {
  assignmentName: string;
  courseName: string;
  grade: number;
  letterGrade: string;
  gradedAt: string;
}
```

with:

```ts
// AFTER
export interface StudentRecentGrade {
  assignmentName: string;
  courseName: string;
  score: string | null;
  gradedAt: string;
}
```

- [ ] **Step 1.3: Fix field references in `frontend/src/components/dashboard/StudentDashboard.tsx`**

The component currently reads `attendanceSummary.presentCount`, `attendanceSummary.absentCount`, `attendanceSummary.lateCount` on lines 98, 103, 108. Update all three:

```tsx
// BEFORE (line 98)
value={attendanceSummary.presentCount}
// AFTER
value={attendanceSummary.present}

// BEFORE (line 103)
value={attendanceSummary.absentCount}
// AFTER
value={attendanceSummary.absent}

// BEFORE (line 108)
value={attendanceSummary.lateCount}
// AFTER
value={attendanceSummary.late}
```

Also update the recent grades table rows (around lines 186–200) — replace the two cells that read `g.grade` and `g.letterGrade`:

```tsx
// BEFORE: two separate cells for score and letter grade
<td className="py-3 pr-4 text-right font-semibold text-text-secondary">
  {g.grade}
</td>
<td className="py-3 pr-4 text-right">
  <Badge
    variant={gradeVariant(g.letterGrade)}
    label={g.letterGrade}
  />
</td>
```

with a single cell using the new `score` field:

```tsx
<td className="py-3 pr-4 text-right" colSpan={2}>
  <Badge
    variant={gradeVariant(g.score)}
    label={g.score ?? 'N/A'}
  />
</td>
```

Also update `gradeVariant` helper at the top of the file to handle the new score format (AD/A/B/C letter or numeric string):

```tsx
// REPLACE the existing gradeVariant helper with:
function gradeVariant(
  score: string | null
): 'green' | 'blue' | 'yellow' | 'red' | 'gray' {
  if (!score) return 'gray';
  const s = score.toUpperCase();
  if (s === 'AD') return 'green';
  if (s === 'A') return 'blue';
  if (s === 'B') return 'yellow';
  if (s === 'C') return 'orange' as 'yellow'; // map to nearest variant
  const num = parseFloat(s);
  if (!isNaN(num)) {
    if (num >= 17) return 'green';
    if (num >= 13) return 'blue';
    if (num >= 11) return 'yellow';
    return 'red';
  }
  return 'gray';
}
```

- [ ] **Step 1.4: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add frontend/src/types/analytics.ts frontend/src/components/dashboard/StudentDashboard.tsx
git commit -m "fix(frontend): align StudentAttendanceSummary and StudentRecentGrade types to backend response shape"
```

Expected: TypeScript strict mode passes with `pnpm --filter frontend build` (no errors on these files). The dashboard no longer references undefined `presentCount` etc.

---

## Task 2: New student backend endpoints — service methods

**Files:**
- Modify: `backend/src/services/student.service.ts`
- Modify: `backend/src/__tests__/student.test.ts`

**Context:** `req.user` carries `{ userId: number; roles: string[] }` (see `JwtPayload` in `backend/src/utils/jwt.ts`). All `/me` endpoints receive `userId` from `req.user!.userId` in the controller. The service methods accept `userId` and resolve to `Student` via `prisma.student.findFirst({ where: { userId } })`. Prisma model names used: `Enrollment`, `Assignment`, `Grade`, `ScheduleSlot`, `SchoolLevel`.

- [ ] **Step 2.1: Add `StudentAssignmentItem` and `StudentCourseItem` interfaces to `student.service.ts`**

At the top of `backend/src/services/student.service.ts`, after the existing `UpdateStudentInput` interface, add:

```ts
export interface StudentAssignmentItem {
  assignmentId: number;
  title: string;
  assignmentType: string | null;
  dueDate: string | null;
  courseName: string;
  score: string | null;
}

export interface StudentCourseItem {
  courseId: number;
  courseName: string;
  teacherName: string;
  currentGrade: string | null;
}

export interface StudentScheduleResult {
  slots: Array<{
    scheduleSlotId: number;
    classId: number;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    roomNumber: string | null;
    class: {
      classId: number;
      course: { courseId: number; courseName: string };
      teacher: { teacherId: number; user: { firstName: string; lastName: string } };
    };
  }>;
  recessStart: string | null;
  recessEnd: string | null;
  recessStart2: string | null;
  recessEnd2: string | null;
}
```

- [ ] **Step 2.2: Add `getStudentAssignments` to `student.service.ts`**

Append the following function at the bottom of `backend/src/services/student.service.ts`:

```ts
/**
 * Returns assignments for all classes the student is currently enrolled in.
 * status='pending': no score recorded AND (dueDate >= today OR dueDate is null)
 * status='past':    has a score OR dueDate < today
 */
export async function getStudentAssignments(
  userId: number,
  status: 'pending' | 'past'
): Promise<StudentAssignmentItem[]> {
  const student = await prisma.student.findFirst({ where: { userId } });
  if (!student) throw new Error('Student not found');

  const enrollments = await prisma.enrollment.findMany({
    where: { studentId: student.studentId, status: 'Enrolled' },
    select: { enrollmentId: true, class: { select: { classId: true, course: { select: { courseName: true } } } } },
  });

  const enrollmentIds = enrollments.map((e) => e.enrollmentId);
  const classIds = enrollments.map((e) => e.class.classId);

  // Build a map: enrollmentId -> courseName
  const enrollmentCourseMap = new Map<number, string>(
    enrollments.map((e) => [e.enrollmentId, e.class.course.courseName])
  );

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Fetch all assignments for those classes
  const assignments = await prisma.assignment.findMany({
    where: { classId: { in: classIds } },
    select: {
      assignmentId: true,
      title: true,
      assignmentType: true,
      dueDate: true,
      classId: true,
    },
  });

  // Fetch grades for this student across all enrollments
  const grades = await prisma.grade.findMany({
    where: {
      enrollmentId: { in: enrollmentIds },
      score: { not: null },
    },
    select: { assignmentId: true, score: true },
  });

  const gradeMap = new Map<number, string | null>(
    grades.map((g) => [g.assignmentId, g.score])
  );

  // Map classId -> enrollmentId for course name lookup
  const classEnrollmentMap = new Map<number, number>(
    enrollments.map((e) => [e.class.classId, e.enrollmentId])
  );

  const result: StudentAssignmentItem[] = [];

  for (const a of assignments) {
    const hasScore = gradeMap.has(a.assignmentId);
    const score = gradeMap.get(a.assignmentId) ?? null;
    const dueDate = a.dueDate ? new Date(a.dueDate) : null;
    const isPastDue = dueDate !== null && dueDate < today;

    const isPending = !hasScore && (!isPastDue); // no score AND (not past due or no due date)
    const isPast = hasScore || isPastDue;

    const matches = status === 'pending' ? isPending : isPast;
    if (!matches) continue;

    const enrollmentId = classEnrollmentMap.get(a.classId);
    const courseName = enrollmentId ? (enrollmentCourseMap.get(enrollmentId) ?? '') : '';

    result.push({
      assignmentId: a.assignmentId,
      title: a.title,
      assignmentType: a.assignmentType ?? null,
      dueDate: a.dueDate ? a.dueDate.toISOString() : null,
      courseName,
      score,
    });
  }

  return result;
}
```

- [ ] **Step 2.3: Add `getStudentSchedule` to `student.service.ts`**

Append after `getStudentAssignments`:

```ts
/**
 * Returns schedule slots for all classes the student is currently enrolled in,
 * plus the recess band times from the student's school level.
 */
export async function getStudentSchedule(userId: number): Promise<StudentScheduleResult> {
  const student = await prisma.student.findFirst({ where: { userId } });
  if (!student) throw new Error('Student not found');

  const enrollments = await prisma.enrollment.findMany({
    where: { studentId: student.studentId, status: 'Enrolled' },
    select: { class: { select: { classId: true } } },
  });

  const classIds = enrollments.map((e) => e.class.classId);

  const slots = await prisma.scheduleSlot.findMany({
    where: { classId: { in: classIds } },
    select: {
      scheduleSlotId: true,
      classId: true,
      dayOfWeek: true,
      startTime: true,
      endTime: true,
      roomNumber: true,
      class: {
        select: {
          classId: true,
          course: { select: { courseId: true, courseName: true } },
          teacher: {
            select: {
              teacherId: true,
              user: { select: { firstName: true, lastName: true } },
            },
          },
        },
      },
    },
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  });

  // Resolve school level from the student's current grade level history
  const history = await prisma.studentGradeLevelHistory.findFirst({
    where: { studentId: student.studentId },
    orderBy: { historyId: 'desc' },
    include: {
      section: {
        include: {
          gradeLevel: {
            include: { schoolLevel: true },
          },
        },
      },
    },
  });

  const schoolLevel = history?.section?.gradeLevel?.schoolLevel ?? null;

  return {
    slots,
    recessStart: schoolLevel?.recessStart ?? null,
    recessEnd: schoolLevel?.recessEnd ?? null,
    recessStart2: schoolLevel?.recessStart2 ?? null,
    recessEnd2: schoolLevel?.recessEnd2 ?? null,
  };
}
```

- [ ] **Step 2.4: Add `getStudentCourses` to `student.service.ts`**

Append after `getStudentSchedule`:

```ts
/**
 * Returns course summary cards for all active enrollments.
 * currentGrade is the enrollment.finalGrade (string | null) set by the grading system.
 */
export async function getStudentCourses(userId: number): Promise<StudentCourseItem[]> {
  const student = await prisma.student.findFirst({ where: { userId } });
  if (!student) throw new Error('Student not found');

  const enrollments = await prisma.enrollment.findMany({
    where: { studentId: student.studentId, status: 'Enrolled' },
    select: {
      finalGrade: true,
      class: {
        select: {
          classId: true,
          course: { select: { courseId: true, courseName: true } },
          teacher: {
            select: {
              user: { select: { firstName: true, lastName: true } },
            },
          },
        },
      },
    },
  });

  return enrollments.map((e) => ({
    courseId: e.class.course.courseId,
    courseName: e.class.course.courseName,
    teacherName: `${e.class.teacher.user.firstName} ${e.class.teacher.user.lastName}`,
    currentGrade: e.finalGrade ?? null,
  }));
}
```

- [ ] **Step 2.5: Write Jest tests in `backend/src/__tests__/student.test.ts`**

Add the following three `describe` blocks at the end of the existing `describe('Student Service', () => { ... })` block (before the closing `}`):

```ts
  // ─── getStudentAssignments ─────────────────────────────────────────────────

  describe('getStudentAssignments', () => {
    const mockStudent = { studentId: 42 };

    const mockEnrollments = [
      {
        enrollmentId: 1,
        class: { classId: 10, course: { courseName: 'Math' } },
      },
    ];

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const futureDate = new Date(today);
    futureDate.setDate(futureDate.getDate() + 7);

    const pastDate = new Date(today);
    pastDate.setDate(pastDate.getDate() - 3);

    const mockAssignments = [
      { assignmentId: 1, title: 'Pending HW', assignmentType: 'Homework', dueDate: futureDate, classId: 10 },
      { assignmentId: 2, title: 'Past HW', assignmentType: 'Homework', dueDate: pastDate, classId: 10 },
      { assignmentId: 3, title: 'Graded Quiz', assignmentType: 'Quiz', dueDate: null, classId: 10 },
    ];

    const mockGrades = [
      { assignmentId: 3, score: '15' }, // graded → always past
    ];

    beforeEach(() => {
      (prisma.student.findFirst as jest.Mock).mockResolvedValue(mockStudent);
      (prisma.enrollment.findMany as jest.Mock).mockResolvedValue(mockEnrollments);
      (prisma.assignment.findMany as jest.Mock).mockResolvedValue(mockAssignments);
      (prisma.grade.findMany as jest.Mock).mockResolvedValue(mockGrades);
    });

    it('returns pending assignments (no score and not past due)', async () => {
      const result = await studentService.getStudentAssignments(99, 'pending');
      expect(result.map((r) => r.assignmentId)).toContain(1);
      expect(result.map((r) => r.assignmentId)).not.toContain(2); // past due
      expect(result.map((r) => r.assignmentId)).not.toContain(3); // graded
    });

    it('returns past assignments (has score or past due date)', async () => {
      const result = await studentService.getStudentAssignments(99, 'past');
      expect(result.map((r) => r.assignmentId)).toContain(2); // past due
      expect(result.map((r) => r.assignmentId)).toContain(3); // graded
      expect(result.map((r) => r.assignmentId)).not.toContain(1); // still pending
    });

    it('throws if student not found', async () => {
      (prisma.student.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(studentService.getStudentAssignments(999, 'pending')).rejects.toThrow('Student not found');
    });
  });

  // ─── getStudentSchedule ────────────────────────────────────────────────────

  describe('getStudentSchedule', () => {
    const mockStudent = { studentId: 42 };

    const mockEnrollments = [
      { class: { classId: 10 } },
    ];

    const mockSlots = [
      {
        scheduleSlotId: 1,
        classId: 10,
        dayOfWeek: 'Monday',
        startTime: '08:00',
        endTime: '09:00',
        roomNumber: '101',
        class: {
          classId: 10,
          course: { courseId: 5, courseName: 'Math' },
          teacher: { teacherId: 3, user: { firstName: 'Ana', lastName: 'García' } },
        },
      },
    ];

    const mockHistory = {
      historyId: 1,
      section: {
        gradeLevel: {
          schoolLevel: {
            recessStart: '10:00',
            recessEnd: '10:20',
            recessStart2: '12:30',
            recessEnd2: '13:00',
          },
        },
      },
    };

    beforeEach(() => {
      (prisma.student.findFirst as jest.Mock).mockResolvedValue(mockStudent);
      (prisma.enrollment.findMany as jest.Mock).mockResolvedValue(mockEnrollments);
      (prisma.scheduleSlot.findMany as jest.Mock).mockResolvedValue(mockSlots);
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(mockHistory);
    });

    it('returns slots and recess times from school level', async () => {
      const result = await studentService.getStudentSchedule(99);
      expect(result.slots).toHaveLength(1);
      expect(result.slots[0]!.scheduleSlotId).toBe(1);
      expect(result.recessStart).toBe('10:00');
      expect(result.recessEnd).toBe('10:20');
      expect(result.recessStart2).toBe('12:30');
      expect(result.recessEnd2).toBe('13:00');
    });

    it('returns null recess times when no grade level history exists', async () => {
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(null);
      const result = await studentService.getStudentSchedule(99);
      expect(result.recessStart).toBeNull();
      expect(result.recessStart2).toBeNull();
    });

    it('throws if student not found', async () => {
      (prisma.student.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(studentService.getStudentSchedule(999)).rejects.toThrow('Student not found');
    });
  });

  // ─── getStudentCourses ─────────────────────────────────────────────────────

  describe('getStudentCourses', () => {
    const mockStudent = { studentId: 42 };

    const mockEnrollments = [
      {
        finalGrade: 'A',
        class: {
          classId: 10,
          course: { courseId: 5, courseName: 'Mathematics' },
          teacher: { user: { firstName: 'Ana', lastName: 'García' } },
        },
      },
      {
        finalGrade: null,
        class: {
          classId: 11,
          course: { courseId: 6, courseName: 'Science' },
          teacher: { user: { firstName: 'Luis', lastName: 'Pérez' } },
        },
      },
    ];

    beforeEach(() => {
      (prisma.student.findFirst as jest.Mock).mockResolvedValue(mockStudent);
      (prisma.enrollment.findMany as jest.Mock).mockResolvedValue(mockEnrollments);
    });

    it('returns course items with teacherName and currentGrade', async () => {
      const result = await studentService.getStudentCourses(99);
      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({
        courseId: 5,
        courseName: 'Mathematics',
        teacherName: 'Ana García',
        currentGrade: 'A',
      });
      expect(result[1]!.currentGrade).toBeNull();
    });

    it('throws if student not found', async () => {
      (prisma.student.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(studentService.getStudentCourses(999)).rejects.toThrow('Student not found');
    });
  });
```

- [ ] **Step 2.6: Run tests**

```bash
pnpm --filter backend test -- --testPathPattern=student
```

Expected output: all existing tests pass plus the 8 new tests (`getStudentAssignments` × 3, `getStudentSchedule` × 3, `getStudentCourses` × 2).

- [ ] **Step 2.7: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add backend/src/services/student.service.ts backend/src/__tests__/student.test.ts
git commit -m "feat(backend): add getStudentAssignments, getStudentSchedule, getStudentCourses service methods with tests"
```

---

## Task 3: New student backend routes

**Files:**
- Modify: `backend/src/controllers/student.controller.ts`
- Modify: `backend/src/routes/student.routes.ts`

**Context:** `req.user!.userId` is the authenticated user's ID. The three `/me/*` routes must be registered **before** the `/:id` catch-all routes to avoid Express treating `"me"` as a numeric ID. The student router is already mounted at `/api/students` in `app.ts` — no `app.ts` changes needed.

- [ ] **Step 3.1: Add controller handlers to `student.controller.ts`**

At the bottom of `backend/src/controllers/student.controller.ts`, append:

```ts
export async function getMeAssignments(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.userId;
    const status = (req.query['status'] as string) === 'past' ? 'past' : 'pending';
    const result = await studentService.getStudentAssignments(userId, status);
    res.json({ data: result });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Student not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function getMeSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.userId;
    const result = await studentService.getStudentSchedule(userId);
    res.json({ data: result });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Student not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function getMeCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.userId;
    const result = await studentService.getStudentCourses(userId);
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

- [ ] **Step 3.2: Register `/me/*` routes in `student.routes.ts`**

In `backend/src/routes/student.routes.ts`, the `/search` route is declared first (before `/:id`). The three new `/me/*` routes must also appear before `/:id`. Add them immediately after the `router.get('/search', ...)` line (around line 38) and before `router.post('/:id/reset-password', ...)`:

```ts
// Self-service student endpoints (must be before /:id to avoid route conflicts)
router.get('/me/assignments', authenticate, authorize('Student'), studentController.getMeAssignments);
router.get('/me/schedule', authenticate, authorize('Student'), studentController.getMeSchedule);
router.get('/me/courses', authenticate, authorize('Student'), studentController.getMeCourses);
```

Full context for insertion — replace this block in `student.routes.ts`:

```ts
// BEFORE (around line 38)
router.get('/search', authenticate, studentController.search);

/**
 * @swagger
 * /api/students:
```

with:

```ts
// AFTER
router.get('/search', authenticate, studentController.search);

// Self-service student endpoints (must be before /:id to avoid route conflicts)
router.get('/me/assignments', authenticate, authorize('Student'), studentController.getMeAssignments);
router.get('/me/schedule', authenticate, authorize('Student'), studentController.getMeSchedule);
router.get('/me/courses', authenticate, authorize('Student'), studentController.getMeCourses);

/**
 * @swagger
 * /api/students:
```

- [ ] **Step 3.3: Verify TypeScript compiles**

```bash
pnpm --filter backend exec tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 3.4: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add backend/src/controllers/student.controller.ts backend/src/routes/student.routes.ts
git commit -m "feat(backend): add GET /students/me/assignments, /me/schedule, /me/courses routes"
```

---

## Task 4: WelcomeBanner component

**Files:**
- Create: `frontend/src/components/dashboard/student/WelcomeBanner.tsx`
- Modify: `frontend/public/locales/es/dashboard.json`
- Modify: `frontend/public/locales/en/dashboard.json`
- Modify: `frontend/public/locales/fr/dashboard.json`

- [ ] **Step 4.1: Add i18n keys to all three locale files**

In `frontend/public/locales/es/dashboard.json`, add these keys before the closing `}`:

```json
  "greeting.morning": "Buenos días",
  "greeting.afternoon": "Buenas tardes",
  "greeting.evening": "Buenas noches",
  "studentDashboard": "PANEL DEL ESTUDIANTE",
  "attendanceRate": "Tasa de Asistencia",
  "pendingAssignments": "Tareas Pendientes",
  "classesAttended": "Clases Asistidas",
  "fullSchedule": "Ver horario completo →",
  "mySchedule": "Mi Horario",
  "myCourses": "Mis Cursos",
  "currentAssignments": "Tareas Actuales",
  "pastAssignments": "Tareas Pasadas",
  "announcements": "Anuncios",
  "announcementsComingSoon": "Los anuncios estarán disponibles próximamente.",
  "noPendingAssignments": "¡Sin tareas pendientes! 🎉",
  "viewAll": "Ver todo →",
  "view": "Ver →",
  "go": "Ir →",
  "inSession": "En sesión",
  "assignmentType.Homework": "Tarea",
  "assignmentType.Quiz": "Quiz",
  "assignmentType.Exam": "Examen",
  "assignmentType.Project": "Proyecto",
  "assignmentType.Other": "Otro"
```

In `frontend/public/locales/en/dashboard.json`, add the same keys translated to English:

```json
  "greeting.morning": "Good morning",
  "greeting.afternoon": "Good afternoon",
  "greeting.evening": "Good evening",
  "studentDashboard": "STUDENT DASHBOARD",
  "attendanceRate": "Attendance Rate",
  "pendingAssignments": "Pending Assignments",
  "classesAttended": "Classes Attended",
  "fullSchedule": "Full schedule →",
  "mySchedule": "My Schedule",
  "myCourses": "My Courses",
  "currentAssignments": "Current Assignments",
  "pastAssignments": "Past Assignments",
  "announcements": "Announcements",
  "announcementsComingSoon": "Announcements will be available soon.",
  "noPendingAssignments": "No pending assignments! 🎉",
  "viewAll": "View all →",
  "view": "View →",
  "go": "Go →",
  "inSession": "In session",
  "assignmentType.Homework": "Homework",
  "assignmentType.Quiz": "Quiz",
  "assignmentType.Exam": "Exam",
  "assignmentType.Project": "Project",
  "assignmentType.Other": "Other"
```

In `frontend/public/locales/fr/dashboard.json`, add the same keys translated to French:

```json
  "greeting.morning": "Bonjour",
  "greeting.afternoon": "Bon après-midi",
  "greeting.evening": "Bonsoir",
  "studentDashboard": "TABLEAU DE BORD ÉTUDIANT",
  "attendanceRate": "Taux de présence",
  "pendingAssignments": "Devoirs en attente",
  "classesAttended": "Cours suivis",
  "fullSchedule": "Voir l'emploi du temps →",
  "mySchedule": "Mon emploi du temps",
  "myCourses": "Mes cours",
  "currentAssignments": "Devoirs actuels",
  "pastAssignments": "Devoirs passés",
  "announcements": "Annonces",
  "announcementsComingSoon": "Les annonces seront disponibles prochainement.",
  "noPendingAssignments": "Aucun devoir en attente ! 🎉",
  "viewAll": "Voir tout →",
  "view": "Voir →",
  "go": "Aller →",
  "inSession": "En cours",
  "assignmentType.Homework": "Devoir",
  "assignmentType.Quiz": "Quiz",
  "assignmentType.Exam": "Examen",
  "assignmentType.Project": "Projet",
  "assignmentType.Other": "Autre"
```

- [ ] **Step 4.2: Create `WelcomeBanner.tsx`**

Create `/Users/james.ordinola/Documents/Repos/shool-portal/frontend/src/components/dashboard/student/WelcomeBanner.tsx` with the following content:

```tsx
'use client';

import { useTranslation } from 'react-i18next';

interface WelcomeBannerProps {
  studentName: string;
  gradeSection: string;
  academicYear: string;
  attendanceRate: number;
  pendingCount: number;
  attended: number;
  total: number;
}

function getGreetingKey(): 'greeting.morning' | 'greeting.afternoon' | 'greeting.evening' {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'greeting.morning';
  if (hour >= 12 && hour < 18) return 'greeting.afternoon';
  return 'greeting.evening';
}

export function WelcomeBanner({
  studentName,
  gradeSection,
  academicYear,
  attendanceRate,
  pendingCount,
  attended,
  total,
}: WelcomeBannerProps) {
  const { t } = useTranslation('dashboard');
  const greetingKey = getGreetingKey();

  return (
    <div className="rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 p-6 text-white shadow-md">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: identity */}
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-100">
            {t('studentDashboard')}
          </p>
          <h2 className="text-2xl font-bold leading-tight">
            {t(greetingKey)}, {studentName} <span aria-hidden="true">👋</span>
          </h2>
          <p className="text-sm text-blue-100">
            {gradeSection} &mdash; {academicYear}
          </p>
        </div>

        {/* Right: stat chips */}
        <div className="flex flex-wrap gap-3">
          <div className="rounded-xl bg-white/20 px-4 py-2 text-center backdrop-blur-sm">
            <p className="text-lg font-bold">{attendanceRate.toFixed(1)}%</p>
            <p className="text-xs text-blue-100">{t('attendanceRate')}</p>
          </div>
          <div className="rounded-xl bg-white/20 px-4 py-2 text-center backdrop-blur-sm">
            <p className="text-lg font-bold">{pendingCount}</p>
            <p className="text-xs text-blue-100">{t('pendingAssignments')}</p>
          </div>
          <div className="rounded-xl bg-white/20 px-4 py-2 text-center backdrop-blur-sm">
            <p className="text-lg font-bold">
              {attended}/{total}
            </p>
            <p className="text-xs text-blue-100">{t('classesAttended')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4.3: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add \
  frontend/src/components/dashboard/student/WelcomeBanner.tsx \
  frontend/public/locales/es/dashboard.json \
  frontend/public/locales/en/dashboard.json \
  frontend/public/locales/fr/dashboard.json
git commit -m "feat(frontend): add WelcomeBanner component and dashboard i18n keys"
```

---

## Task 5: StudentCourseCards component

**Files:**
- Create: `frontend/src/components/dashboard/student/StudentCourseCards.tsx`

- [ ] **Step 5.1: Create `StudentCourseCards.tsx`**

Create `/Users/james.ordinola/Documents/Repos/shool-portal/frontend/src/components/dashboard/student/StudentCourseCards.tsx`:

```tsx
'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';

interface CourseItem {
  courseId: number;
  courseName: string;
  teacherName: string;
  currentGrade: string | null;
}

interface StudentCourseCardsProps {
  courses: CourseItem[];
}

type BadgeVariant = 'green' | 'blue' | 'yellow' | 'orange' | 'red' | 'gray';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  green: 'bg-green-100 text-green-800',
  blue: 'bg-blue-100 text-blue-800',
  yellow: 'bg-yellow-100 text-yellow-800',
  orange: 'bg-orange-100 text-orange-800',
  red: 'bg-red-100 text-red-800',
  gray: 'bg-gray-100 text-gray-600',
};

function gradeVariant(score: string | null): BadgeVariant {
  if (!score) return 'gray';
  const s = score.toUpperCase();
  if (s === 'AD') return 'green';
  if (s === 'A') return 'blue';
  if (s === 'B') return 'yellow';
  if (s === 'C') return 'orange';
  const num = parseFloat(s);
  if (!isNaN(num)) {
    if (num >= 17) return 'green';
    if (num >= 13) return 'blue';
    if (num >= 11) return 'yellow';
    return 'red';
  }
  return 'gray';
}

export function StudentCourseCards({ courses }: StudentCourseCardsProps) {
  const { t } = useTranslation('dashboard');

  if (courses.length === 0) {
    return (
      <p className="text-sm text-text-muted py-4 text-center">{t('noEnrolledCourses')}</p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      {courses.map((c) => {
        const variant = gradeVariant(c.currentGrade);
        return (
          <div
            key={c.courseId}
            className="rounded-xl border border-border-subtle bg-bg-surface p-4 shadow-sm flex flex-col gap-2"
          >
            <div className="flex items-start justify-between gap-1">
              <p className="text-sm font-semibold text-text-primary leading-snug line-clamp-2">
                {c.courseName}
              </p>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${VARIANT_CLASSES[variant]}`}
              >
                {c.currentGrade ?? 'N/A'}
              </span>
            </div>
            <p className="text-xs text-text-muted">{c.teacherName}</p>
            <Link
              href={`/courses/${c.courseId}`}
              className="mt-auto text-xs font-medium text-blue-600 hover:underline"
            >
              {t('go')}
            </Link>
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 5.2: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add frontend/src/components/dashboard/student/StudentCourseCards.tsx
git commit -m "feat(frontend): add StudentCourseCards component"
```

---

## Task 6: StudentCurrentAssignments component

**Files:**
- Create: `frontend/src/components/dashboard/student/StudentCurrentAssignments.tsx`

- [ ] **Step 6.1: Create `StudentCurrentAssignments.tsx`**

Create `/Users/james.ordinola/Documents/Repos/shool-portal/frontend/src/components/dashboard/student/StudentCurrentAssignments.tsx`:

```tsx
'use client';

import { useTranslation } from 'react-i18next';
import { format, parseISO } from 'date-fns';

interface PendingAssignment {
  assignmentId: number;
  title: string;
  assignmentType: string | null;
  dueDate: string | null;
  courseName: string;
}

interface StudentCurrentAssignmentsProps {
  assignments: PendingAssignment[];
}

export function StudentCurrentAssignments({ assignments }: StudentCurrentAssignmentsProps) {
  const { t } = useTranslation('dashboard');

  if (assignments.length === 0) {
    return (
      <div className="rounded-xl border border-border-subtle bg-bg-surface p-6 text-center">
        <p className="text-sm text-text-muted">{t('noPendingAssignments')}</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border-subtle bg-bg-surface overflow-hidden">
      <ul className="divide-y divide-border-subtle">
        {assignments.map((a) => {
          const typeKey = a.assignmentType
            ? (`assignmentType.${a.assignmentType}` as const)
            : null;
          const typeLabel = typeKey ? t(typeKey, { defaultValue: a.assignmentType ?? '' }) : '';

          const dueDateLabel = a.dueDate
            ? format(parseISO(a.dueDate), 'dd MMM yyyy')
            : t('inSession');

          return (
            <li key={a.assignmentId} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-text-primary truncate">{a.title}</p>
                <p className="text-xs text-text-muted mt-0.5">
                  {a.courseName}
                  {typeLabel ? ` · ${typeLabel}` : ''}
                  {' · '}
                  {dueDateLabel}
                </p>
              </div>
              <button
                type="button"
                className="shrink-0 text-xs font-medium text-blue-600 hover:underline"
                disabled
                title="Available in Plan 3"
              >
                {t('view')}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
```

Note: The "View →" button is `disabled` with a `title` — navigation to assignment detail is wired in Plan 3.

- [ ] **Step 6.2: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add frontend/src/components/dashboard/student/StudentCurrentAssignments.tsx
git commit -m "feat(frontend): add StudentCurrentAssignments component"
```

---

## Task 7: StudentPastAssignments component

**Files:**
- Create: `frontend/src/components/dashboard/student/StudentPastAssignments.tsx`

- [ ] **Step 7.1: Create `StudentPastAssignments.tsx`**

Create `/Users/james.ordinola/Documents/Repos/shool-portal/frontend/src/components/dashboard/student/StudentPastAssignments.tsx`:

```tsx
'use client';

import { useTranslation } from 'react-i18next';

interface PastAssignment {
  assignmentId: number;
  title: string;
  courseName: string;
  score: string | null;
}

interface StudentPastAssignmentsProps {
  assignments: PastAssignment[];
}

type BadgeVariant = 'green' | 'blue' | 'yellow' | 'orange' | 'red' | 'gray';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  green: 'bg-green-100 text-green-800',
  blue: 'bg-blue-100 text-blue-800',
  yellow: 'bg-yellow-100 text-yellow-800',
  orange: 'bg-orange-100 text-orange-800',
  red: 'bg-red-100 text-red-800',
  gray: 'bg-gray-100 text-gray-600',
};

function gradeVariant(score: string | null): BadgeVariant {
  if (!score) return 'gray';
  const s = score.toUpperCase();
  if (s === 'AD') return 'green';
  if (s === 'A') return 'blue';
  if (s === 'B') return 'yellow';
  if (s === 'C') return 'orange';
  const num = parseFloat(s);
  if (!isNaN(num)) {
    if (num >= 17) return 'green';
    if (num >= 13) return 'blue';
    if (num >= 11) return 'yellow';
    return 'red';
  }
  return 'gray';
}

export function StudentPastAssignments({ assignments }: StudentPastAssignmentsProps) {
  const { t } = useTranslation('dashboard');

  const displayed = assignments.slice(0, 5);
  const hasMore = assignments.length > 5;

  if (displayed.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl border border-border-subtle bg-bg-surface overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-border-subtle">
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-text-muted">
                {t('assignment')}
              </th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-text-muted">
                {t('course')}
              </th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-text-muted text-right">
                {t('grade')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {displayed.map((a) => {
              const variant = gradeVariant(a.score);
              return (
                <tr key={a.assignmentId} className="hover:bg-bg-subtle transition-colors">
                  <td className="px-4 py-3 font-medium text-text-primary">{a.title}</td>
                  <td className="px-4 py-3 text-text-muted text-xs">{a.courseName}</td>
                  <td className="px-4 py-3 text-right">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${VARIANT_CLASSES[variant]}`}
                    >
                      {a.score ?? '—'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {hasMore && (
        <div className="border-t border-border-subtle px-4 py-2 text-right">
          <button
            type="button"
            className="text-xs font-medium text-blue-600 hover:underline"
            disabled
            title="View all — available in Plan 3"
          >
            {t('viewAll')}
          </button>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 7.2: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add frontend/src/components/dashboard/student/StudentPastAssignments.tsx
git commit -m "feat(frontend): add StudentPastAssignments component"
```

---

## Task 8: AnnouncementsPlaceholder component

**Files:**
- Create: `frontend/src/components/dashboard/student/AnnouncementsPlaceholder.tsx`

- [ ] **Step 8.1: Create `AnnouncementsPlaceholder.tsx`**

Create `/Users/james.ordinola/Documents/Repos/shool-portal/frontend/src/components/dashboard/student/AnnouncementsPlaceholder.tsx`:

```tsx
'use client';

import { useTranslation } from 'react-i18next';

export function AnnouncementsPlaceholder() {
  const { t } = useTranslation('dashboard');

  return (
    <div className="rounded-xl border border-border-subtle bg-bg-surface p-8 flex flex-col items-center justify-center gap-3 text-center">
      <span className="text-4xl" aria-hidden="true">📣</span>
      <div>
        <p className="font-semibold text-text-secondary">{t('announcements')}</p>
        <p className="text-sm text-text-muted mt-1">{t('announcementsComingSoon')}</p>
      </div>
    </div>
  );
}
```

- [ ] **Step 8.2: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add frontend/src/components/dashboard/student/AnnouncementsPlaceholder.tsx
git commit -m "feat(frontend): add AnnouncementsPlaceholder component"
```

---

## Task 9: Refactor StudentDashboard.tsx

**Files:**
- Modify: `frontend/src/components/dashboard/StudentDashboard.tsx`

**Context:**
- Analytics endpoint `GET /api/analytics/student/dashboard` already exists and returns `{ enrollments, attendanceSummary: { present, absent, late, attendanceRate }, recentGrades }`. After Task 1, the frontend type matches the backend shape. We extend the return to include `total` attendance count — the analytics service already computes `totalAttendance`; it just needs to be included in the returned object.
- The `analyticsController` resolves `studentId` by looking up `User.student` — check the analytics controller to confirm the pattern used.
- `ScheduleGrid` is imported from `@/app/(dashboard)/schedule/ScheduleGrid` (path alias).
- Three parallel axios requests fire on mount; a combined loading state gates rendering.
- The `StudentDashboard` type in `analytics.ts` needs `attendanceSummary.total` added (done in Task 1, Step 1.1).

- [ ] **Step 9.1: Extend `getStudentDashboard` in `analytics.service.ts` to include `total`**

In `backend/src/services/analytics.service.ts`, the `StudentDashboard.attendanceSummary` interface (lines 62–68) already has `present`, `absent`, `late`, `attendanceRate`. Add `total`:

```ts
// BEFORE (line 62–68)
  attendanceSummary: {
    present: number;
    absent: number;
    late: number;
    attendanceRate: number;
  };
```

```ts
// AFTER
  attendanceSummary: {
    present: number;
    absent: number;
    late: number;
    total: number;
    attendanceRate: number;
  };
```

Then in `getStudentDashboard` (around line 376), update the returned object:

```ts
// BEFORE
    attendanceSummary: { present, absent, late, attendanceRate },
```

```ts
// AFTER
    attendanceSummary: { present, absent, late, total: totalAttendance, attendanceRate },
```

- [ ] **Step 9.2: Rewrite `StudentDashboard.tsx`**

Replace the entire contents of `/Users/james.ordinola/Documents/Repos/shool-portal/frontend/src/components/dashboard/StudentDashboard.tsx` with:

```tsx
'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import axiosInstance from '@/lib/axios';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/common/EmptyState';
import ScheduleGrid from '@/app/(dashboard)/schedule/ScheduleGrid';
import { WelcomeBanner } from '@/components/dashboard/student/WelcomeBanner';
import { StudentCourseCards } from '@/components/dashboard/student/StudentCourseCards';
import { StudentCurrentAssignments } from '@/components/dashboard/student/StudentCurrentAssignments';
import { StudentPastAssignments } from '@/components/dashboard/student/StudentPastAssignments';
import { AnnouncementsPlaceholder } from '@/components/dashboard/student/AnnouncementsPlaceholder';
import { useAuthStore } from '@/store/authStore';
import type { StudentDashboard as StudentDashboardData } from '@/types/analytics';
import type { ScheduleSlot } from '@/types/scheduleSlot';

// ---------------------------------------------------------------------------
// API response types
// ---------------------------------------------------------------------------

interface AssignmentItem {
  assignmentId: number;
  title: string;
  assignmentType: string | null;
  dueDate: string | null;
  courseName: string;
  score: string | null;
}

interface CourseItem {
  courseId: number;
  courseName: string;
  teacherName: string;
  currentGrade: string | null;
}

interface ScheduleResponse {
  slots: ScheduleSlot[];
  recessStart: string | null;
  recessEnd: string | null;
  recessStart2: string | null;
  recessEnd2: string | null;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function StudentDashboard() {
  const { t } = useTranslation('dashboard');
  const user = useAuthStore((s) => s.user);

  const [analytics, setAnalytics] = useState<StudentDashboardData | null>(null);
  const [pendingAssignments, setPendingAssignments] = useState<AssignmentItem[]>([]);
  const [pastAssignments, setPastAssignments] = useState<AssignmentItem[]>([]);
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchAll() {
      try {
        setLoading(true);
        setError(null);

        const [analyticsRes, pendingRes, pastRes, scheduleRes, coursesRes] = await Promise.all([
          axiosInstance.get<{ data: StudentDashboardData }>('/api/analytics/student/dashboard'),
          axiosInstance.get<{ data: AssignmentItem[] }>('/api/students/me/assignments?status=pending'),
          axiosInstance.get<{ data: AssignmentItem[] }>('/api/students/me/assignments?status=past'),
          axiosInstance.get<{ data: ScheduleResponse }>('/api/students/me/schedule'),
          axiosInstance.get<{ data: CourseItem[] }>('/api/students/me/courses'),
        ]);

        if (!cancelled) {
          setAnalytics(analyticsRes.data.data);
          setPendingAssignments(pendingRes.data.data);
          setPastAssignments(pastRes.data.data);
          setSchedule(scheduleRes.data.data);
          setCourses(coursesRes.data.data);
        }
      } catch {
        if (!cancelled) {
          setError(t('studentLoadError'));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchAll();
    return () => {
      cancelled = true;
    };
  }, [t]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="py-12">
        <EmptyState title={t('unableToLoad')} description={error ?? undefined} />
      </div>
    );
  }

  const { attendanceSummary } = analytics;

  // Derive student display info from auth store user
  const studentName = user?.name ?? user?.username ?? '';

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <WelcomeBanner
        studentName={studentName}
        gradeSection=""
        academicYear=""
        attendanceRate={attendanceSummary.attendanceRate}
        pendingCount={pendingAssignments.length}
        attended={attendanceSummary.present}
        total={attendanceSummary.total}
      />

      {/* Two-column body */}
      <div className="flex gap-6">
        {/* Left column (2/5) */}
        <div className="w-2/5 shrink-0 space-y-6">
          {/* Schedule */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-semibold text-text-secondary">
                {t('mySchedule')}
              </h3>
              <Link href="/schedule" className="text-xs font-medium text-blue-600 hover:underline">
                {t('fullSchedule')}
              </Link>
            </div>
            {schedule ? (
              <ScheduleGrid
                slots={schedule.slots}
                recessStart={schedule.recessStart}
                recessEnd={schedule.recessEnd}
                recessStart2={schedule.recessStart2}
                recessEnd2={schedule.recessEnd2}
                readOnly
              />
            ) : (
              <p className="text-sm text-text-muted">{t('noEnrolledCourses')}</p>
            )}
          </section>

          {/* Courses */}
          <section>
            <h3 className="text-base font-semibold text-text-secondary mb-3">
              {t('myCourses')}
            </h3>
            <StudentCourseCards courses={courses} />
          </section>
        </div>

        {/* Right column (3/5) */}
        <div className="flex-1 space-y-6">
          {/* Current assignments */}
          <section>
            <h3 className="text-base font-semibold text-text-secondary mb-3">
              {t('currentAssignments')}
            </h3>
            <StudentCurrentAssignments assignments={pendingAssignments} />
          </section>

          {/* Past assignments */}
          {pastAssignments.length > 0 && (
            <section>
              <h3 className="text-base font-semibold text-text-secondary mb-3">
                {t('pastAssignments')}
              </h3>
              <StudentPastAssignments assignments={pastAssignments} />
            </section>
          )}

          {/* Announcements */}
          <section>
            <AnnouncementsPlaceholder />
          </section>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 9.3: Verify TypeScript compiles**

```bash
pnpm --filter frontend exec tsc --noEmit
```

Expected: zero errors. If `ScheduleGrid` import path differs, check the actual file location: `/Users/james.ordinola/Documents/Repos/shool-portal/frontend/src/app/(dashboard)/schedule/ScheduleGrid.tsx` and adjust the import alias. In Next.js App Router, components inside `app/` directories can be imported via their `@/app/...` path.

- [ ] **Step 9.4: Run backend tests to confirm no regressions**

```bash
pnpm --filter backend test
```

Expected: all tests pass.

- [ ] **Step 9.5: Commit**

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal
git add \
  frontend/src/components/dashboard/StudentDashboard.tsx \
  backend/src/services/analytics.service.ts
git commit -m "feat(frontend): refactor StudentDashboard to two-column layout with WelcomeBanner, schedule, courses, assignments"
```

---

## Implementation Notes

### `/me` endpoint resolution
All three new service methods call `prisma.student.findFirst({ where: { userId } })` where `userId` comes from `req.user!.userId` (the JWT payload). This mirrors the pattern already used in `analytics.service.ts → getStudentDashboard` which accepts `studentId` resolved upstream in the analytics controller. The new `/me` routes resolve the student directly inside the service.

### Grade badge color logic (shared across Tasks 5, 7, 1)
The same `gradeVariant` function is duplicated in `WelcomeBanner`-adjacent components and `StudentDashboard.tsx`. In a future refactor this could be extracted to `frontend/src/utils/gradeVariant.ts`, but for Plan 2 the duplication is acceptable to keep each component self-contained.

### `ScheduleGrid` import from App Router directory
`ScheduleGrid.tsx` lives in `frontend/src/app/(dashboard)/schedule/ScheduleGrid.tsx`. It can be imported as `@/app/(dashboard)/schedule/ScheduleGrid` from any file under `frontend/src/`. This is not a Next.js page (no `default` export with page conventions) so it can safely be imported as a shared component.

### `gradeSection` and `academicYear` in WelcomeBanner
In Task 9, these are passed as empty strings `""` because the current analytics endpoint does not return grade/section/year info. A follow-up (Plan 3 or later) should extend `getStudentDashboard` to include this data from `StudentGradeLevelHistory`. The banner renders gracefully with empty strings (the `— ` separator simply shows nothing meaningful).

### `total` field in `StudentAttendanceSummary`
Added in Task 1.1 and populated in Task 9.1. The backend already computes `totalAttendance` (the variable is in scope on line 344 of `analytics.service.ts`) — it just wasn't included in the return object. No new query is needed.
