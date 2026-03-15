# Students Module Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the Students module with Edit, Reset Password, Enroll in Academic Year, Schedule (calendar), and Courses tabs; extract shared components; add backend upload and reset-password endpoints.

**Architecture:** Decompose the student detail page into per-tab components; add a reusable `SchoolCalendar` and `CoursesTable` to `src/components/common/`; backend gets three new endpoints (upload, reset-password ×2, enrollment-status) plus a schema migration.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Tailwind CSS v4, react-hook-form, axios, i18next, date-fns · Express 5, Prisma 7, Zod, Jest, multer

---

## Chunk 1: Backend Foundations

### Task 1: Schema migration — add paymentProofUrl

**Files:**
- Modify: `backend/prisma/schema.prisma`

- [ ] **Step 1: Add field to schema**

In `schema.prisma`, inside `model StudentGradeLevelHistory`, add after the `updatedAt` field:

```prisma
paymentProofUrl String? @map("payment_proof_url") @db.VarChar(500)
```

- [ ] **Step 2: Run migration**

```bash
cd backend && npx prisma migrate dev --name add_payment_proof_url
```

Expected: migration file created, `prisma generate` runs automatically.

- [ ] **Step 3: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations/
git commit -m "feat(db): add payment_proof_url to student_grade_level_history"
```

---

### Task 2: Extend POST /api/grade-history to accept paymentProofUrl

**Files:**
- Modify: `backend/src/services/studentGradeHistory.service.ts`
- Modify: `backend/src/controllers/studentGradeHistory.controller.ts`
- Modify: `backend/src/__tests__/studentGradeHistory.test.ts`

- [ ] **Step 1: Write failing test**

In `backend/src/__tests__/studentGradeHistory.test.ts`, add inside `describe('create')`:

```ts
it('should persist paymentProofUrl when provided', async () => {
  const mockRecord = {
    historyId: 1, studentId: 1, sectionId: 2, academicYearId: 3,
    paymentProofUrl: 'http://localhost:4000/uploads/receipt.jpg',
    status: 'InProgress',
    section: { gradeLevel: { schoolLevel: {} }, academicYear: {}, tutor: null },
    academicYear: {},
  };
  (prisma.studentGradeLevelHistory.create as jest.Mock).mockResolvedValue(mockRecord);

  const result = await historyService.create({
    studentId: 1, sectionId: 2, academicYearId: 3,
    paymentProofUrl: 'http://localhost:4000/uploads/receipt.jpg',
  });

  expect(prisma.studentGradeLevelHistory.create).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({ paymentProofUrl: 'http://localhost:4000/uploads/receipt.jpg' }),
    })
  );
  expect(result.paymentProofUrl).toBe('http://localhost:4000/uploads/receipt.jpg');
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
cd backend && npx jest studentGradeHistory --no-coverage 2>&1 | tail -20
```

Expected: FAIL — `paymentProofUrl` not accepted.

- [ ] **Step 3: Update service**

In `studentGradeHistory.service.ts`, extend `CreateHistoryInput` and `create()`:

```ts
export interface CreateHistoryInput {
  studentId: number;
  sectionId: number;
  academicYearId: number;
  paymentProofUrl?: string;
}

export async function create(data: CreateHistoryInput) {
  return prisma.studentGradeLevelHistory.create({
    data: {
      studentId: data.studentId,
      sectionId: data.sectionId,
      academicYearId: data.academicYearId,
      status: 'InProgress',
      paymentProofUrl: data.paymentProofUrl,
    },
    include: historyInclude,
  });
}
```

- [ ] **Step 4: Update controller to pass paymentProofUrl**

In `studentGradeHistory.controller.ts`, in the `createHistory` handler, extract `paymentProofUrl` from `req.body` and pass it to `historyService.create()`:

```ts
const { studentId, sectionId, academicYearId, paymentProofUrl } = req.body as
  historyService.CreateHistoryInput;
// ... existing validation ...
const result = await historyService.create({ studentId, sectionId, academicYearId, paymentProofUrl });
```

- [ ] **Step 5: Run tests**

```bash
cd backend && npx jest studentGradeHistory --no-coverage 2>&1 | tail -10
```

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/studentGradeHistory.service.ts \
        backend/src/controllers/studentGradeHistory.controller.ts \
        backend/src/__tests__/studentGradeHistory.test.ts
git commit -m "feat(grade-history): accept paymentProofUrl on enrollment creation"
```

---

### Task 3: Upload service + POST /api/upload endpoint

**Files:**
- Create: `backend/src/services/upload.service.ts`
- Create: `backend/src/routes/upload.routes.ts`
- Modify: `backend/src/app.ts`

- [ ] **Step 1: Install multer**

```bash
cd backend && pnpm add multer && pnpm add -D @types/multer
```

Expected: multer added to `backend/package.json`.

- [ ] **Step 2: Create upload service**

Create `backend/src/services/upload.service.ts`:

```ts
import path from 'path';
import fs from 'fs';
import { randomBytes } from 'crypto';
import type { Express } from 'express';

export interface StorageProvider {
  upload(file: Express.Multer.File): Promise<{ url: string }>;
}

function getBackendUrl(): string {
  return process.env['BACKEND_URL'] ?? 'http://localhost:4000';
}

const localProvider: StorageProvider = {
  async upload(file) {
    const uploadsDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
    const ext = path.extname(file.originalname);
    const filename = `${randomBytes(16).toString('hex')}${ext}`;
    fs.writeFileSync(path.join(uploadsDir, filename), file.buffer);
    return { url: `${getBackendUrl()}/uploads/${filename}` };
  },
};

const stubProvider = (name: string): StorageProvider => ({
  async upload() {
    throw new Error(`Storage provider "${name}" is not configured yet`);
  },
});

function getProvider(): StorageProvider {
  const provider = process.env['STORAGE_PROVIDER'] ?? 'local';
  switch (provider) {
    case 'local': return localProvider;
    case 's3':    return stubProvider('s3');
    case 'gcs':   return stubProvider('gcs');
    case 'azure': return stubProvider('azure');
    default:      return stubProvider(provider);
  }
}

export async function uploadFile(file: Express.Multer.File): Promise<{ url: string }> {
  return getProvider().upload(file);
}
```

- [ ] **Step 3: Create upload route**

Create `backend/src/routes/upload.routes.ts`:

```ts
import { Router, IRouter, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { uploadFile } from '../services/upload.service';

const router: IRouter = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter(_req, file, cb) {
    const allowed = ['image/jpeg', 'image/png', 'application/pdf'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and PDF files are allowed'));
    }
  },
});

router.post(
  '/upload',
  authenticate,
  authorize('Administrator', 'Teacher'),
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No file provided' });
        return;
      }
      const result = await uploadFile(req.file);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
```

- [ ] **Step 4: Register route and static serving in app.ts**

In `backend/src/app.ts`, add after existing imports:

```ts
import path from 'path';
import express from 'express'; // already imported — no duplicate
import uploadRouter from './routes/upload.routes';
```

Add after the last `app.use('/api', ...)` line (before the error handler):

```ts
app.use('/api', uploadRouter);
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
```

- [ ] **Step 5: Smoke test manually**

```bash
cd backend && pnpm dev
# In another terminal:
curl -X POST http://localhost:4000/api/upload \
  -H "Authorization: Bearer <admin_token>" \
  -F "file=@/path/to/test.jpg"
```

Expected: `{"url":"http://localhost:4000/uploads/<hash>.jpg"}`

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/upload.service.ts \
        backend/src/routes/upload.routes.ts \
        backend/src/app.ts
git commit -m "feat(upload): add pluggable file upload service and POST /api/upload"
```

---

### Task 4: Reset Password endpoints (student + teacher)

**Files:**
- Modify: `backend/src/services/student.service.ts`
- Modify: `backend/src/controllers/student.controller.ts`
- Modify: `backend/src/routes/student.routes.ts`
- Modify: `backend/src/services/teacher.service.ts`
- Modify: `backend/src/controllers/teacher.controller.ts`
- Modify: `backend/src/routes/teacher.routes.ts`
- Modify: `backend/src/__tests__/student.test.ts`

- [ ] **Step 1: Write failing test for student reset**

In `backend/src/__tests__/student.test.ts`, add new describe block:

```ts
describe('resetPassword', () => {
  it('should hash a new temp password and update the user record', async () => {
    (prisma.student.findUnique as jest.Mock).mockResolvedValue({
      studentId: 1,
      userId: 99,
      user: { userId: 99 },
    });
    (prisma.user.update as jest.Mock).mockResolvedValue({ userId: 99 });

    const result = await studentService.resetPassword(1);

    expect(result.tempPassword).toBeDefined();
    expect(typeof result.tempPassword).toBe('string');
    expect(result.tempPassword.length).toBeGreaterThan(0);
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 99 },
        data: expect.objectContaining({ passwordHash: expect.any(String) }),
      })
    );
  });

  it('should throw if student not found', async () => {
    (prisma.student.findUnique as jest.Mock).mockResolvedValue(null);
    await expect(studentService.resetPassword(999)).rejects.toThrow('Student not found');
  });
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
cd backend && npx jest student.test --no-coverage 2>&1 | tail -15
```

Expected: FAIL — `resetPassword` not exported from student service.

- [ ] **Step 3: Add resetPassword to student service**

In `backend/src/services/student.service.ts`, verify the top of the file already imports `generateTempPassword` from `'../utils/tempPassword'` and `hashPassword` from `'../utils/hash'` — both are already present. Then add:

```ts
export async function resetPassword(studentId: number): Promise<{ tempPassword: string }> {
  const student = await prisma.student.findUnique({
    where: { studentId },
    select: { userId: true },
  });
  if (!student) throw new Error('Student not found');

  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);
  await prisma.user.update({ where: { userId: student.userId }, data: { passwordHash } });
  return { tempPassword };
}
```

- [ ] **Step 4: Add controller handler**

In `backend/src/controllers/student.controller.ts`, add:

```ts
export async function resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = parseInt(req.params['id'] as string, 10);
    const result = await studentService.resetPassword(studentId);
    res.json(result);
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Student not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}
```

- [ ] **Step 5: Register route**

In `backend/src/routes/student.routes.ts`, add before `router.get('/:id', ...)`:

```ts
router.post('/:id/reset-password', authenticate, authorize('Administrator'), studentController.resetPassword);
```

- [ ] **Step 6: Add teacher reset-password (test + implementation)**

**Files to modify for this step:**
- `backend/src/services/teacher.service.ts`
- `backend/src/controllers/teacher.controller.ts`
- `backend/src/routes/teacher.routes.ts`
- Create: `backend/src/__tests__/teacher.test.ts`

First, create the test file `backend/src/__tests__/teacher.test.ts`:

```ts
import { prisma } from '../lib/prisma';
import * as teacherService from '../services/teacher.service';

