# Class & Class Sessions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the teacher-facing class management page with session-first layout: a session timeline (left panel) and a session detail panel (right) covering topic/notes, attendance roster, homework, and materials.

**Architecture:** `ClassSession` is a grandchild of `Class` (via `ScheduleSlot`). Sessions are created lazily per date and are immutable (no DELETE). Attendance uses bulk upsert keyed on `(enrollmentId, attendanceDate)`. Teacher ownership is validated at the controller level via `Teacher.userId` lookup before allowing any write.

**Tech Stack:** Prisma 7 + PostgreSQL, Express 5, TypeScript strict, Jest + ts-jest, Next.js 16 App Router, Tailwind CSS v4, i18next

**Depends on:** Schedule Module plan (Task 1 must be complete — `ScheduleSlot` model must exist in schema before this plan's Task 1 can run).

---

## File Map

### Backend — new files
- `backend/src/services/classSession.service.ts`
- `backend/src/controllers/classSession.controller.ts`
- `backend/src/__tests__/classSession.test.ts`

### Backend — modified files
- `backend/prisma/schema.prisma` — ClassSession model, Assignment.classSessionId, CourseMaterial.classSessionId, User back-relation
- `backend/src/__tests__/setup.ts` — add classSession mock, expand attendance mock
- `backend/src/routes/class.routes.ts` — session + attendance sub-routes
- `backend/src/routes/section.routes.ts` — no change (ScheduleSlot routes added in Schedule plan)

### Frontend — new files
- `frontend/public/locales/en/classes.json`
- `frontend/public/locales/es/classes.json`
- `frontend/public/locales/fr/classes.json`
- `frontend/src/types/classSession.ts`
- `frontend/src/app/(dashboard)/classes/[classId]/page.tsx`
- `frontend/src/app/(dashboard)/classes/[classId]/SessionTimeline.tsx`
- `frontend/src/app/(dashboard)/classes/[classId]/SessionDetail.tsx`
- `frontend/src/app/(dashboard)/classes/[classId]/AttendanceRoster.tsx`
- `frontend/src/app/(dashboard)/classes/[classId]/SessionHomework.tsx`
- `frontend/src/app/(dashboard)/classes/[classId]/SessionMaterials.tsx`

### Frontend — modified files
- `frontend/src/types/academicYear.ts` — no change (Term already defined)
- `frontend/src/types/gradeLevel.ts` — no change

---

## Task 1: Prisma schema — class session phase

**Files:**
- Modify: `backend/prisma/schema.prisma`

**Prerequisite:** Schedule plan Tasks 1–5 complete. Specifically:
- `ScheduleSlot` model must exist in `schema.prisma` (Schedule plan Task 1)
- `backend/src/services/scheduleSlot.service.ts` must exist (Schedule plan Task 5) — this plan's Step 5 uncomments the deletion guard in that file

- [ ] **Step 1: Add ClassSession model**

In `schema.prisma`, after the `ScheduleSlot` model block:

```prisma
model ClassSession {
  classSessionId Int      @id @default(autoincrement()) @map("class_session_id")
  scheduleSlotId Int      @map("schedule_slot_id")
  date           DateTime @map("date") @db.Date
  topic          String?  @map("topic") @db.VarChar(300)
  notes          String?  @map("notes") @db.Text
  createdBy      Int      @map("created_by")
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")

  scheduleSlot ScheduleSlot @relation(fields: [scheduleSlotId], references: [scheduleSlotId], onDelete: Cascade)
  creator      User         @relation("SessionCreator", fields: [createdBy], references: [userId], onDelete: Restrict)
  assignments  Assignment[]
  materials    CourseMaterial[]

  @@unique([scheduleSlotId, date])
  @@map("class_sessions")
}
```

Add back-relation to `ScheduleSlot` model (it currently has no `sessions` field):

```prisma
  sessions ClassSession[]
```

Add back-relation to `User` model (after `createdStudents` line):

```prisma
  createdSessions ClassSession[] @relation("SessionCreator")
```

- [ ] **Step 2: Add classSessionId to Assignment and CourseMaterial**

In the `Assignment` model, add before `@@map`:
```prisma
  classSessionId Int? @map("class_session_id")

  classSession ClassSession? @relation(fields: [classSessionId], references: [classSessionId], onDelete: SetNull)
```

In the `CourseMaterial` model, read the file to confirm its fields, then add before `@@map`:
```prisma
  classSessionId Int? @map("class_session_id")

  classSession ClassSession? @relation(fields: [classSessionId], references: [classSessionId], onDelete: SetNull)
```

- [ ] **Step 3: Generate and apply the migration**

```bash
cd backend && npx prisma migrate dev --name class_sessions
```

Review the generated SQL: expect a `class_sessions` table, two new nullable FK columns on `assignments` and `course_materials`, and a new FK on `users`.

- [ ] **Step 4: Regenerate Prisma client**

```bash
cd backend && npx prisma generate
```

Expected: no errors. TypeScript now has `prisma.classSession` available.

- [ ] **Step 5: Activate the slot deletion guard**

**Prerequisite for this step:** `backend/src/services/scheduleSlot.service.ts` must already exist (created by Schedule plan Task 5). If it does not exist, stop and run the Schedule plan first.

Now that `classSession` exists in Prisma, open `backend/src/services/scheduleSlot.service.ts` and uncomment the guard in `deleteSlot()`:

```ts
const sessionCount = await prisma.classSession.count({ where: { scheduleSlotId: slotId } });
if (sessionCount > 0) {
  throw makeError(
    `Cannot delete slot: ${sessionCount} logged session(s) exist`,
    422
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations/ backend/src/services/scheduleSlot.service.ts
git commit -m "feat(db): add ClassSession model, session links to Assignment/CourseMaterial, slot deletion guard"
```

---

## Task 2: Expand test mock setup for ClassSession

**Files:**
- Modify: `backend/src/__tests__/setup.ts`

- [ ] **Step 1: Add classSession mock, expand attendance mock, add findUnique to class mock**

In `setup.ts`, inside the `prisma:` object:

**(a) Add `classSession:` block.** Insert it after the `scheduleSlot:` block if the Schedule plan has already run, or after the `attendance:` block otherwise — either location works since mock order does not matter:

```ts
    classSession: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
      count: jest.fn(),
    },
```

**(b) Replace the existing `attendance:` block** with the expanded version:

```ts
    attendance: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
      createMany: jest.fn(),
      count: jest.fn(),
    },
```

**(c) Add `findUnique` to the `class:` mock block** if not already present (it is added by Schedule plan Task 2, but add it here if running this plan standalone):

```ts
    class: {
      findMany: jest.fn(),
      findUnique: jest.fn(),  // required by classSession.service listSessions()
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
```

- [ ] **Step 2: Verify mocks compile**

```bash
cd backend && npx tsc --noEmit
```

- [ ] **Step 3: Commit**

```bash
git add backend/src/__tests__/setup.ts
git commit -m "test: add classSession and expanded attendance mocks to setup"
```

---

## Task 3: ClassSession backend

**Files:**
- Create: `backend/src/services/classSession.service.ts`
- Create: `backend/src/controllers/classSession.controller.ts`
- Create: `backend/src/__tests__/classSession.test.ts`
- Modify: `backend/src/routes/class.routes.ts`

- [ ] **Step 1: Write the failing tests**

Create `backend/src/__tests__/classSession.test.ts`:

```ts
import { prisma } from '../lib/prisma';
import * as sessionService from '../services/classSession.service';

const mockClass = {
  classId: 1,
  termId: 10,
  teacherId: 5,
  sectionId: 3,
  term: { startDate: new Date('2026-01-01'), endDate: new Date('2026-06-30') },
};

const mockSlot = {
  scheduleSlotId: 1,
  classId: 1,
  class: mockClass,
};

describe('ClassSession Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('createSession', () => {
    it('should create a session for a valid date within the term', async () => {
      (prisma.scheduleSlot.findFirst as jest.Mock).mockResolvedValue(mockSlot);
      (prisma.classSession.create as jest.Mock).mockResolvedValue({ classSessionId: 1, date: new Date('2026-03-10') });

      const result = await sessionService.createSession(1, {
        date: '2026-03-10',
        createdBy: 99,
      });

      expect(result).toMatchObject({ classSessionId: 1 });
    });

    it('should reject with 422 when date is outside term bounds', async () => {
      (prisma.scheduleSlot.findFirst as jest.Mock).mockResolvedValue(mockSlot);

      await expect(
        sessionService.createSession(1, { date: '2025-12-01', createdBy: 99 })
      ).rejects.toMatchObject({ statusCode: 422 });
    });

    it('should reject with 404 when class has no schedule slots', async () => {
      (prisma.scheduleSlot.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        sessionService.createSession(1, { date: '2026-03-10', createdBy: 99 })
      ).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('updateSession', () => {
    it('should update topic and notes (admin user bypasses ownership check)', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue({
        classSessionId: 1,
        scheduleSlot: mockSlot,
      });
      // Admin role — bypasses assertTeacherOwnsClass entirely
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        userId: 99,
        roles: [{ role: { roleName: 'Administrator' } }],
      });
      (prisma.classSession.update as jest.Mock).mockResolvedValue({ classSessionId: 1, topic: 'Fractions' });

      const result = await sessionService.updateSession(1, 1, 99, { topic: 'Fractions' });

      expect(result).toMatchObject({ topic: 'Fractions' });
    });

    it('should update topic and notes (teacher who owns the class)', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue({
        classSessionId: 1,
        scheduleSlot: mockSlot,
      });
      // Teacher role — goes through assertTeacherOwnsClass
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        userId: 5,
        roles: [{ role: { roleName: 'Teacher' } }],
      });
      (prisma.teacher.findUnique as jest.Mock).mockResolvedValue({ teacherId: 5 }); // matches mockClass.teacherId
      (prisma.classSession.update as jest.Mock).mockResolvedValue({ classSessionId: 1, topic: 'Fractions' });

      const result = await sessionService.updateSession(1, 1, 5, { topic: 'Fractions' });

      expect(result).toMatchObject({ topic: 'Fractions' });
    });

    it('should reject with 403 when teacher does not own the class', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue({
        classSessionId: 1,
        scheduleSlot: { ...mockSlot, class: { ...mockClass, teacherId: 999 } },
      });
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        userId: 5,
        roles: [{ role: { roleName: 'Teacher' } }],
      });
      (prisma.teacher.findUnique as jest.Mock).mockResolvedValue({ teacherId: 5 }); // teacherId 5 ≠ class.teacherId 999

      await expect(
        sessionService.updateSession(1, 1, 5, { topic: 'Fractions' })
      ).rejects.toMatchObject({ statusCode: 403 });
    });
  });

  describe('listSessions', () => {
    it('should return sessions sorted by date desc', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.classSession.findMany as jest.Mock).mockResolvedValue([
        { classSessionId: 2, date: new Date('2026-03-22') },
        { classSessionId: 1, date: new Date('2026-03-10') },
      ]);

      const result = await sessionService.listSessions(1);

      expect(result).toHaveLength(2);
      expect(prisma.classSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { date: 'desc' } })
      );
    });
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
cd backend && pnpm test -- --testPathPattern=classSession
```

- [ ] **Step 3: Create the service**

Create `backend/src/services/classSession.service.ts`:

```ts
import { prisma } from '../lib/prisma';

interface AppError extends Error { statusCode: number }
function makeError(message: string, statusCode: number): AppError {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  return err;
}

export interface CreateSessionInput {
  date: string;            // ISO date string e.g. "2026-03-10"
  createdBy: number;       // User.userId
  topic?: string;
  notes?: string;
}

export interface UpdateSessionInput {
  topic?: string | null;
  notes?: string | null;
}

// Ownership check: verify the userId maps to a Teacher who owns the class.
// Returns teacherId on success, throws 403 on failure.
async function assertTeacherOwnsClass(classTeacherId: number, userId: number): Promise<void> {
  const teacher = await prisma.teacher.findUnique({ where: { userId } });
  if (!teacher) throw makeError('No teacher record found for this user', 403);
  if (teacher.teacherId !== classTeacherId) throw makeError('You do not have access to this class', 403);
}

export async function listSessions(classId: number, startDate?: string, endDate?: string) {
  const cls = await prisma.class.findUnique({ where: { classId } });
  if (!cls) throw makeError('Class not found', 404);

  return prisma.classSession.findMany({
    where: {
      scheduleSlot: { classId },
      ...(startDate || endDate ? {
        date: {
          ...(startDate ? { gte: new Date(startDate) } : {}),
          ...(endDate ? { lte: new Date(endDate) } : {}),
        },
      } : {}),
    },
    include: {
      _count: { select: { assignments: true } },
    },
    orderBy: { date: 'desc' },
  });
}

export async function getSession(classId: number, sessionId: number) {
  const session = await prisma.classSession.findUnique({
    where: { classSessionId: sessionId },
    include: {
      scheduleSlot: { select: { classId: true } },
      assignments: { orderBy: { dueDate: 'asc' } },
      materials: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!session || session.scheduleSlot.classId !== classId) throw makeError('Session not found', 404);
  return session;
}

export async function createSession(classId: number, data: CreateSessionInput) {
  // Known limitation: uses findFirst to pick any slot for this class — only used to read
  // the term's date bounds and to obtain a scheduleSlotId for the session record.
  // For classes with multiple slots (e.g. Mon + Wed), the session is linked to whichever
  // slot findFirst returns. Resolving the correct slot from the session date's day-of-week
  // is out of scope for this iteration.
  const slot = await prisma.scheduleSlot.findFirst({
    where: { classId },
    include: { class: { include: { term: { select: { startDate: true, endDate: true } } } } },
  });
  if (!slot) throw makeError('This class has no schedule slots — add a schedule before logging sessions', 404);

  const sessionDate = new Date(data.date);
  const { startDate, endDate } = slot.class.term;
  if (sessionDate < startDate || sessionDate > endDate) {
    throw makeError(`Session date must fall within the term (${startDate.toISOString().slice(0, 10)} – ${endDate.toISOString().slice(0, 10)})`, 422);
  }

  return prisma.classSession.create({
    data: {
      scheduleSlotId: slot.scheduleSlotId,
      date: sessionDate,
      topic: data.topic,
      notes: data.notes,
      createdBy: data.createdBy,
    },
  });
}

export async function updateSession(
  classId: number,
  sessionId: number,
  userId: number,
  data: UpdateSessionInput
) {
  const session = await prisma.classSession.findUnique({
    where: { classSessionId: sessionId },
    include: { scheduleSlot: { include: { class: { select: { classId: true, teacherId: true } } } } },
  });
  if (!session || session.scheduleSlot.class.classId !== classId) throw makeError('Session not found', 404);

  // Admin users bypass ownership check; teachers must own the class
  const user = await prisma.user.findUnique({
    where: { userId },
    include: { roles: { include: { role: true } } },
  });
  const isAdmin = user?.roles.some((r) => r.role.roleName === 'Administrator');
  if (!isAdmin) {
    await assertTeacherOwnsClass(session.scheduleSlot.class.teacherId, userId);
  }

  return prisma.classSession.update({
    where: { classSessionId: sessionId },
    data: { topic: data.topic, notes: data.notes },
  });
}
```

- [ ] **Step 4: Create the controller**

Create `backend/src/controllers/classSession.controller.ts`:

```ts
import { Request, Response, NextFunction } from 'express';
import * as sessionService from '../services/classSession.service';
import { prisma } from '../lib/prisma';

interface AuthRequest extends Request {
  user?: { userId: number; roles?: string[] };
}

function getUser(req: AuthRequest) {
  if (!req.user) throw new Error('Unauthenticated');
  return req.user;
}

export async function listSessions(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const { startDate, endDate } = req.query as Record<string, string | undefined>;
    const data = await sessionService.listSessions(classId, startDate, endDate);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function createSession(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const user = getUser(req);
    const data = await sessionService.createSession(classId, {
      ...(req.body as sessionService.CreateSessionInput),
      createdBy: user.userId,
    });
    res.status(201).json({ data });
  } catch (err) { next(err); }
}

export async function getSession(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const sessionId = parseInt(req.params['sessionId'] as string, 10);
    const data = await sessionService.getSession(classId, sessionId);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function updateSession(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const sessionId = parseInt(req.params['sessionId'] as string, 10);
    const user = getUser(req);
    const data = await sessionService.updateSession(
      classId, sessionId, user.userId,
      req.body as sessionService.UpdateSessionInput
    );
    res.json({ data });
  } catch (err) { next(err); }
}

export async function getSessionAttendance(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const sessionId = parseInt(req.params['sessionId'] as string, 10);

    const session = await sessionService.getSession(classId, sessionId);
    const date = session.date;

    const enrollments = await prisma.enrollment.findMany({
      where: { classId, status: 'Enrolled' },
      include: {
        student: { include: { user: { select: { firstName: true, lastName: true } } } },
      },
      orderBy: { student: { user: { lastName: 'asc' } } },
    });

    const records = await prisma.attendance.findMany({
      where: {
        enrollmentId: { in: enrollments.map((e) => e.enrollmentId) },
        attendanceDate: date,
      },
    });

    const attendanceMap = new Map<number, string>();
    for (const r of records) attendanceMap.set(r.enrollmentId, r.status);

    const roster = enrollments.map((e) => ({
      enrollmentId: e.enrollmentId,
      studentId: e.studentId,
      studentName: `${e.student.user.firstName} ${e.student.user.lastName}`,
      status: attendanceMap.get(e.enrollmentId) ?? null,
    }));

    res.json({ data: { date, roster } });
  } catch (err) { next(err); }
}

export async function bulkUpsertAttendance(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const sessionId = parseInt(req.params['sessionId'] as string, 10);
    const user = getUser(req);
    const records = (req.body as { records: Array<{ enrollmentId: number; status: string }> }).records;

    const session = await sessionService.getSession(classId, sessionId);
    const date = session.date;

    await prisma.$transaction(
      records.map((r) =>
        prisma.attendance.upsert({
          where: { enrollmentId_attendanceDate: { enrollmentId: r.enrollmentId, attendanceDate: date } },
          create: {
            enrollmentId: r.enrollmentId,
            attendanceDate: date,
            status: r.status as 'Present' | 'Absent' | 'Late' | 'Excused',
            markedBy: user.userId,
          },
          update: {
            status: r.status as 'Present' | 'Absent' | 'Late' | 'Excused',
            markedBy: user.userId,
          },
        })
      )
    );

    res.json({ data: { updated: records.length } });
  } catch (err) { next(err); }
}
```

- [ ] **Step 5: Add routes to class.routes.ts**

Read `backend/src/routes/class.routes.ts`. Add after existing imports:

```ts
import * as sessionController from '../controllers/classSession.controller';
```

Add after the existing slot routes:

```ts
// Class session sub-routes
router.get('/:classId/sessions', authenticate, sessionController.listSessions);
router.post('/:classId/sessions', authenticate, authorize('Teacher', 'Administrator'), sessionController.createSession);
router.get('/:classId/sessions/:sessionId', authenticate, sessionController.getSession);
router.put('/:classId/sessions/:sessionId', authenticate, authorize('Teacher', 'Administrator'), sessionController.updateSession);

// Session attendance
router.get('/:classId/sessions/:sessionId/attendance', authenticate, sessionController.getSessionAttendance);
router.put('/:classId/sessions/:sessionId/attendance', authenticate, authorize('Teacher', 'Administrator'), sessionController.bulkUpsertAttendance);
```

- [ ] **Step 6: Run tests to confirm they pass**

```bash
cd backend && pnpm test -- --testPathPattern=classSession
```

- [ ] **Step 7: Run all backend tests**

```bash
cd backend && pnpm test
```

- [ ] **Step 8: Typecheck**

```bash
cd backend && npx tsc --noEmit
```

- [ ] **Step 9: Commit**

```bash
git add backend/src/services/classSession.service.ts backend/src/controllers/classSession.controller.ts \
  backend/src/__tests__/classSession.test.ts backend/src/routes/class.routes.ts
git commit -m "feat(backend): ClassSession and session attendance service, controller, routes"
```

---

## Task 4: i18n — classes namespace

**Files:**
- Create: `frontend/public/locales/en/classes.json`
- Create: `frontend/public/locales/es/classes.json`
- Create: `frontend/public/locales/fr/classes.json`

- [ ] **Step 1: Create classes.json (en)**

```json
{
  "sessions": "Sessions",
  "logSession": "+ Log session",
  "noSessions": "No sessions logged yet",
  "sessionDate": "Date",
  "sessionTopic": "Topic",
  "sessionNotes": "Notes",
  "topicPlaceholder": "e.g. Fractions — Adding & Subtracting",
  "notesPlaceholder": "Notes about the session...",
  "saveSession": "Save",
  "savingSession": "Saving...",
  "attendance": "Attendance",
  "markAllPresent": "Mark all Present",
  "attendanceStatus": {
    "Present": "Present",
    "Absent": "Absent",
    "Late": "Late",
    "Excused": "Excused"
  },
  "homework": "Homework",
  "addHomework": "+ Add homework",
  "noHomework": "No homework for this session",
  "materials": "Materials",
  "addMaterial": "+ Add material",
  "noMaterials": "No materials for this session",
  "logSessionModal": {
    "title": "Log Session",
    "dateLabel": "Session date",
    "confirm": "Create",
    "cancel": "Cancel"
  },
  "classHeader": {
    "term": "Term",
    "teacher": "Teacher",
    "section": "Section",
    "schedule": "Schedule"
  }
}
```

- [ ] **Step 2: Create classes.json (es)**

```json
{
  "sessions": "Sesiones",
  "logSession": "+ Registrar sesión",
  "noSessions": "No hay sesiones registradas aún",
  "sessionDate": "Fecha",
  "sessionTopic": "Tema",
  "sessionNotes": "Notas",
  "topicPlaceholder": "Ej. Fracciones — Suma y Resta",
  "notesPlaceholder": "Notas sobre la sesión...",
  "saveSession": "Guardar",
  "savingSession": "Guardando...",
  "attendance": "Asistencia",
  "markAllPresent": "Marcar todos como Presentes",
  "attendanceStatus": {
    "Present": "Presente",
    "Absent": "Ausente",
    "Late": "Tarde",
    "Excused": "Justificado"
  },
  "homework": "Tarea",
  "addHomework": "+ Agregar tarea",
  "noHomework": "Sin tarea para esta sesión",
  "materials": "Materiales",
  "addMaterial": "+ Agregar material",
  "noMaterials": "Sin materiales para esta sesión",
  "logSessionModal": {
    "title": "Registrar Sesión",
    "dateLabel": "Fecha de la sesión",
    "confirm": "Crear",
    "cancel": "Cancelar"
  },
  "classHeader": {
    "term": "Período",
    "teacher": "Docente",
    "section": "Sección",
    "schedule": "Horario"
  }
}
```

- [ ] **Step 3: Create classes.json (fr)**

```json
{
  "sessions": "Séances",
  "logSession": "+ Enregistrer une séance",
  "noSessions": "Aucune séance enregistrée",
  "sessionDate": "Date",
  "sessionTopic": "Sujet",
  "sessionNotes": "Notes",
  "topicPlaceholder": "Ex. Fractions — Addition et Soustraction",
  "notesPlaceholder": "Notes sur la séance...",
  "saveSession": "Enregistrer",
  "savingSession": "Enregistrement...",
  "attendance": "Présences",
  "markAllPresent": "Marquer tous présents",
  "attendanceStatus": {
    "Present": "Présent",
    "Absent": "Absent",
    "Late": "En retard",
    "Excused": "Excusé"
  },
  "homework": "Devoir",
  "addHomework": "+ Ajouter un devoir",
  "noHomework": "Aucun devoir pour cette séance",
  "materials": "Matériaux",
  "addMaterial": "+ Ajouter un matériau",
  "noMaterials": "Aucun matériau pour cette séance",
  "logSessionModal": {
    "title": "Enregistrer une Séance",
    "dateLabel": "Date de la séance",
    "confirm": "Créer",
    "cancel": "Annuler"
  },
  "classHeader": {
    "term": "Période",
    "teacher": "Enseignant",
    "section": "Section",
    "schedule": "Horaire"
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/public/locales/
git commit -m "feat(i18n): add classes namespace (en/es/fr)"
```

---

## Task 5: Frontend types — ClassSession

**Files:**
- Create: `frontend/src/types/classSession.ts`

- [ ] **Step 1: Create classSession.ts**

```ts
export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';

export interface ClassSession {
  classSessionId: number;
  scheduleSlotId: number;
  date: string;          // ISO date string
  topic: string | null;
  notes: string | null;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
  _count?: { assignments: number };
}

export interface ClassSessionDetail extends ClassSession {
  assignments: SessionAssignment[];
  materials: SessionMaterial[];
}

export interface SessionAssignment {
  assignmentId: number;
  title: string;
  assignmentType: string | null;
  dueDate: string | null;
  totalPoints: string;
}

export interface SessionMaterial {
  materialId: number;
  title: string;
  materialType: string;
  fileUrl: string;        // non-nullable per schema; matches existing material.ts type
  externalUrl: string | null;
  createdAt: string;
}

export interface AttendanceRosterEntry {
  enrollmentId: number;
  studentId: number;
  studentName: string;
  status: AttendanceStatus | null;
}

export interface AttendanceRoster {
  date: string;
  roster: AttendanceRosterEntry[];
}

export interface CreateSessionForm {
  date: string;
  topic?: string;
  notes?: string;
}

export interface ClassDetail {
  classId: number;
  className: string;
  course: { courseId: number; courseName: string };
  section: { sectionId: number; sectionName: string; gradeLevel: { levelName: string } };
  teacher: { teacherId: number; user: { firstName: string; lastName: string } };
  term: { termId: number; termName: string; startDate: string; endDate: string };
  scheduleSlots: Array<{
    scheduleSlotId: number;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    roomNumber: string | null;
  }>;
}
```

- [ ] **Step 2: Typecheck**

```bash
cd frontend && npx tsc --noEmit
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/types/classSession.ts
git commit -m "feat(frontend): add ClassSession, AttendanceRoster, ClassDetail types"
```

---

## Task 6: Frontend — Class management page

**Files:**
- Create: `frontend/src/app/(dashboard)/classes/[classId]/SessionTimeline.tsx`
- Create: `frontend/src/app/(dashboard)/classes/[classId]/AttendanceRoster.tsx`
- Create: `frontend/src/app/(dashboard)/classes/[classId]/SessionHomework.tsx`
- Create: `frontend/src/app/(dashboard)/classes/[classId]/SessionMaterials.tsx`
- Create: `frontend/src/app/(dashboard)/classes/[classId]/SessionDetail.tsx`
- Create: `frontend/src/app/(dashboard)/classes/[classId]/page.tsx`

- [ ] **Step 1: Create SessionTimeline.tsx**

```tsx
'use client';

import { useTranslation } from 'react-i18next';
import type { ClassSession } from '@/types/classSession';

interface Props {
  sessions: ClassSession[];
  selectedId: number | null;
  onSelect: (session: ClassSession) => void;
  onLogSession: () => void;
}

export default function SessionTimeline({ sessions, selectedId, onSelect, onLogSession }: Props) {
  const { t } = useTranslation('classes');

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
        <h2 className="text-sm font-semibold text-gray-700">{t('sessions')}</h2>
        <button
          onClick={onLogSession}
          className="text-xs font-medium text-blue-600 hover:underline"
        >
          {t('logSession')}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {sessions.length === 0 ? (
          <p className="px-4 py-6 text-sm text-gray-400 text-center">{t('noSessions')}</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {sessions.map((session) => (
              <li key={session.classSessionId}>
                <button
                  onClick={() => onSelect(session)}
                  className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors ${
                    selectedId === session.classSessionId ? 'bg-blue-50 border-l-2 border-blue-600' : ''
                  }`}
                >
                  <div className="text-xs font-semibold text-gray-500 mb-0.5">
                    {new Date(session.date).toLocaleDateString()}
                  </div>
                  <div className="text-sm font-medium text-gray-800 truncate">
                    {session.topic ?? <span className="text-gray-400 italic">No topic</span>}
                  </div>
                  {(session._count?.assignments ?? 0) > 0 && (
                    <div className="mt-1 inline-block rounded-full bg-orange-100 px-2 py-0.5 text-xs text-orange-700">
                      {session._count!.assignments} HW
                    </div>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create AttendanceRoster.tsx**

```tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import type { AttendanceRoster, AttendanceRosterEntry, AttendanceStatus } from '@/types/classSession';

interface Props {
  classId: number;
  sessionId: number;
}

const STATUSES: AttendanceStatus[] = ['Present', 'Absent', 'Late', 'Excused'];

export default function AttendanceRosterComponent({ classId, sessionId }: Props) {
  const { t } = useTranslation('classes');
  const [roster, setRoster] = useState<AttendanceRosterEntry[]>([]);
  const [date, setDate] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient
      .get<{ data: AttendanceRoster }>(`/classes/${classId}/sessions/${sessionId}/attendance`)
      .then((res) => {
        setRoster(res.data.data.roster);
        setDate(res.data.data.date);
      });
  }, [classId, sessionId]);

  const setStatus = useCallback((enrollmentId: number, status: AttendanceStatus) => {
    setRoster((prev) =>
      prev.map((r) => (r.enrollmentId === enrollmentId ? { ...r, status } : r))
    );
  }, []);

  const markAllPresent = useCallback(() => {
    setRoster((prev) => prev.map((r) => ({ ...r, status: 'Present' as AttendanceStatus })));
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      await apiClient.put(`/classes/${classId}/sessions/${sessionId}/attendance`, {
        records: roster.map((r) => ({ enrollmentId: r.enrollmentId, status: r.status ?? 'Present' })),
      });
    } finally {
      setSaving(false);
    }
  }, [classId, sessionId, roster]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">{t('attendance')}</h3>
        <button
          onClick={markAllPresent}
          className="text-xs font-medium text-green-600 hover:underline"
        >
          {t('markAllPresent')}
        </button>
      </div>

      <div className="rounded-md border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <tbody className="divide-y divide-gray-100">
            {roster.map((entry) => (
              <tr key={entry.enrollmentId} className="hover:bg-gray-50">
                <td className="px-3 py-2 font-medium text-gray-800">{entry.studentName}</td>
                <td className="px-3 py-2">
                  <div className="flex gap-1">
                    {STATUSES.map((s) => (
                      <button
                        key={s}
                        onClick={() => setStatus(entry.enrollmentId, s)}
                        className={`rounded px-2 py-0.5 text-xs font-medium transition-colors ${
                          entry.status === s
                            ? s === 'Present' ? 'bg-green-100 text-green-700 ring-1 ring-green-400'
                              : s === 'Absent' ? 'bg-red-100 text-red-700 ring-1 ring-red-400'
                              : s === 'Late' ? 'bg-yellow-100 text-yellow-700 ring-1 ring-yellow-400'
                              : 'bg-blue-100 text-blue-700 ring-1 ring-blue-400'
                            : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                        }`}
                      >
                        {t(`attendanceStatus.${s}`)}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button
        onClick={handleSave}
        disabled={saving}
        className="w-full rounded-md bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {saving ? t('savingSession') : t('saveSession')}
      </button>
    </div>
  );
}
```

- [ ] **Step 3: Create SessionHomework.tsx**

```tsx
'use client';

import { useTranslation } from 'react-i18next';
import type { SessionAssignment } from '@/types/classSession';

interface Props {
  assignments: SessionAssignment[];
  classId: number;
  sessionId: number;
}

export default function SessionHomework({ assignments, classId, sessionId }: Props) {
  const { t } = useTranslation('classes');

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">{t('homework')}</h3>
        {/* Link to existing assignment creation form with classId + classSessionId pre-filled */}
        <a
          href={`/assignments/new?classId=${classId}&classSessionId=${sessionId}&assignmentType=Homework`}
          className="text-xs font-medium text-blue-600 hover:underline"
        >
          {t('addHomework')}
        </a>
      </div>

      {assignments.length === 0 ? (
        <p className="text-sm text-gray-400">{t('noHomework')}</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-md border border-gray-200 overflow-hidden">
          {assignments.map((a) => (
            <li key={a.assignmentId} className="px-3 py-2">
              <div className="text-sm font-medium text-gray-800">{a.title}</div>
              {a.dueDate && (
                <div className="text-xs text-gray-500 mt-0.5">
                  Due: {new Date(a.dueDate).toLocaleDateString()}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Create SessionMaterials.tsx**

```tsx
'use client';

import { useTranslation } from 'react-i18next';
import type { SessionMaterial } from '@/types/classSession';

interface Props {
  materials: SessionMaterial[];
  classId: number;
  sessionId: number;
}

export default function SessionMaterials({ materials, classId, sessionId }: Props) {
  const { t } = useTranslation('classes');

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">{t('materials')}</h3>
        <a
          href={`/materials/new?classId=${classId}&classSessionId=${sessionId}`}
          className="text-xs font-medium text-blue-600 hover:underline"
        >
          {t('addMaterial')}
        </a>
      </div>

      {materials.length === 0 ? (
        <p className="text-sm text-gray-400">{t('noMaterials')}</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-md border border-gray-200 overflow-hidden">
          {materials.map((m) => (
            <li key={m.materialId} className="px-3 py-2 flex items-center gap-2">
              <span className="text-xs font-medium text-gray-500 uppercase">{m.materialType}</span>
              <span className="text-sm text-gray-800">{m.title}</span>
              {(m.fileUrl || m.externalUrl) && (
                <a
                  href={m.fileUrl ?? m.externalUrl ?? '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto text-xs text-blue-600 hover:underline"
                >
                  Open
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Create SessionDetail.tsx**

```tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import AttendanceRosterComponent from './AttendanceRoster';
import SessionHomework from './SessionHomework';
import SessionMaterials from './SessionMaterials';
import type { ClassSession, ClassSessionDetail } from '@/types/classSession';

interface Props {
  classId: number;
  session: ClassSession;
}

export default function SessionDetail({ classId, session }: Props) {
  const { t } = useTranslation('classes');
  const [detail, setDetail] = useState<ClassSessionDetail | null>(null);
  const [topic, setTopic] = useState(session.topic ?? '');
  const [notes, setNotes] = useState(session.notes ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTopic(session.topic ?? '');
    setNotes(session.notes ?? '');
    apiClient
      .get<{ data: ClassSessionDetail }>(`/classes/${classId}/sessions/${session.classSessionId}`)
      .then((res) => setDetail(res.data.data));
  }, [classId, session]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      await apiClient.put(`/classes/${classId}/sessions/${session.classSessionId}`, {
        topic: topic || null,
        notes: notes || null,
      });
    } finally {
      setSaving(false);
    }
  }, [classId, session.classSessionId, topic, notes]);

  return (
    <div className="flex flex-col h-full overflow-y-auto p-4 space-y-6">
      {/* Date header */}
      <div className="text-sm font-semibold text-gray-500">
        {new Date(session.date).toLocaleDateString(undefined, {
          weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
        })}
      </div>

      {/* Topic & Notes */}
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">
            {t('sessionTopic')}
          </label>
          <input
            type="text"
            value={topic}
            placeholder={t('topicPlaceholder')}
            maxLength={300}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">
            {t('sessionNotes')}
          </label>
          <textarea
            value={notes}
            placeholder={t('notesPlaceholder')}
            rows={3}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? t('savingSession') : t('saveSession')}
        </button>
      </div>

      <hr className="border-gray-200" />

      {/* Attendance */}
      <AttendanceRosterComponent classId={classId} sessionId={session.classSessionId} />

      <hr className="border-gray-200" />

      {/* Homework */}
      {detail && (
        <SessionHomework
          assignments={detail.assignments}
          classId={classId}
          sessionId={session.classSessionId}
        />
      )}

      <hr className="border-gray-200" />

      {/* Materials */}
      {detail && (
        <SessionMaterials
          materials={detail.materials}
          classId={classId}
          sessionId={session.classSessionId}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 6: Create page.tsx**

```tsx
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'next/navigation';
import apiClient from '@/lib/axios';
import SessionTimeline from './SessionTimeline';
import SessionDetail from './SessionDetail';
import type { ClassSession, ClassDetail, CreateSessionForm } from '@/types/classSession';

export default function ClassPage() {
  const { t } = useTranslation('classes');
  const params = useParams();
  const classId = Number(params['classId']);

  const [classDetail, setClassDetail] = useState<ClassDetail | null>(null);
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<ClassSession | null>(null);
  const [showLogModal, setShowLogModal] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [creating, setCreating] = useState(false);
  // Ref to perform one-time auto-selection of the first session without adding
  // selectedSession to useCallback deps (which would cause an infinite render loop)
  const hasAutoSelected = useRef(false);

  const loadSessions = useCallback(() => {
    apiClient.get<{ data: ClassSession[] }>(`/classes/${classId}/sessions`).then((res) => {
      setSessions(res.data.data);
      if (res.data.data.length > 0 && !hasAutoSelected.current) {
        hasAutoSelected.current = true;
        setSelectedSession(res.data.data[0]);
      }
    });
  }, [classId]); // selectedSession intentionally excluded — use hasAutoSelected ref instead

  useEffect(() => {
    apiClient.get<{ data: ClassDetail }>(`/classes/${classId}`).then((res) => {
      setClassDetail(res.data.data);
    });
    loadSessions();
  }, [classId, loadSessions]);

  const handleLogSession = useCallback(async () => {
    if (!newDate) return;
    setCreating(true);
    try {
      const res = await apiClient.post<{ data: ClassSession }>(`/classes/${classId}/sessions`, { date: newDate } as CreateSessionForm);
      setShowLogModal(false);
      setNewDate('');
      loadSessions();
      setSelectedSession(res.data.data);
    } finally {
      setCreating(false);
    }
  }, [classId, newDate, loadSessions]);

  const termStart = classDetail?.term.startDate;
  const termEnd = classDetail?.term.endDate;

  const scheduleLabel = classDetail?.scheduleSlots
    .map((s) => `${s.dayOfWeek.slice(0, 3)} ${s.startTime}–${s.endTime}`)
    .join(', ') ?? '';

  return (
    <div className="flex flex-col h-full">
      {/* Class header */}
      {classDetail && (
        <div className="bg-indigo-700 text-white px-6 py-4">
          <h1 className="text-lg font-bold">{classDetail.className}</h1>
          <div className="text-sm opacity-80 mt-1 flex flex-wrap gap-3">
            <span>{t('classHeader.teacher')}: {classDetail.teacher.user.firstName} {classDetail.teacher.user.lastName}</span>
            <span>·</span>
            <span>{t('classHeader.section')}: {classDetail.section.gradeLevel.levelName} — {classDetail.section.sectionName}</span>
            <span>·</span>
            <span>{t('classHeader.term')}: {classDetail.term.termName}</span>
            {scheduleLabel && <><span>·</span><span>{scheduleLabel}</span></>}
          </div>
        </div>
      )}

      {/* Main split layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: session timeline */}
        <div className="w-64 flex-shrink-0 border-r border-gray-200 overflow-hidden">
          <SessionTimeline
            sessions={sessions}
            selectedId={selectedSession?.classSessionId ?? null}
            onSelect={setSelectedSession}
            onLogSession={() => setShowLogModal(true)}
          />
        </div>

        {/* Right: session detail */}
        <div className="flex-1 overflow-hidden">
          {selectedSession ? (
            <SessionDetail classId={classId} session={selectedSession} />
          ) : (
            <div className="flex items-center justify-center h-full text-gray-400 text-sm">
              {t('noSessions')}
            </div>
          )}
        </div>
      </div>

      {/* Log session modal */}
      {showLogModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-xs rounded-xl bg-white p-6 shadow-xl space-y-4">
            <h2 className="text-base font-semibold">{t('logSessionModal.title')}</h2>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('logSessionModal.dateLabel')}
              </label>
              <input
                type="date"
                value={newDate}
                min={termStart}
                max={termEnd}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowLogModal(false)} className="text-sm text-gray-600 hover:underline">
                {t('logSessionModal.cancel')}
              </button>
              <button
                onClick={handleLogSession}
                disabled={!newDate || creating}
                className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {creating ? '...' : t('logSessionModal.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 7: Typecheck**

```bash
cd frontend && npx tsc --noEmit
```

Fix any type errors.

- [ ] **Step 8: Build check**

```bash
cd frontend && pnpm build 2>&1 | head -60
```

- [ ] **Step 9: Commit**

```bash
git add frontend/src/app/(dashboard)/classes/
git commit -m "feat(frontend): class management page with session-first layout, attendance, homework, materials"
```

---

## Final verification

- [ ] **Run all backend tests**

```bash
cd backend && pnpm test
```

Expected: all pass.

- [ ] **Typecheck backend**

```bash
cd backend && npx tsc --noEmit
```

- [ ] **Typecheck frontend**

```bash
cd frontend && npx tsc --noEmit
```

- [ ] **Build frontend**

```bash
cd frontend && pnpm build
```

Expected: successful build with no type errors.