describe('Teacher Service', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  describe('resetPassword', () => {
    it('should hash a new temp password and update the user record', async () => {
      (prisma.teacher.findUnique as jest.Mock).mockResolvedValue({
        teacherId: 1, userId: 42, user: { userId: 42 },
      });
      (prisma.user.update as jest.Mock).mockResolvedValue({ userId: 42 });

      const result = await teacherService.resetPassword(1);

      expect(result.tempPassword).toBeDefined();
      expect(typeof result.tempPassword).toBe('string');
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 42 },
          data: expect.objectContaining({ passwordHash: expect.any(String) }),
        })
      );
    });

    it('should throw if teacher not found', async () => {
      (prisma.teacher.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(teacherService.resetPassword(999)).rejects.toThrow('Teacher not found');
    });
  });
});
```

Run to confirm it fails:
```bash
cd backend && npx jest teacher.test --no-coverage 2>&1 | tail -10
```
Expected: FAIL — `resetPassword` not exported from teacher service.

In `backend/src/services/teacher.service.ts`, add at the top (after existing imports):
```ts
import { generateTempPassword } from '../utils/tempPassword';
import { hashPassword } from '../utils/hash';
```

Then add the function:
```ts
export async function resetPassword(teacherId: number): Promise<{ tempPassword: string }> {
  const teacher = await prisma.teacher.findUnique({
    where: { teacherId },
    select: { userId: true },
  });
  if (!teacher) throw new Error('Teacher not found');

  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);
  await prisma.user.update({ where: { userId: teacher.userId }, data: { passwordHash } });
  return { tempPassword };
}
```

In `backend/src/controllers/teacher.controller.ts`, add:
```ts
export async function resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const teacherId = parseInt(req.params['id'] as string, 10);
    const result = await teacherService.resetPassword(teacherId);
    res.json(result);
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Teacher not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}
```

In `backend/src/routes/teacher.routes.ts`, add before `router.get('/:id', ...)`:
```ts
router.post('/:id/reset-password', authenticate, authorize('Administrator'), teacherController.resetPassword);
```

- [ ] **Step 7: Run all tests**

```bash
cd backend && npx jest --no-coverage 2>&1 | tail -15
```

Expected: all PASS

- [ ] **Step 8: Commit**

```bash
git add backend/src/services/student.service.ts \
        backend/src/controllers/student.controller.ts \
        backend/src/routes/student.routes.ts \
        backend/src/services/teacher.service.ts \
        backend/src/controllers/teacher.controller.ts \
        backend/src/routes/teacher.routes.ts \
        backend/src/__tests__/student.test.ts
git commit -m "feat(auth): add reset-password endpoints for students and teachers"
```

---

### Task 5: GET /api/students/:id/enrollment-status endpoint

**Files:**
- Modify: `backend/src/services/student.service.ts`
- Modify: `backend/src/controllers/student.controller.ts`
- Modify: `backend/src/routes/student.routes.ts`
- Modify: `backend/src/__tests__/student.test.ts`

- [ ] **Step 1: Write failing test**

In `backend/src/__tests__/student.test.ts`, add:

```ts
describe('getEnrollmentStatus', () => {
  it('should return null when student has no history for the given year', async () => {
    (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(null);
    const result = await studentService.getEnrollmentStatus(1, 5);
    expect(result).toBeNull();
  });

  it('should return formatted enrollment when found', async () => {
    const mock = {
      historyId: 10,
      status: 'InProgress',
      paymentProofUrl: 'http://localhost:4000/uploads/receipt.jpg',
      section: {
        sectionName: 'A',
        gradeLevel: { levelName: 'Grade 10', schoolLevel: { name: 'Secondary' } },
      },
    };
    (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(mock);

    const result = await studentService.getEnrollmentStatus(1, 3);
    expect(result).toMatchObject({
      historyId: 10,
      gradeLevel: 'Grade 10 — Secondary',
      section: 'A',
      status: 'InProgress',
      paymentProofUrl: 'http://localhost:4000/uploads/receipt.jpg',
    });
  });
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
cd backend && npx jest student.test --no-coverage 2>&1 | tail -15
```

Expected: FAIL

- [ ] **Step 3: Add service function**

In `backend/src/services/student.service.ts`, add:

```ts
export async function getEnrollmentStatus(studentId: number, academicYearId: number) {
  const record = await prisma.studentGradeLevelHistory.findFirst({
    where: { studentId, academicYearId },
    include: {
      section: {
        include: {
          gradeLevel: { include: { schoolLevel: true } },
        },
      },
    },
  });
  if (!record) return null;
  return {
    historyId: record.historyId,
    gradeLevel: `${record.section.gradeLevel.levelName} — ${record.section.gradeLevel.schoolLevel?.name ?? ''}`.trim(),
    section: record.section.sectionName,
    status: record.status,
    paymentProofUrl: record.paymentProofUrl ?? null,
  };
}
```

- [ ] **Step 4: Add controller handler**

In `backend/src/controllers/student.controller.ts`, add:

```ts
export async function enrollmentStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = parseInt(req.params['id'] as string, 10);
    const academicYearId = req.query['academicYearId']
      ? parseInt(req.query['academicYearId'] as string, 10)
      : undefined;
    if (!academicYearId || isNaN(academicYearId)) {
      res.status(400).json({ error: 'academicYearId query param is required' });
      return;
    }
    const result = await studentService.getEnrollmentStatus(studentId, academicYearId);
    res.json({ data: result });
  } catch (error: unknown) {
    next(error);
  }
}
```

- [ ] **Step 5: Register route**

In `backend/src/routes/student.routes.ts`, add before `router.get('/:id', ...)`:

```ts
router.get('/:id/enrollment-status', authenticate, authorize('Administrator', 'Teacher'), studentController.enrollmentStatus);
```

- [ ] **Step 6: Run all tests**

```bash
cd backend && npx jest --no-coverage 2>&1 | tail -10
```

Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add backend/src/services/student.service.ts \
        backend/src/controllers/student.controller.ts \
        backend/src/routes/student.routes.ts \
        backend/src/__tests__/student.test.ts
git commit -m "feat(students): add enrollment-status endpoint"
```

---

## Chunk 2: Frontend Refactor + Edit Modal + Reset Password

### Task 6: Add i18n keys (en, fr, es)

**Files:**
- Modify: `frontend/public/locales/en/students.json`
- Modify: `frontend/public/locales/fr/students.json`
- Modify: `frontend/public/locales/es/students.json`
- Modify: `frontend/public/locales/en/teachers.json`
- Modify: `frontend/public/locales/fr/teachers.json`
- Modify: `frontend/public/locales/es/teachers.json`

- [ ] **Step 1: Add new keys to en/students.json**

Append to `frontend/public/locales/en/students.json`:

```json
{
  "tabCourses": "Courses",
  "tabSchedule": "Schedule",
  "tabEnroll": "Enroll",
  "username": "Username",
  "resetPassword": "Reset Password",
  "resetPasswordConfirm": "This will invalidate the current password. Continue?",
  "enrollAcademicYear": "Enroll in Academic Year",
  "alreadyEnrolled": "Student is already enrolled for this academic year",
  "reassignNote": "Need to change the section?",
  "reassignDesc": "Section reassignment must be done through the Grade Levels module.",
  "goToGradeLevels": "Go to Grade Levels",
  "paymentProof": "Payment Proof",
  "confirmEnrollment": "Confirm Enrollment",
  "uploadInstruction": "Click to upload or drag and drop",
  "uploadHint": "PNG, JPG, PDF up to 10 MB",
  "viewProof": "View receipt",
  "enrollmentStatus": "Enrollment Status",
  "noCoursesTitle": "No courses found",
  "noCoursesDescription": "This student is not enrolled in any courses yet"
}
```

- [ ] **Step 2: Add keys to fr/students.json**

Append to `frontend/public/locales/fr/students.json`:

```json
{
  "tabCourses": "Cours",
  "tabSchedule": "Emploi du temps",
  "tabEnroll": "Inscrire",
  "username": "Nom d'utilisateur",
  "resetPassword": "Réinitialiser le mot de passe",
  "resetPasswordConfirm": "Cela invalidera le mot de passe actuel. Continuer ?",
  "enrollAcademicYear": "Inscrire à une année académique",
  "alreadyEnrolled": "L'étudiant est déjà inscrit pour cette année académique",
  "reassignNote": "Besoin de changer de section ?",
  "reassignDesc": "Le réaffectation de section doit être effectuée via le module Niveaux scolaires.",
  "goToGradeLevels": "Aller aux niveaux scolaires",
  "paymentProof": "Justificatif de paiement",
  "confirmEnrollment": "Confirmer l'inscription",
  "uploadInstruction": "Cliquez pour télécharger ou glissez-déposez",
  "uploadHint": "PNG, JPG, PDF jusqu'à 10 Mo",
  "viewProof": "Voir le reçu",
  "enrollmentStatus": "Statut d'inscription",
  "noCoursesTitle": "Aucun cours trouvé",
  "noCoursesDescription": "Cet étudiant n'est inscrit à aucun cours pour le moment"
}
```

- [ ] **Step 3: Add keys to es/students.json**

Append to `frontend/public/locales/es/students.json` (check if file exists first; create if not — copy structure from `en/students.json` and translate):

```json
{
  "tabCourses": "Cursos",
  "tabSchedule": "Horario",
  "tabEnroll": "Inscribir",
  "username": "Nombre de usuario",
  "resetPassword": "Restablecer contraseña",
  "resetPasswordConfirm": "Esto invalidará la contraseña actual. ¿Continuar?",
  "enrollAcademicYear": "Inscribir en año académico",
  "alreadyEnrolled": "El estudiante ya está inscrito en este año académico",
  "reassignNote": "¿Necesita cambiar la sección?",
  "reassignDesc": "La reasignación de sección debe hacerse a través del módulo Niveles de grado.",
  "goToGradeLevels": "Ir a Niveles de grado",
  "paymentProof": "Comprobante de pago",
  "confirmEnrollment": "Confirmar inscripción",
  "uploadInstruction": "Haga clic para cargar o arrastre y suelte",
  "uploadHint": "PNG, JPG, PDF hasta 10 MB",
  "viewProof": "Ver recibo",
  "enrollmentStatus": "Estado de inscripción",
  "noCoursesTitle": "No se encontraron cursos",
  "noCoursesDescription": "Este estudiante no está inscrito en ningún curso todavía"
}
```

- [ ] **Step 4: Add new keys to teachers.json (en, fr, es)**

`frontend/public/locales/en/teachers.json` — add:
```json
{
  "resetPassword": "Reset Password",
  "resetPasswordConfirm": "This will invalidate the current password. Continue?",
  "coursesSubtitle": "Classes assigned to this teacher",
  "noCoursesTitle": "No courses found",
  "noCoursesDescription": "This teacher has no assigned classes yet"
}
```

`frontend/public/locales/fr/teachers.json` — add:
```json
{
  "resetPassword": "Réinitialiser le mot de passe",
  "resetPasswordConfirm": "Cela invalidera le mot de passe actuel. Continuer ?",
  "coursesSubtitle": "Cours assignés à cet enseignant",
  "noCoursesTitle": "Aucun cours trouvé",
  "noCoursesDescription": "Cet enseignant n'a aucun cours assigné pour le moment"
}
```

`frontend/public/locales/es/teachers.json` — add:
```json
{
  "resetPassword": "Restablecer contraseña",
  "resetPasswordConfirm": "Esto invalidará la contraseña actual. ¿Continuar?",
  "coursesSubtitle": "Clases asignadas a este profesor",
  "noCoursesTitle": "No se encontraron cursos",
  "noCoursesDescription": "Este profesor no tiene clases asignadas todavía"
}
```

- [ ] **Step 5: Verify app still loads**

```bash
cd frontend && pnpm dev
```

Open `/students` — no console errors about missing i18n keys.

- [ ] **Step 6: Commit**

```bash
git add frontend/public/locales/
git commit -m "feat(i18n): add new translation keys for students and teachers modules"
```

---

### Task 7: Extend students.api.ts with new API calls

**Files:**
- Modify: `frontend/src/lib/students.api.ts`

- [ ] **Step 1: Add all new API functions**

Replace contents of `frontend/src/lib/students.api.ts`:

```ts
import apiClient from './axios';
import { CreateStudentPayload, AddStudentResponse, Student } from '@/types/student';

export async function createStudent(payload: CreateStudentPayload): Promise<AddStudentResponse> {
  const res = await apiClient.post<{ data: AddStudentResponse }>('/api/students', payload);
  return res.data.data;
}

export async function updateStudent(
  studentId: number,
  payload: Partial<CreateStudentPayload>
): Promise<Student> {
  const res = await apiClient.put<{ data: Student }>(`/api/students/${studentId}`, payload);
  return res.data.data;
}

export async function resetStudentPassword(studentId: number): Promise<{ tempPassword: string }> {
  const res = await apiClient.post<{ tempPassword: string }>(
    `/api/students/${studentId}/reset-password`
  );
  return res.data;
}

export async function resetTeacherPassword(teacherId: number): Promise<{ tempPassword: string }> {
  const res = await apiClient.post<{ tempPassword: string }>(
    `/api/teachers/${teacherId}/reset-password`
  );
  return res.data;
}

export interface EnrollmentStatusResult {
  historyId: number;
  gradeLevel: string;
  section: string;
  status: string;
  paymentProofUrl: string | null;
}

export async function getEnrollmentStatus(
  studentId: number,
  academicYearId: number
): Promise<EnrollmentStatusResult | null> {
  const res = await apiClient.get<{ data: EnrollmentStatusResult | null }>(
    `/api/students/${studentId}/enrollment-status?academicYearId=${academicYearId}`
  );
  return res.data.data;
}

export async function uploadFile(file: File): Promise<{ url: string }> {
  const form = new FormData();
  form.append('file', file);
  const res = await apiClient.post<{ url: string }>('/api/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/lib/students.api.ts
git commit -m "feat(students): extend api client with update, reset-password, enrollment-status, upload"
```

---

### Task 8: Refactor detail page into tab components

**Files:**
- Modify: `frontend/src/app/(dashboard)/students/[id]/page.tsx`
- Create: `frontend/src/components/students/tabs/OverviewTab.tsx`
- Create: `frontend/src/components/students/tabs/MedicalTab.tsx`
- Create: `frontend/src/components/students/tabs/EnrollmentsTab.tsx`
- Create: `frontend/src/components/students/tabs/ReportCardTab.tsx`
- Create: `frontend/src/components/students/tabs/AcademicHistoryTab.tsx`

- [ ] **Step 1: Create OverviewTab**

Create `frontend/src/components/students/tabs/OverviewTab.tsx`:

```tsx
'use client';
import { useTranslation } from 'react-i18next';
import { Student } from '@/types/student';

export function OverviewTab({ student }: { student: Student }) {
  const { t } = useTranslation('students');
  const rows: [string, string][] = [
    [t('email'), student.user.email],
    [t('username'), student.user.username],
    [t('phone'), student.user.phoneNumber ?? '—'],
    [t('enrollmentDate'), new Date(student.enrollmentDate).toLocaleDateString()],
    [t('bloodGroup'), student.bloodGroup ?? '—'],
    [t('emergencyContact'), student.emergencyContactName ?? '—'],
    [t('emergencyPhone'), student.emergencyContactPhone ?? '—'],
    [t('relationship'), student.emergencyContactRelationship ?? '—'],
  ];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
      {rows.map(([label, value]) => (
        <div key={label}>
          <p className="text-xs text-text-muted uppercase tracking-wider">{label}</p>
          {label === t('username') ? (
            <code className="mt-1 text-sm font-medium text-text-primary bg-bg-subtle px-2 py-0.5 rounded">
              {value}
            </code>
          ) : (
            <p className="mt-1 text-sm font-medium text-text-primary">{value}</p>
          )}
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Create MedicalTab**

Create `frontend/src/components/students/tabs/MedicalTab.tsx`:

```tsx
'use client';
import { useTranslation } from 'react-i18next';
import { Student } from '@/types/student';

interface Props { student: Student; canView: boolean; }

export function MedicalTab({ student, canView }: Props) {
  const { t } = useTranslation('students');
  if (!canView) {
    return <p className="text-center text-text-muted py-8">{t('medicalRestricted')}</p>;
  }
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-text-muted uppercase tracking-wider">{t('medicalConditions')}</p>
        <p className="mt-1 text-sm text-text-primary">{student.medicalConditions ?? t('noneReported')}</p>
      </div>
      <div>
        <p className="text-xs text-text-muted uppercase tracking-wider">{t('allergies')}</p>
        <p className="mt-1 text-sm text-text-primary">{student.allergies ?? t('noneReported')}</p>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create EnrollmentsTab**

Create `frontend/src/components/students/tabs/EnrollmentsTab.tsx` — move the Enrollments tab JSX (the block starting with the `{!student.enrollments || ...}` check through its closing `</>`) from the current `[id]/page.tsx` into this component. Accept props:

```tsx
interface Props {
  enrollments: StudentEnrollment[] | undefined;
  expandedEnrollment: number | null;
  periodGrades: Record<number, PeriodGrade[]>;
  periodGradesLoading: Record<number, boolean>;
  onToggle: (enrollmentId: number) => void;
}
```

- [ ] **Step 4: Create ReportCardTab**

Create `frontend/src/components/students/tabs/ReportCardTab.tsx`:

```tsx
'use client';
import { ReportCard } from '@/types/student';
import { ReportCardTable } from '../ReportCardTable';

export function ReportCardTab({ reportCards }: { reportCards: ReportCard[] }) {
  return <ReportCardTable reportCards={reportCards} />;
}
```

- [ ] **Step 5: Create AcademicHistoryTab**

Create `frontend/src/components/students/tabs/AcademicHistoryTab.tsx` — move the Academic History tab JSX (the block starting with the `{historyLoading ? ...` ternary through its closing `</>`) from `[id]/page.tsx` into this component. Accept `gradeHistory`, `historyLoading`, `historyError` as props.

- [ ] **Step 6: Update page.tsx to use extracted components + extend Tab type**

Replace contents of `frontend/src/app/(dashboard)/students/[id]/page.tsx`. The new version:
- Imports all tab components
- Defines: `type Tab = 'Overview' | 'Medical' | 'Enrollments' | 'ReportCard' | 'AcademicHistory' | 'Courses' | 'Schedule' | 'Enroll'`
- TABS array uses i18n keys: `tabOverview`, `tabMedical`, `tabEnrollments`, `tabReportCard`, `tabAcademicHistory`, `tabCourses`, `tabSchedule`, `tabEnroll`
- Tab panel section renders each tab component; new tabs (`Courses`, `Schedule`, `Enroll`) render placeholder `<p>Coming soon</p>` for now
- Header card adds Edit and Reset Password buttons (both `null` for now — wired in later tasks)

```tsx
'use client';
import { use, useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { Student, ReportCard, StudentEnrollment } from '@/types/student';
import { Badge } from '@/components/common/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { OverviewTab } from '@/components/students/tabs/OverviewTab';
import { MedicalTab } from '@/components/students/tabs/MedicalTab';
import { EnrollmentsTab } from '@/components/students/tabs/EnrollmentsTab';
import { ReportCardTab } from '@/components/students/tabs/ReportCardTab';
import { AcademicHistoryTab } from '@/components/students/tabs/AcademicHistoryTab';

type Tab = 'Overview' | 'Medical' | 'Enrollments' | 'ReportCard' | 'AcademicHistory'
         | 'Courses' | 'Schedule' | 'Enroll';
type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray' | 'purple';

const STATUS_COLORS: Record<string, BadgeVariant> = {
  Active: 'green', Graduated: 'blue', Transferred: 'yellow', Dropped: 'red',
};

interface GradeHistoryEntry {
  historyId: number; status: string;
  academicYear: { yearName: string };
  schoolLevel?: { name: string } | null;
  gradeLevel: { name: string };
  section?: { sectionName: string } | null;
  tutor?: { user: { firstName: string; lastName: string } } | null;
}
interface PeriodGrade {
  periodGradeId: number; numericGrade: number;
  letterGrade?: string | null; notes?: string | null;
  term: { termName: string };
}

export default function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useTranslation('students');
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.roles?.includes('Administrator');
  const canViewMedical = user?.roles?.some((r) => ['Administrator', 'Teacher'].includes(r));

  const TABS: { key: Tab; label: string }[] = [
    { key: 'Overview', label: t('tabOverview') },
    { key: 'Medical', label: t('tabMedical') },
    { key: 'Enrollments', label: t('tabEnrollments') },
    { key: 'ReportCard', label: t('tabReportCard') },
    { key: 'AcademicHistory', label: t('tabAcademicHistory') },
    { key: 'Courses', label: t('tabCourses') },
    { key: 'Schedule', label: t('tabSchedule') },
    { key: 'Enroll', label: t('tabEnroll') },
  ];

  const [student, setStudent] = useState<Student | null>(null);
  const [reportCard, setReportCard] = useState<ReportCard[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>('Overview');
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [gradeHistory, setGradeHistory] = useState<GradeHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [periodGrades, setPeriodGrades] = useState<Record<number, PeriodGrade[]>>({});
  const [periodGradesLoading, setPeriodGradesLoading] = useState<Record<number, boolean>>({});
  const [expandedEnrollment, setExpandedEnrollment] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([
      apiClient.get(`/api/students/${id}`),
      apiClient.get(`/api/students/${id}/report-card`),
    ])
      .then(([sRes, rRes]) => { setStudent(sRes.data.data); setReportCard(rRes.data.data); })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (activeTab !== 'AcademicHistory' || gradeHistory.length > 0) return;
    setHistoryLoading(true);
    apiClient.get<{ data: GradeHistoryEntry[] }>(`/api/students/${id}/grade-history`)
      .then((r) => setGradeHistory(r.data.data))
      .catch(() => setHistoryError('Failed to load academic history.'))
      .finally(() => setHistoryLoading(false));
  }, [activeTab, id, gradeHistory.length]);

  const togglePeriodGrades = useCallback(async (enrollmentId: number) => {
    if (expandedEnrollment === enrollmentId) { setExpandedEnrollment(null); return; }
    setExpandedEnrollment(enrollmentId);
    if (periodGrades[enrollmentId]) return;
    setPeriodGradesLoading((p) => ({ ...p, [enrollmentId]: true }));
    try {
      const r = await apiClient.get<{ data: PeriodGrade[] }>(`/api/enrollments/${enrollmentId}/period-grades`);
      setPeriodGrades((p) => ({ ...p, [enrollmentId]: r.data.data }));
    } catch {
      setPeriodGrades((p) => ({ ...p, [enrollmentId]: [] }));
    } finally {
      setPeriodGradesLoading((p) => ({ ...p, [enrollmentId]: false }));
    }
  }, [expandedEnrollment, periodGrades]);

  if (loading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;
  if (notFound || !student) return (
    <div className="text-center py-20">
      <p className="text-text-muted">{t('notFound')}</p>
      <Link href="/students" className="mt-4 inline-block text-sm text-primary-text hover:underline">{t('back')}</Link>
    </div>
  );

  const fullName = `${student.user.firstName} ${student.user.lastName}`;
  const initials = `${student.user.firstName[0]}${student.user.lastName[0]}`.toUpperCase();
  const statusVariant: BadgeVariant = STATUS_COLORS[student.status] ?? 'gray';

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <Link href="/students" className="inline-flex items-center gap-1 text-sm text-primary-text hover:underline">
        &#8592; {t('back')}
      </Link>

      {/* Header card */}
      <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-6 flex flex-wrap items-start gap-6">
        <div className="flex-shrink-0">
          {student.user.profilePictureUrl ? (
            <img src={student.user.profilePictureUrl} className="h-16 w-16 rounded-full object-cover" alt={fullName} />
          ) : (
            <div className="h-16 w-16 rounded-full bg-primary-subtle text-primary-text text-xl font-bold flex items-center justify-center">{initials}</div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-bold text-text-primary">{fullName}</h1>
            <Badge variant={statusVariant} label={student.status} />
          </div>
          <p className="text-sm text-text-muted mt-0.5">#{student.studentNumber}</p>
          {student.currentGradeLevel && (
            <p className="text-sm text-text-secondary mt-1">
              Grade {student.currentGradeLevel}{student.section ? ` — Section ${student.section}` : ''}
            </p>
          )}
        </div>
        {isAdmin && (
          <div className="flex gap-2 flex-shrink-0 self-start">
            {/* Edit and Reset Password buttons — wired in Tasks 9 & 10 */}
            <button type="button" disabled className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text-secondary opacity-50">
              Edit
            </button>
            <button type="button" disabled className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 opacity-50">
              Reset Password
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-border">
        <nav className="-mb-px flex gap-6 overflow-x-auto">
          {TABS.map(({ key, label }) => (
            <button key={key} onClick={() => setActiveTab(key)}
              className={`whitespace-nowrap pb-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === key ? 'border-primary text-primary-text' : 'border-transparent text-text-muted hover:text-text-secondary'
              }`}
            >{label}</button>
          ))}
        </nav>
      </div>

      <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-6">
        {activeTab === 'Overview' && <OverviewTab student={student} />}
        {activeTab === 'Medical' && <MedicalTab student={student} canView={!!canViewMedical} />}
        {activeTab === 'Enrollments' && (
          <EnrollmentsTab
            enrollments={student.enrollments}
            expandedEnrollment={expandedEnrollment}
            periodGrades={periodGrades}
            periodGradesLoading={periodGradesLoading}
            onToggle={togglePeriodGrades}
          />
        )}
        {activeTab === 'ReportCard' && <ReportCardTab reportCards={reportCard} />}
        {activeTab === 'AcademicHistory' && (
          <AcademicHistoryTab gradeHistory={gradeHistory} loading={historyLoading} error={historyError} />
        )}
        {activeTab === 'Courses' && <p className="text-text-muted text-sm py-4">Coming soon</p>}
        {activeTab === 'Schedule' && <p className="text-text-muted text-sm py-4">Coming soon</p>}
        {activeTab === 'Enroll' && <p className="text-text-muted text-sm py-4">Coming soon</p>}
      </div>
    </div>
  );
}
```

- [ ] **Step 7: Verify page compiles and all 5 existing tabs render correctly**

```bash
cd frontend && pnpm build 2>&1 | grep -E "error|Error" | head -20
```

Expected: no TypeScript errors.

- [ ] **Step 8: Commit**

```bash
git add frontend/src/app/(dashboard)/students/ \
        frontend/src/components/students/tabs/
git commit -m "refactor(students): decompose detail page into tab components"
```

---

### Task 9: EditStudentModal

**Files:**
- Create: `frontend/src/components/students/EditStudentModal.tsx`
- Modify: `frontend/src/app/(dashboard)/students/[id]/page.tsx`

- [ ] **Step 1: Create EditStudentModal**

Create `frontend/src/components/students/EditStudentModal.tsx`:

```tsx
'use client';
import { useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { Student } from '@/types/student';
import { updateStudent } from '@/lib/students.api';

interface EditStudentForm {
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  dateOfBirth?: string;
  gender?: 'Male' | 'Female' | 'Other';
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  nationality?: string;
  profilePictureUrl?: string;
  enrollmentDate: string;
  status: 'Active' | 'Inactive' | 'Graduated' | 'Transferred' | 'Dropped' | 'Suspended';
  bloodGroup?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelationship?: string;
  medicalConditions?: string;
  allergies?: string;
}

const schema = yup.object({
  firstName: yup.string().min(1).max(50).required(),
  lastName: yup.string().min(1).max(50).required(),
  phoneNumber: yup.string().optional(),
  dateOfBirth: yup.string().optional(),
  gender: yup.mixed<'Male' | 'Female' | 'Other'>().optional(),
  address: yup.string().optional(),
  city: yup.string().optional(),
  state: yup.string().optional(),
  postalCode: yup.string().optional(),
  country: yup.string().optional(),
  nationality: yup.string().optional(),
  profilePictureUrl: yup.string().optional(),
  enrollmentDate: yup.string().required(),
  status: yup.mixed<EditStudentForm['status']>().required(),
  bloodGroup: yup.string().optional(),
  emergencyContactName: yup.string().optional(),
  emergencyContactPhone: yup.string().optional(),
  emergencyContactRelationship: yup.string().optional(),
  medicalConditions: yup.string().optional(),
  allergies: yup.string().optional(),
});

interface Props {
  student: Student;
  onSuccess: (updated: Student) => void;
  onCancel: () => void;
}

function parseApiError(err: unknown): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const r = (err as { response?: { data?: { error?: string } } }).response;
    if (r?.data?.error) return r.data.error;
  }
  return 'Unknown error';
}

export function EditStudentModal({ student, onSuccess, onCancel }: Props) {
  const { t } = useTranslation('students');
  const [submitting, setSubmitting] = useState(false);

  const { register, handleSubmit, formState: { errors }, setError } = useForm<EditStudentForm>({
    resolver: yupResolver(schema) as unknown as Resolver<EditStudentForm>,
    defaultValues: {
      firstName: student.user.firstName,
      lastName: student.user.lastName,
      phoneNumber: student.user.phoneNumber ?? '',
      enrollmentDate: student.enrollmentDate.split('T')[0],
      status: student.status,
      bloodGroup: student.bloodGroup ?? '',
      emergencyContactName: student.emergencyContactName ?? '',
      emergencyContactPhone: student.emergencyContactPhone ?? '',
      emergencyContactRelationship: student.emergencyContactRelationship ?? '',
      medicalConditions: student.medicalConditions ?? '',
      allergies: student.allergies ?? '',
    },
  });

  const onSubmit = async (data: EditStudentForm) => {
    setSubmitting(true);
    try {
      const updated = await updateStudent(student.studentId, data);
      onSuccess(updated);
    } catch (err) {
      setError('root', { message: parseApiError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onCancel} />
      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">{t('editStudent')}</h2>
          <button type="button" onClick={onCancel} className="text-text-secondary hover:text-text-primary transition-colors">
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            {/* Username (read-only) */}
            <div>
              <p className="text-xs text-text-muted uppercase tracking-wider mb-1">{t('username')}</p>
              <code className="text-sm bg-bg-subtle px-3 py-1.5 rounded text-text-primary block">{student.user.username}</code>
            </div>

            {/* Personal */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">{t('form.firstName')}</label>
                <input {...register('firstName')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
                {errors.firstName && <p className="text-xs text-red-500 mt-1">{errors.firstName.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">{t('form.lastName')}</label>
                <input {...register('lastName')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
                {errors.lastName && <p className="text-xs text-red-500 mt-1">{errors.lastName.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">{t('form.phone')}</label>
                <input {...register('phoneNumber')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">{t('form.dateOfBirth')}</label>
                <input type="date" {...register('dateOfBirth')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">{t('enrollmentDate')}</label>
                <input type="date" {...register('enrollmentDate')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Status</label>
                <select {...register('status')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary">
                  {['Active','Inactive','Graduated','Transferred','Dropped','Suspended'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">{t('bloodGroup')}</label>
              <input {...register('bloodGroup')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">{t('emergencyContact')}</label>
                <input {...register('emergencyContactName')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">{t('emergencyPhone')}</label>
                <input {...register('emergencyContactPhone')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
            </div>

            {errors.root && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                <p className="text-sm text-red-700">{errors.root.message}</p>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 px-6 py-4 border-t border-border-subtle bg-bg-surface">
            <button type="button" onClick={onCancel} disabled={submitting}
              className="rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-primary hover:bg-bg-subtle disabled:opacity-40">
              {t('actions.cancel')}
            </button>
            <button type="submit" disabled={submitting}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60">
              {submitting ? '...' : t('actions.save', 'Save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Wire Edit button in page.tsx**

In `frontend/src/app/(dashboard)/students/[id]/page.tsx`:

1. Import `EditStudentModal`.
2. Add state: `const [showEdit, setShowEdit] = useState(false)`.
3. Replace the disabled Edit button with:

```tsx
<button type="button" onClick={() => setShowEdit(true)}
  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors">
  ✏️ {t('editStudent')}
</button>
```

4. Add modal below the tabs section:

```tsx
{showEdit && student && (
  <EditStudentModal
    student={student}
    onSuccess={(updated) => { setStudent(updated); setShowEdit(false); }}
    onCancel={() => setShowEdit(false)}
  />
)}
```

- [ ] **Step 3: Verify build**

```bash
cd frontend && pnpm build 2>&1 | grep -E "error|Error" | head -20
```

Expected: no TypeScript errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/students/EditStudentModal.tsx \
        frontend/src/app/(dashboard)/students/[id]/page.tsx
git commit -m "feat(students): add edit student modal"
```

---

### Task 10: ResetPasswordButton component

**Files:**
- Create: `frontend/src/components/students/ResetPasswordButton.tsx`
- Modify: `frontend/src/app/(dashboard)/students/[id]/page.tsx`
- Modify: `frontend/src/app/(dashboard)/teachers/[id]/page.tsx`

- [ ] **Step 1: Create ResetPasswordButton**

Create `frontend/src/components/students/ResetPasswordButton.tsx`:

```tsx
'use client';
import { useState } from 'react';
import { resetStudentPassword, resetTeacherPassword } from '@/lib/students.api';

interface Props {
  resourceType: 'student' | 'teacher';
  resourceId: number;
  labelReset: string;
  labelConfirmMessage: string;
}

export function ResetPasswordButton({ resourceType, resourceId, labelReset, labelConfirmMessage }: Props) {
  const [stage, setStage] = useState<'idle' | 'confirm' | 'loading' | 'done'>('idle');
  const [tempPassword, setTempPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    setStage('loading');
    setError('');
    try {
      const fn = resourceType === 'student' ? resetStudentPassword : resetTeacherPassword;
      const result = await fn(resourceId);
      setTempPassword(result.tempPassword);
      setStage('done');
    } catch {
      setError('Failed to reset password. Please try again.');
      setStage('idle');
    }
  };

  const handleCopy = async () => {
    try { await navigator.clipboard.writeText(tempPassword); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* noop */ }
  };

  if (stage === 'idle') {
    return (
      <button type="button" onClick={() => setStage('confirm')}
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors">
        🔑 {labelReset}
      </button>
    );
  }

  if (stage === 'confirm') {
    return (
      <div className="flex items-center gap-2">
        <span className="text-sm text-text-secondary">{labelConfirmMessage}</span>
        <button type="button" onClick={() => setStage('idle')}
          className="rounded-lg border border-border-subtle px-3 py-1.5 text-sm text-text-primary hover:bg-bg-subtle">
          Cancel
        </button>
        <button type="button" onClick={handleConfirm}
          className="rounded-lg bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700">
          Confirm
        </button>
      </div>
    );
  }

  if (stage === 'loading') {
    return <span className="text-sm text-text-muted">Resetting...</span>;
  }

  // done
  return (
    <div className="flex flex-col gap-2 max-w-sm">
      {error && <p className="text-sm text-red-500">{error}</p>}
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
        <p className="text-xs font-semibold text-amber-800">New temporary password — copy before closing:</p>
        <div className="flex items-center gap-2">
          <code className="flex-1 font-mono text-sm bg-white border border-amber-200 rounded px-2 py-1 text-amber-900">{tempPassword}</code>
          <button type="button" onClick={handleCopy}
            className="shrink-0 rounded bg-amber-600 px-2 py-1 text-xs text-white hover:bg-amber-700">
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
        <button type="button" onClick={() => setStage('idle')}
          className="text-xs text-amber-700 hover:underline">Dismiss</button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Wire into students detail page**

In `frontend/src/app/(dashboard)/students/[id]/page.tsx`:

1. Import `ResetPasswordButton`.
2. Replace the disabled Reset Password button with:

```tsx
<ResetPasswordButton
  resourceType="student"
  resourceId={student.studentId}
  labelReset={t('resetPassword')}
  labelConfirmMessage={t('resetPasswordConfirm')}
/>
```

- [ ] **Step 3: Wire into teachers detail page**

In `frontend/src/app/(dashboard)/teachers/[id]/page.tsx`, add the same `ResetPasswordButton` to the header card (import from `@/components/students/ResetPasswordButton`), using the teacher's `teacherId`, `resourceType="teacher"`, and `t('resetPassword')` / `t('resetPasswordConfirm')` from the `teachers` namespace.

- [ ] **Step 4: Verify build**

```bash
cd frontend && pnpm build 2>&1 | grep -E "error|Error" | head -20
```

Expected: no TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/students/ResetPasswordButton.tsx \
        frontend/src/app/(dashboard)/students/[id]/page.tsx \
        frontend/src/app/(dashboard)/teachers/[id]/page.tsx
git commit -m "feat(auth): add reset-password UI for students and teachers"
```

---

## Chunk 3: Enroll Tab + CoursesTable + Courses Tab

### Task 11: EnrollAcademicYearTab

**Files:**
- Create: `frontend/src/components/students/tabs/EnrollAcademicYearTab.tsx`
- Modify: `frontend/src/app/(dashboard)/students/[id]/page.tsx`

- [ ] **Step 1: Create the component**

Create `frontend/src/components/students/tabs/EnrollAcademicYearTab.tsx`:

```tsx
'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { getEnrollmentStatus, uploadFile, EnrollmentStatusResult } from '@/lib/students.api';

interface AcademicYear { academicYearId: number; yearName: string; isCurrent: boolean; }
interface GradeLevel { gradeLevelId: number; levelName: string; schoolLevel: { name: string }; }
interface Section { sectionId: number; sectionName: string; }

interface Props { studentId: number; }

export function EnrollAcademicYearTab({ studentId }: Props) {
  const { t } = useTranslation('students');

  const [years, setYears] = useState<AcademicYear[]>([]);
  const [gradeLevels, setGradeLevels] = useState<GradeLevel[]>([]);
  const [sections, setSections] = useState<Section[]>([]);

  const [selectedYear, setSelectedYear] = useState('');
  const [selectedGradeLevel, setSelectedGradeLevel] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofUrl, setProofUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [enrollmentStatus, setEnrollmentStatus] = useState<EnrollmentStatusResult | null | 'loading'>('loading');

  // Fetch academic years on mount
  useEffect(() => {
    apiClient.get<{ data: AcademicYear[] }>('/api/academic-years')
      .then((r) => setYears(r.data.data))
      .catch(() => {});
  }, []);

  // Check enrollment status when year changes
  useEffect(() => {
    if (!selectedYear) { setEnrollmentStatus(null); return; }
    setEnrollmentStatus('loading');
    getEnrollmentStatus(studentId, parseInt(selectedYear, 10))
      .then((s) => setEnrollmentStatus(s))
      .catch(() => setEnrollmentStatus(null));
  }, [selectedYear, studentId]);

  // Fetch grade levels when year changes
  useEffect(() => {
    if (!selectedYear) { setGradeLevels([]); setSelectedGradeLevel(''); return; }
    apiClient.get<{ data: GradeLevel[] }>(`/api/grade-levels?academicYearId=${selectedYear}`)
      .then((r) => setGradeLevels(r.data.data))
      .catch(() => {});
    setSelectedGradeLevel('');
    setSections([]);
    setSelectedSection('');
  }, [selectedYear]);

  // Fetch sections when grade level changes
  useEffect(() => {
    if (!selectedGradeLevel || !selectedYear) { setSections([]); setSelectedSection(''); return; }
    apiClient.get<{ data: Section[] }>(`/api/sections?gradeLevelId=${selectedGradeLevel}&academicYearId=${selectedYear}`)
      .then((r) => setSections(r.data.data))
      .catch(() => {});
    setSelectedSection('');
  }, [selectedGradeLevel, selectedYear]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofFile(file);
    setUploading(true);
    try {
      const result = await uploadFile(file);
      setProofUrl(result.url);
    } catch {
      setSubmitError('File upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedSection || !proofUrl) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      await apiClient.post('/api/grade-history', {
        studentId,
        sectionId: parseInt(selectedSection, 10),
        academicYearId: parseInt(selectedYear, 10),
        paymentProofUrl: proofUrl,
      });
      setSubmitSuccess(true);
      // Refresh enrollment status
      const status = await getEnrollmentStatus(studentId, parseInt(selectedYear, 10));
      setEnrollmentStatus(status);
    } catch {
      setSubmitError('Enrollment failed. The student may already be enrolled for this year.');
    } finally {
      setSubmitting(false);
    }
  };

  const isAlreadyEnrolled = enrollmentStatus !== 'loading' && enrollmentStatus !== null;

  return (
    <div className="max-w-lg space-y-5">
      <p className="text-sm text-text-muted">{t('enrollAcademicYear')}</p>

      {/* Academic Year */}
      <div>
        <label className="block text-xs font-medium text-text-secondary uppercase tracking-wider mb-1">Academic Year</label>
        <select value={selectedYear} onChange={(e) => { setSelectedYear(e.target.value); setSubmitSuccess(false); }}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary">
          <option value="">— Select year —</option>
          {years.map((y) => (
            <option key={y.academicYearId} value={y.academicYearId}>
              {y.yearName}{y.isCurrent ? ' (Current)' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Already enrolled — State B */}
      {selectedYear && enrollmentStatus === 'loading' && (
        <p className="text-sm text-text-muted">Checking enrollment status...</p>
      )}

      {selectedYear && isAlreadyEnrolled && enrollmentStatus && (
        <>
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-4 space-y-3">
            <p className="text-sm font-semibold text-blue-800">{t('alreadyEnrolled')}</p>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-text-muted uppercase">Grade Level</p>
                <p className="font-medium text-blue-900">{enrollmentStatus.gradeLevel}</p>
              </div>
              <div>
                <p className="text-xs text-text-muted uppercase">Section</p>
                <p className="font-medium text-blue-900">{enrollmentStatus.section}</p>
              </div>
              <div>
                <p className="text-xs text-text-muted uppercase">Status</p>
                <span className="inline-block bg-green-100 text-green-800 text-xs font-semibold px-2 py-0.5 rounded-full">
                  {enrollmentStatus.status}
                </span>
              </div>
              {enrollmentStatus.paymentProofUrl && (
                <div>
                  <p className="text-xs text-text-muted uppercase">{t('paymentProof')}</p>
                  <a href={enrollmentStatus.paymentProofUrl} target="_blank" rel="noreferrer"
                    className="text-sm text-primary-text underline">{t('viewProof')}</a>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-yellow-50 border border-yellow-200 p-4 flex gap-3">
            <span className="text-lg mt-0.5">⚠️</span>
            <div>
              <p className="text-sm font-semibold text-yellow-800">{t('reassignNote')}</p>
              <p className="text-xs text-yellow-700 mt-1">{t('reassignDesc')}</p>
              <Link href="/grade-levels"
                className="inline-block mt-2 text-xs font-semibold text-primary-text bg-primary-subtle px-3 py-1.5 rounded-lg">
                → {t('goToGradeLevels')}
              </Link>
            </div>
          </div>
        </>
      )}

      {/* Not enrolled — State A */}
      {selectedYear && enrollmentStatus === null && !submitSuccess && (
        <>
          <div>
            <label className="block text-xs font-medium text-text-secondary uppercase tracking-wider mb-1">Grade Level</label>
            <select value={selectedGradeLevel} onChange={(e) => setSelectedGradeLevel(e.target.value)}
              disabled={gradeLevels.length === 0}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50">
              <option value="">— Select grade level —</option>
              {gradeLevels.map((g) => (
                <option key={g.gradeLevelId} value={g.gradeLevelId}>
                  {g.levelName} — {g.schoolLevel.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-text-secondary uppercase tracking-wider mb-1">Section</label>
            <select value={selectedSection} onChange={(e) => setSelectedSection(e.target.value)}
              disabled={sections.length === 0}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50">
              <option value="">— Select section —</option>
              {sections.map((s) => (
                <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
              ))}
            </select>
          </div>

          {/* Payment proof upload */}
          <div>
            <label className="block text-xs font-medium text-text-secondary uppercase tracking-wider mb-1">{t('paymentProof')}</label>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-xl p-6 cursor-pointer bg-gray-50 hover:bg-gray-100 transition-colors">
              <span className="text-2xl mb-2">🖼️</span>
              <span className="text-sm text-text-primary font-medium">{t('uploadInstruction')}</span>
              <span className="text-xs text-text-muted mt-1">{t('uploadHint')}</span>
              <input type="file" className="hidden" accept=".jpg,.jpeg,.png,.pdf" onChange={handleFileChange} />
            </label>
            {proofFile && (
              <div className="mt-2 flex items-center gap-2 px-3 py-2 bg-green-50 border border-green-200 rounded-lg text-sm">
                <span>✅</span>
                <span className="flex-1 text-green-800 font-medium truncate">{proofFile.name}</span>
                {uploading && <span className="text-xs text-gray-500">Uploading...</span>}
                {!uploading && proofUrl && <span className="text-xs text-green-600">Uploaded</span>}
              </div>
            )}
          </div>

          {submitError && (
            <p className="text-sm text-red-600">{submitError}</p>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!selectedSection || !proofUrl || submitting || uploading}
            className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50 transition-colors">
            {submitting ? '...' : t('confirmEnrollment')}
          </button>
        </>
      )}

      {submitSuccess && (
        <div className="rounded-lg bg-green-50 border border-green-200 p-4">
          <p className="text-sm font-semibold text-green-800">Enrollment confirmed successfully.</p>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Wire into page.tsx**

In `frontend/src/app/(dashboard)/students/[id]/page.tsx`:

1. Import `EnrollAcademicYearTab`.
2. Replace the `Enroll` placeholder:

```tsx
{activeTab === 'Enroll' && <EnrollAcademicYearTab studentId={student.studentId} />}
```

- [ ] **Step 3: Verify build**

```bash
cd frontend && pnpm build 2>&1 | grep -E "error|Error" | head -20
```

Expected: no TypeScript errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/students/tabs/EnrollAcademicYearTab.tsx \
        frontend/src/app/(dashboard)/students/[id]/page.tsx
git commit -m "feat(students): add enroll in academic year tab"
```

---

### Task 12: CoursesTable shared component + student CoursesTab

**Files:**
- Create: `frontend/src/components/common/CoursesTable.tsx`
- Create: `frontend/src/components/students/tabs/CoursesTab.tsx`
- Create: `frontend/src/components/teachers/tabs/CoursesTab.tsx`
- Modify: `frontend/src/app/(dashboard)/students/[id]/page.tsx`
- Modify: `frontend/src/app/(dashboard)/teachers/[id]/page.tsx`

- [ ] **Step 1: Create CoursesTable**

Create `frontend/src/components/common/CoursesTable.tsx`:

```tsx
'use client';
import { EmptyState } from './EmptyState';

export interface CourseRow {
  courseId: number;
  courseName: string;
  courseCode: string;
  termName: string;
  isCurrentTerm: boolean;
  // student-only
  teacherName?: string;
  enrollmentStatus?: string;
  // teacher-only
  sectionLabel?: string;
  currentEnrollment?: number;
  maxCapacity?: number;
}

interface Props {
  rows: CourseRow[];
  variant: 'student' | 'teacher';
  subtitle?: string;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function CoursesTable({ rows, variant, subtitle, emptyTitle, emptyDescription }: Props) {
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle ?? 'No courses found'} description={emptyDescription ?? ''} />;
  }
  return (
    <div>
      {subtitle && <p className="text-xs text-text-muted mb-4">{subtitle}</p>}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-border-subtle">
          <thead className="bg-bg-subtle">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Course</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Term</th>
              {variant === 'student' && <>
                <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Teacher</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Status</th>
              </>}
              {variant === 'teacher' && <>
                <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Section</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Capacity</th>
              </>}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {rows.map((row) => (
              <tr key={`${row.courseId}-${row.termName}`} className="hover:bg-bg-subtle transition-colors">
                <td className="px-4 py-3">
                  <p className="text-sm font-medium text-text-primary">{row.courseName}</p>
                  <p className="text-xs text-text-muted">{row.courseCode}</p>
                </td>
                <td className="px-4 py-3">
                  {row.isCurrentTerm
                    ? <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">Current</span>
                    : <span className="text-sm text-text-secondary">{row.termName}</span>}
                </td>
                {variant === 'student' && <>
                  <td className="px-4 py-3 text-sm text-text-secondary">{row.teacherName ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                      {row.enrollmentStatus ?? '—'}
                    </span>
                  </td>
                </>}
                {variant === 'teacher' && <>
                  <td className="px-4 py-3 text-sm text-text-secondary">{row.sectionLabel ?? '—'}</td>
                  <td className="px-4 py-3 text-sm text-text-secondary">
                    {row.currentEnrollment != null
                      ? row.maxCapacity != null ? `${row.currentEnrollment} / ${row.maxCapacity}` : String(row.currentEnrollment)
                      : '—'}
                  </td>
                </>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create student CoursesTab**

First, extend `StudentEnrollment` in `frontend/src/types/student.ts` to include `isCurrent` on the term:

```ts
export interface StudentEnrollment {
  enrollmentId: number;
  status: string;
  enrollmentDate: string;
  class: {
    classId: number;
    className: string;
    course: { courseId: number; courseName: string; courseCode: string };  // ← add courseId
    term: { termName: string; isCurrent?: boolean };   // ← add isCurrent
    teacher?: { user: { firstName: string; lastName: string } };
  };
}
```

Then create `frontend/src/components/students/tabs/CoursesTab.tsx`:

```tsx
'use client';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { CoursesTable, CourseRow } from '@/components/common/CoursesTable';
import { Spinner } from '@/components/ui/Spinner';
import { StudentEnrollment } from '@/types/student';

export function StudentCoursesTab({ studentId }: { studentId: number }) {
  const { t } = useTranslation('students');
  const [rows, setRows] = useState<CourseRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get<{ data: StudentEnrollment[] }>(`/api/students/${studentId}/enrollments`)
      .then((res) => {
        const mapped: CourseRow[] = res.data.data.map((e) => ({
          courseId: e.class.course.courseId,
          courseName: e.class.course.courseName,
          courseCode: e.class.course.courseCode,
          termName: e.class.term.termName,
          isCurrentTerm: !!e.class.term.isCurrent,
          teacherName: e.class.teacher
            ? `${e.class.teacher.user.firstName} ${e.class.teacher.user.lastName}`
            : undefined,
          enrollmentStatus: e.status,
        }));
        setRows(mapped);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [studentId]);

  if (loading) return <div className="flex justify-center py-8"><Spinner size="md" /></div>;

  return (
    <CoursesTable
      rows={rows}
      variant="student"
      subtitle="Courses currently enrolled"
      emptyTitle={t('noCoursesTitle')}
      emptyDescription={t('noCoursesDescription')}
    />
  );
}
```

- [ ] **Step 3: Create teacher CoursesTab**

Create `frontend/src/components/teachers/tabs/CoursesTab.tsx`:

```tsx
'use client';
import { useTranslation } from 'react-i18next';
import { CoursesTable, CourseRow } from '@/components/common/CoursesTable';
import { TeacherClass } from '@/types/teacher';

interface Props { courses: TeacherClass[]; }

export function TeacherCoursesTab({ courses }: Props) {
  const { t } = useTranslation('teachers');
  const rows: CourseRow[] = courses.map((cls) => ({
    courseId: cls.classId,
    courseName: cls.course.courseName,
    courseCode: cls.course.courseCode,
    termName: cls.term.termName,
    isCurrentTerm: !!cls.term.isCurrent,
    sectionLabel: cls.section
      ? `${cls.section.gradeLevel.levelName} – ${cls.section.sectionName}`
      : undefined,
    currentEnrollment: cls.currentEnrollment ?? undefined,
    maxCapacity: cls.maxCapacity ?? undefined,
  }));
  return (
    <CoursesTable
      rows={rows}
      variant="teacher"
      subtitle={t('coursesSubtitle')}
      emptyTitle={t('noCoursesTitle')}
      emptyDescription={t('noCoursesDescription')}
    />
  );
}
```

- [ ] **Step 4: Wire student CoursesTab into page.tsx**

In `frontend/src/app/(dashboard)/students/[id]/page.tsx`:

1. Import `StudentCoursesTab`.
2. Replace `Courses` placeholder:

```tsx
{activeTab === 'Courses' && <StudentCoursesTab studentId={student.studentId} />}
```

- [ ] **Step 5: Wire teacher CoursesTab into teachers page.tsx**

In `frontend/src/app/(dashboard)/teachers/[id]/page.tsx`:

1. Import `TeacherCoursesTab`.
2. Replace the inline courses table in the `Courses` tab with:

```tsx
{activeTab === 'Courses' && <TeacherCoursesTab courses={courses} />}
```

- [ ] **Step 6: Verify build**

```bash
cd frontend && pnpm build 2>&1 | grep -E "error|Error" | head -20
```

Expected: no TypeScript errors.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/components/common/CoursesTable.tsx \
        frontend/src/components/students/tabs/CoursesTab.tsx \
        frontend/src/components/teachers/tabs/CoursesTab.tsx \
        frontend/src/app/(dashboard)/students/[id]/page.tsx \
        frontend/src/app/(dashboard)/teachers/[id]/page.tsx
git commit -m "feat(courses): add shared CoursesTable and wire student/teacher courses tabs"
```

---

## Chunk 4: SchoolCalendar Component

### Task 13: SchoolCalendar — month view

**Files:**
- Create: `frontend/src/components/common/SchoolCalendar.tsx`

- [ ] **Step 1: Create the component with month view**

Create `frontend/src/components/common/SchoolCalendar.tsx`:

```tsx
'use client';
import { useState, useMemo, Fragment } from 'react';
import {
  startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays,
  addMonths, subMonths, format, isSameMonth, isToday,
} from 'date-fns';

export interface CalendarEvent {
  id: string | number;
  title: string;
  date: string;        // ISO YYYY-MM-DD
  startTime?: string;  // HH:MM
  endTime?: string;
  type: 'class' | 'event' | 'assignment';
}

type View = 'month' | 'week' | 'day';

interface Props {
  events: CalendarEvent[];
  defaultView?: View;
}

const TYPE_COLORS: Record<CalendarEvent['type'], { bg: string; text: string }> = {
  class:      { bg: 'bg-blue-100',  text: 'text-blue-800' },
  event:      { bg: 'bg-yellow-100', text: 'text-yellow-800' },
  assignment: { bg: 'bg-pink-100',  text: 'text-pink-800' },
};

function EventPill({ event }: { event: CalendarEvent }) {
  const c = TYPE_COLORS[event.type];
  return (
    <div className={`${c.bg} ${c.text} rounded px-1 py-0.5 text-[10px] leading-tight truncate`}
      title={event.title}>
      {event.startTime ? `${event.startTime} ` : ''}{event.title}
    </div>
  );
}

function MonthView({ current, events }: { current: Date; events: CalendarEvent[] }) {
  const monthStart = startOfMonth(current);
  const monthEnd = endOfMonth(current);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days: Date[] = [];
  let d = calStart;
  while (d <= calEnd) { days.push(d); d = addDays(d, 1); }

  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    events.forEach((e) => {
      if (!map[e.date]) map[e.date] = [];
      map[e.date].push(e);
    });
    return map;
  }, [events]);

  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <div className="border border-border-subtle rounded-lg overflow-hidden">
      {/* Day headers */}
      <div className="grid grid-cols-7 bg-bg-subtle border-b border-border-subtle">
        {weekDays.map((d) => (
          <div key={d} className="px-2 py-2 text-center text-xs font-semibold text-text-muted">{d}</div>
        ))}
      </div>
      {/* Day cells */}
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const key = format(day, 'yyyy-MM-dd');
          const dayEvents = eventsByDate[key] ?? [];
          const overflow = dayEvents.length > 2;
          const inMonth = isSameMonth(day, current);
          const today = isToday(day);
          return (
            <div key={key}
              className={`min-h-[72px] p-1 border border-border-subtle/50 ${!inMonth ? 'bg-bg-subtle/60' : ''} ${today ? 'bg-primary-subtle/20' : ''}`}>
              <div className="flex justify-start mb-0.5">
                <span className={`text-xs w-5 h-5 flex items-center justify-center rounded-full font-medium
                  ${today ? 'bg-primary text-white' : inMonth ? 'text-text-primary' : 'text-text-muted'}`}>
                  {format(day, 'd')}
                </span>
              </div>
              <div className="space-y-0.5">
                {dayEvents.slice(0, 2).map((e) => <EventPill key={e.id} event={e} />)}
                {overflow && (
                  <p className="text-[10px] text-text-muted pl-1">+{dayEvents.length - 2} more</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const HOURS = Array.from({ length: 11 }, (_, i) => i + 8); // 08:00–18:00

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m ?? 0);
}

function WeekView({ current, events }: { current: Date; events: CalendarEvent[] }) {
  const weekStart = startOfWeek(current, { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <div className="border border-border-subtle rounded-lg overflow-auto">
      <div className="grid" style={{ gridTemplateColumns: '48px repeat(7, 1fr)' }}>
        {/* Header row */}
        <div className="bg-bg-subtle border-b border-border-subtle" />
        {days.map((d) => (
          <div key={d.toISOString()} className={`bg-bg-subtle border-b border-l border-border-subtle px-1 py-2 text-center text-xs font-medium ${isToday(d) ? 'text-primary-text font-bold' : 'text-text-muted'}`}>
            <div>{format(d, 'EEE')}</div>
            <div className={`text-sm mt-0.5 ${isToday(d) ? 'bg-primary text-white rounded-full w-6 h-6 flex items-center justify-center mx-auto' : ''}`}>
              {format(d, 'd')}
            </div>
          </div>
        ))}
        {/* Hour rows */}
        {HOURS.map((hour) => (
          <Fragment key={`row-${hour}`}>
            <div className="border-b border-border-subtle/50 px-1 py-1 text-right text-[10px] text-text-muted leading-none pt-1">
              {hour}:00
            </div>
            {days.map((d) => {
              const dayKey = format(d, 'yyyy-MM-dd');
              const slotEvents = events.filter((e) => {
                if (e.date !== dayKey || !e.startTime) return false;
                const start = timeToMinutes(e.startTime);
                return start >= hour * 60 && start < (hour + 1) * 60;
              });
              return (
                <div key={`${d.toISOString()}-${hour}`}
                  className="border-b border-l border-border-subtle/50 min-h-[40px] relative p-0.5">
                  {slotEvents.map((e, i) => {
                    const c = TYPE_COLORS[e.type];
                    const width = slotEvents.length > 1 ? `${100 / slotEvents.length}%` : '100%';
                    const left = slotEvents.length > 1 ? `${(i / slotEvents.length) * 100}%` : '0';
                    return (
                      <div key={e.id} className={`absolute top-0.5 bottom-0.5 ${c.bg} ${c.text} rounded text-[10px] px-0.5 truncate`}
                        style={{ left, width }} title={e.title}>
                        {e.startTime} {e.title}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

function DayView({ current, events }: { current: Date; events: CalendarEvent[] }) {
  const dayKey = format(current, 'yyyy-MM-dd');
  const dayEvents = events.filter((e) => e.date === dayKey);

  return (
    <div className="border border-border-subtle rounded-lg overflow-auto">
      <div className="grid" style={{ gridTemplateColumns: '48px 1fr' }}>
        <div className="bg-bg-subtle border-b border-border-subtle" />
        <div className={`bg-bg-subtle border-b border-l border-border-subtle px-2 py-2 text-center text-sm font-medium ${isToday(current) ? 'text-primary-text font-bold' : 'text-text-muted'}`}>
          {format(current, 'EEEE, MMMM d')}
        </div>
        {HOURS.map((hour) => {
          const slotEvents = dayEvents.filter((e) => {
            if (!e.startTime) return false;
            return timeToMinutes(e.startTime) >= hour * 60 && timeToMinutes(e.startTime) < (hour + 1) * 60;
          });
          return (
            <Fragment key={`row-${hour}`}>
              <div className="border-b border-border-subtle/50 px-1 text-right text-[10px] text-text-muted pt-1">{hour}:00</div>
              <div className="border-b border-l border-border-subtle/50 min-h-[48px] relative p-1 space-y-0.5">
                {slotEvents.map((e) => {
                  const c = TYPE_COLORS[e.type];
                  return (
                    <div key={e.id} className={`${c.bg} ${c.text} rounded px-2 py-1 text-xs`}>
                      <span className="font-medium">{e.startTime}{e.endTime ? `–${e.endTime}` : ''}</span> {e.title}
                    </div>
                  );
                })}
              </div>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

export function SchoolCalendar({ events, defaultView = 'month' }: Props) {
  const [view, setView] = useState<View>(defaultView);
  const [current, setCurrent] = useState(new Date());

  const navigate = (dir: 1 | -1) => {
    if (view === 'month') setCurrent((c) => (dir === 1 ? addMonths(c, 1) : subMonths(c, 1)));
    else if (view === 'week') setCurrent((c) => addDays(c, dir * 7));
    else setCurrent((c) => addDays(c, dir));
  };

  const title = view === 'month'
    ? format(current, 'MMMM yyyy')
    : view === 'week'
    ? `${format(startOfWeek(current, { weekStartsOn: 1 }), 'MMM d')} – ${format(endOfWeek(current, { weekStartsOn: 1 }), 'MMM d, yyyy')}`
    : format(current, 'EEEE, MMMM d, yyyy');

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex items-center justify-between">
        <div className="flex gap-0.5 bg-bg-subtle p-0.5 rounded-lg border border-border-subtle">
          {(['month', 'week', 'day'] as View[]).map((v) => (
            <button key={v} type="button" onClick={() => setView(v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors capitalize
                ${view === v ? 'bg-white shadow-sm text-text-primary' : 'text-text-muted hover:text-text-secondary'}`}>
              {v}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(-1)}
            className="border border-border-subtle rounded-lg p-1.5 hover:bg-bg-subtle text-sm">‹</button>
          <span className="text-sm font-semibold text-text-primary min-w-[160px] text-center">{title}</span>
          <button type="button" onClick={() => navigate(1)}
            className="border border-border-subtle rounded-lg p-1.5 hover:bg-bg-subtle text-sm">›</button>
        </div>
        <button type="button" onClick={() => setCurrent(new Date())}
          className="bg-primary text-white rounded-lg px-3 py-1.5 text-xs font-medium hover:bg-primary-hover">
          Today
        </button>
      </div>

      {view === 'month' && <MonthView current={current} events={events} />}
      {view === 'week' && <WeekView current={current} events={events} />}
      {view === 'day' && <DayView current={current} events={events} />}

      {/* Legend */}
      <div className="flex gap-4 flex-wrap">
        <span className="flex items-center gap-1.5 text-xs text-text-muted">
          <span className="w-3 h-3 rounded bg-blue-100 inline-block" />Class
        </span>
        <span className="flex items-center gap-1.5 text-xs text-text-muted">
          <span className="w-3 h-3 rounded bg-yellow-100 inline-block" />Event
        </span>
        <span className="flex items-center gap-1.5 text-xs text-text-muted opacity-50">
          <span className="w-3 h-3 rounded bg-pink-100 inline-block" />Assignment (future)
        </span>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

```bash
cd frontend && pnpm build 2>&1 | grep -E "error|Error" | head -20
```

Expected: no TypeScript errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/common/SchoolCalendar.tsx
git commit -m "feat(calendar): add reusable SchoolCalendar with month/week/day views"
```

---

### Task 14: ScheduleTab — wire calendar to student data

**Files:**
- Create: `frontend/src/components/students/tabs/ScheduleTab.tsx`
- Modify: `frontend/src/app/(dashboard)/students/[id]/page.tsx`

- [ ] **Step 1: Create ScheduleTab**

Create `frontend/src/components/students/tabs/ScheduleTab.tsx`:

```tsx
'use client';
import { useEffect, useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import apiClient from '@/lib/axios';
import { SchoolCalendar, CalendarEvent } from '@/components/common/SchoolCalendar';
import { Spinner } from '@/components/ui/Spinner';

interface ClassEntry {
  classId: number;
  className: string;
  scheduleDays: string | null;
  startTime: string | null;
  endTime: string | null;
  term: { startDate: string; endDate: string };
  course: { courseName: string };
}

interface SchoolEvent {
  eventId: number;
  title: string;
  startDate: string;
  endDate: string;
  isAllDay: boolean;
}

const DAY_MAP: Record<string, number> = {
  Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 0,
};

function expandClassToEvents(cls: ClassEntry): CalendarEvent[] {
  if (!cls.scheduleDays || !cls.startTime) return [];
  const days = cls.scheduleDays.split(',').map((d) => d.trim());
  const termStart = parseISO(cls.term.startDate);
  const termEnd = parseISO(cls.term.endDate);
  const events: CalendarEvent[] = [];
  let d = termStart;
  while (d <= termEnd) {
    const dow = d.getDay(); // 0=Sun
    if (days.some((label) => DAY_MAP[label] === dow)) {
      events.push({
        id: `class-${cls.classId}-${format(d, 'yyyy-MM-dd')}`,
        title: cls.course.courseName,
        date: format(d, 'yyyy-MM-dd'),
        startTime: cls.startTime,
        endTime: cls.endTime ?? undefined,
        type: 'class',
      });
    }
    d = addDays(d, 1);
  }
  return events;
}

export function StudentScheduleTab({ studentId }: { studentId: number }) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiClient.get<{ data: ClassEntry[] }>(`/api/students/${studentId}/enrollments`),
      apiClient.get<{ data: SchoolEvent[] }>('/api/calendar'),
    ])
      .then(([enrollRes, eventsRes]) => {
        const classEvents: CalendarEvent[] = (enrollRes.data.data as unknown as { class: ClassEntry }[])
          .flatMap((e) => expandClassToEvents(e.class));

        const schoolEvents: CalendarEvent[] = eventsRes.data.data.map((ev) => ({
          id: `event-${ev.eventId}`,
          title: ev.title,
          date: format(parseISO(ev.startDate), 'yyyy-MM-dd'),
          type: 'event' as const,
        }));

        setEvents([...classEvents, ...schoolEvents]);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [studentId]);

  if (loading) return <div className="flex justify-center py-8"><Spinner size="md" /></div>;

  return <SchoolCalendar events={events} defaultView="month" />;
}
```

- [ ] **Step 2: Wire into page.tsx**

In `frontend/src/app/(dashboard)/students/[id]/page.tsx`:

1. Import `StudentScheduleTab`.
2. Replace `Schedule` placeholder:

```tsx
{activeTab === 'Schedule' && <StudentScheduleTab studentId={student.studentId} />}
```

- [ ] **Step 3: Verify build**

```bash
cd frontend && pnpm build 2>&1 | grep -E "error|Error" | head -20
```

Expected: no TypeScript errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/students/tabs/ScheduleTab.tsx \
        frontend/src/app/(dashboard)/students/[id]/page.tsx
git commit -m "feat(students): wire schedule tab with SchoolCalendar"
```

---

## Chunk 5: Final Validation

### Task 15: Run full smoke tests

- [ ] **Step 1: Run backend tests**

```bash
cd backend && npx jest --no-coverage 2>&1 | tail -20
```

Expected: all PASS, no failures.

- [ ] **Step 2: Run frontend build**

```bash
cd frontend && pnpm build 2>&1 | tail -20
```

Expected: compiled successfully, no TypeScript errors.

- [ ] **Step 3: Manual smoke test checklist**

Start the app: `cd /path/to/project && pnpm dev` (from repo root).

- [ ] Student list page renders with search, status filter, pagination
- [ ] AddStudentModal 5-step wizard completes; success screen shows username + temp password with copy button
- [ ] Student detail page loads all 8 tabs without console errors
- [ ] Edit modal opens pre-populated; username shown read-only; saving updates the page
- [ ] Reset Password button: confirm → shows temp password → copy works → dismiss resets state
- [ ] Enroll tab: selecting a year already enrolled → State B (read-only) with Grade Levels link
- [ ] Enroll tab: selecting a year NOT enrolled → State A (form); file upload works; confirm submits
- [ ] Courses tab: shows enrolled courses; empty state for student with no enrollments
- [ ] Schedule tab: loads calendar; month/week/day toggle works; Today button recenters
- [ ] Teachers detail page: Courses tab uses CoursesTable; Reset Password button works
- [ ] Translations: switch locale to `fr` — all new tab labels and form strings render

- [ ] **Step 4: Commit final state**

```bash
git add \
  backend/prisma/schema.prisma backend/prisma/migrations/ \
  backend/src/__tests__/studentGradeHistory.test.ts \
  backend/src/__tests__/upload.test.ts \
  backend/src/__tests__/student.test.ts \
  backend/src/__tests__/teacher.test.ts \
  backend/src/controllers/student.controller.ts \
  backend/src/controllers/teacher.controller.ts \
  backend/src/controllers/studentGradeHistory.controller.ts \
  backend/src/routes/student.routes.ts \
  backend/src/routes/teacher.routes.ts \
  backend/src/routes/upload.routes.ts \
  backend/src/services/studentGradeHistory.service.ts \
  backend/src/services/upload.service.ts \
  backend/src/utils/generateTempPassword.ts \
  frontend/src/app/\(dashboard\)/students/\[id\]/page.tsx \
  frontend/src/app/\(dashboard\)/teachers/\[id\]/page.tsx \
  frontend/src/components/students/EditStudentModal.tsx \
  frontend/src/components/students/ResetPasswordButton.tsx \
  frontend/src/components/students/tabs/OverviewTab.tsx \
  frontend/src/components/students/tabs/EnrollAcademicYearTab.tsx \
  frontend/src/components/students/tabs/CoursesTab.tsx \
  frontend/src/components/students/tabs/ScheduleTab.tsx \
  frontend/src/components/teachers/tabs/CoursesTab.tsx \
  frontend/src/components/common/CoursesTable.tsx \
  frontend/src/components/common/SchoolCalendar.tsx \
  frontend/src/lib/students.api.ts \
  frontend/src/locales/en/students.json \
  frontend/src/locales/fr/students.json \
  frontend/src/locales/es/students.json \
  frontend/src/locales/en/teachers.json \
  frontend/src/locales/fr/teachers.json \
  frontend/src/locales/es/teachers.json \
  frontend/src/types/student.ts
git commit -m "chore: students module complete — all smoke tests passing"
```
