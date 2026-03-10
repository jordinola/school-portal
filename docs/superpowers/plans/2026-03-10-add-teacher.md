# Add Teacher Feature — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable administrators to create new teachers through a 2-step modal form with auto-generated employee number (`TCH-YYYY-NNNN`) and one-time temp password display.

**Architecture:** Backend-first — add Zod validation and auto-generate employee number in the service layer; then build the frontend modal mirroring the existing `AddStudentModal` pattern; finish with i18n expansion across all three locales.

**Tech Stack:** Express 5, Prisma 7, Zod, Next.js 16 App Router, React Hook Form, Yup, react-i18next, Tailwind CSS v4, Jest (backend tests)

---

## File Map

**Create:**
- `backend/src/validators/teacher.validator.ts` — Zod schema for POST /api/teachers
- `backend/src/services/teacherNumber.service.ts` — `generateEmployeeNumber()` (mirrors `studentNumber.service.ts`)
- `backend/src/__tests__/teacher.test.ts` — service unit tests
- `frontend/src/lib/teachers.api.ts` — `createTeacher()` API function
- `frontend/src/components/teachers/AddTeacherModal.tsx` — modal shell with step state
- `frontend/src/components/teachers/steps/PersonalInfoStep.tsx` — Step 1
- `frontend/src/components/teachers/steps/ProfessionalInfoStep.tsx` — Step 2
- `frontend/src/components/teachers/steps/ReviewStep.tsx` — Step 3 (summary + submit)

**Modify:**
- `backend/src/services/teacher.service.ts` — auto-generate employee number + temp password in `create()`; update `CreateTeacherInput` interface
- `backend/src/controllers/teacher.controller.ts` — wire Zod validator into `create()`
- `frontend/src/types/teacher.ts` — add `CreateTeacherPayload`, `AddTeacherResponse`
- `frontend/src/app/(dashboard)/teachers/page.tsx` — wire "Add Teacher" button
- `frontend/public/locales/en/teachers.json` — expand with form strings
- `frontend/public/locales/es/teachers.json` — expand with form strings (Spanish)
- `frontend/public/locales/fr/teachers.json` — expand with form strings (French)

---

## Chunk 1: Backend

### Task 1: Employee number generator

**Files:**
- Create: `backend/src/services/teacherNumber.service.ts`
- Modify: `backend/src/__tests__/teacher.test.ts` (create file)

- [ ] **Step 1: Write the failing tests**

Create `backend/src/__tests__/teacher.test.ts`:

```typescript
/**
 * Teacher service unit tests.
 * Prisma is mocked globally via setup.ts.
 */
import { prisma } from '../lib/prisma';
import { generateEmployeeNumber } from '../services/teacherNumber.service';

describe('generateEmployeeNumber', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return TCH-{year}-0001 when no teachers exist for the current year', async () => {
    (prisma.teacher.findFirst as jest.Mock).mockResolvedValue(null);

    const result = await generateEmployeeNumber();
    const year = new Date().getFullYear();

    expect(result).toBe(`TCH-${year}-0001`);
  });

  it('should increment the sequence from the last existing number', async () => {
    const year = new Date().getFullYear();
    (prisma.teacher.findFirst as jest.Mock).mockResolvedValue({
      employeeNumber: `TCH-${year}-0007`,
    });

    const result = await generateEmployeeNumber();

    expect(result).toBe(`TCH-${year}-0008`);
  });

  it('should zero-pad the sequence to 4 digits', async () => {
    const year = new Date().getFullYear();
    (prisma.teacher.findFirst as jest.Mock).mockResolvedValue({
      employeeNumber: `TCH-${year}-0099`,
    });

    const result = await generateEmployeeNumber();

    expect(result).toBe(`TCH-${year}-0100`);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd backend && pnpm test -- --testPathPattern="teacher.test" --verbose
```

Expected: FAIL with `Cannot find module '../services/teacherNumber.service'`

- [ ] **Step 3: Create `teacherNumber.service.ts`**

```typescript
import { prisma } from '../lib/prisma';

/**
 * Generates a unique employee number in the format TCH-YYYY-NNNN.
 * Queries the DB to find the highest existing number for the current year
 * and increments it.
 */
export async function generateEmployeeNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `TCH-${year}-`;

  const last = await prisma.teacher.findFirst({
    where: { employeeNumber: { startsWith: prefix } },
    orderBy: { employeeNumber: 'desc' },
    select: { employeeNumber: true },
  });

  let seq = 1;
  if (last) {
    const parts = last.employeeNumber.split('-');
    seq = parseInt(parts[2] ?? '0', 10) + 1;
  }

  return `${prefix}${String(seq).padStart(4, '0')}`;
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd backend && pnpm test -- --testPathPattern="teacher.test" --verbose
```

Expected: 3 tests PASS

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/teacherNumber.service.ts backend/src/__tests__/teacher.test.ts
git commit -m "feat: add teacher employee number generator (TCH-YYYY-NNNN)"
```

---

### Task 2: Zod validator

**Files:**
- Create: `backend/src/validators/teacher.validator.ts`

- [ ] **Step 1: Create the validator**

```typescript
import { z } from 'zod';

export const createTeacherSchema = z.object({
  // --- Personal ---
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
  email: z.string().email(),
  phoneNumber: z
    .string()
    .regex(/^\+?[\d\s\-().]{7,20}$/, 'Invalid phone number')
    .optional()
    .or(z.literal('')),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be ISO date YYYY-MM-DD')
    .optional()
    .or(z.literal('')),
  gender: z.enum(['Male', 'Female', 'Other']).optional(),
  address: z.string().max(500).optional(),
  city: z.string().max(50).optional(),
  state: z.string().max(50).optional(),
  postalCode: z.string().max(10).optional(),
  country: z.string().max(50).optional(),
  nationality: z.string().max(50).optional(),

  // --- Professional ---
  department: z.string().max(100).optional(),
  specialization: z.string().max(100).optional(),
  qualification: z.string().max(200).optional(),
  yearsOfExperience: z.number().int().min(0).max(60).optional(),
  employmentType: z.enum(['FullTime', 'PartTime', 'Contract']),
  hireDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be ISO date YYYY-MM-DD'),
  status: z.enum(['Active', 'OnLeave', 'Resigned', 'Retired']).default('Active'),
});

export type CreateTeacherBody = z.infer<typeof createTeacherSchema>;
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/validators/teacher.validator.ts
git commit -m "feat: add Zod validation schema for teacher creation"
```

---

### Task 3: Update service — auto-generate employee number and temp password

**Files:**
- Modify: `backend/src/services/teacher.service.ts`
- Modify: `backend/src/__tests__/teacher.test.ts`

- [ ] **Step 1: Add service-level tests for `create()`**

First, add these lines **at the very top** of `backend/src/__tests__/teacher.test.ts` (before the existing `generateEmployeeNumber` imports):

```typescript
import * as teacherService from '../services/teacher.service';
import * as teacherNumberService from '../services/teacherNumber.service';

jest.mock('../services/teacherNumber.service');
```

Then **append** the following describe block at the bottom of the file:

describe('Teacher Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const validInput = {
      firstName: 'Jane',
      lastName: 'Smith',
      email: 'jane.smith@school.com',
      employmentType: 'FullTime' as const,
      hireDate: '2026-01-15',
      status: 'Active' as const,
    };

    it('should throw if a user with the same email already exists', async () => {
      (prisma.user.findFirst as jest.Mock).mockResolvedValue({ userId: 99 });

      await expect(teacherService.create(validInput)).rejects.toThrow(
        'Username or email already exists'
      );
    });

    it('should throw if the Teacher role is not found', async () => {
      (prisma.user.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.role.findUnique as jest.Mock).mockResolvedValue(null);
      (teacherNumberService.generateEmployeeNumber as jest.Mock).mockResolvedValue('TCH-2026-0001');

      await expect(teacherService.create(validInput)).rejects.toThrow('Teacher role not found');
    });

    it('should create user and teacher atomically and return tempPassword', async () => {
      (prisma.user.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.role.findUnique as jest.Mock).mockResolvedValue({ roleId: 3 });
      (teacherNumberService.generateEmployeeNumber as jest.Mock).mockResolvedValue('TCH-2026-0001');

      const mockUser = { userId: 10, username: 'jane.smith', email: 'jane.smith@school.com', firstName: 'Jane', lastName: 'Smith' };
      const mockTeacher = { teacherId: 1, employeeNumber: 'TCH-2026-0001', user: mockUser };

      (prisma.$transaction as jest.Mock).mockImplementation(async (fn) =>
        fn({
          user: { create: jest.fn().mockResolvedValue(mockUser) },
          teacher: { create: jest.fn().mockResolvedValue(mockTeacher) },
        })
      );

      const result = await teacherService.create(validInput);

      expect(result.teacher.employeeNumber).toBe('TCH-2026-0001');
      expect(result.tempPassword).toBeDefined();
      expect(typeof result.tempPassword).toBe('string');
      expect(result.tempPassword.length).toBeGreaterThan(8);
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd backend && pnpm test -- --testPathPattern="teacher.test" --verbose
```

Expected: FAIL — `create` tests fail because the service doesn't return `tempPassword` yet

- [ ] **Step 3: Update `teacher.service.ts`**

Replace the `CreateTeacherInput` interface and `create()` function. The key changes:
- Remove `employeeNumber`, `username`, `password` from the input (all auto-generated)
- Add all personal/professional fields from the Zod schema
- Auto-generate employee number via `generateEmployeeNumber()`
- Auto-generate temp password via `generateTempPassword()`
- Return `{ teacher, user, tempPassword }`

Replace the top of the file:

```typescript
import { prisma } from '../lib/prisma';
import { hashPassword } from '../utils/hash';
import { generateTempPassword } from '../utils/tempPassword';
import { generateEmployeeNumber } from './teacherNumber.service';

export interface CreateTeacherInput {
  // Personal
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  dateOfBirth?: string;
  gender?: 'Male' | 'Female' | 'Other';
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  nationality?: string;
  // Professional
  department?: string;
  specialization?: string;
  qualification?: string;
  yearsOfExperience?: number;
  employmentType: 'FullTime' | 'PartTime' | 'Contract';
  hireDate: string;
  status?: 'Active' | 'OnLeave' | 'Resigned' | 'Retired';
}
```

Replace the `create()` function:

```typescript
export async function create(input: CreateTeacherInput) {
  // 1. Check for duplicate email
  const existingUser = await prisma.user.findFirst({
    where: { email: input.email },
  });
  if (existingUser) throw new Error('Username or email already exists');

  // 2. Resolve Teacher role
  const teacherRole = await prisma.role.findUnique({ where: { roleName: 'Teacher' } });
  if (!teacherRole) throw new Error('Teacher role not found');

  // 3. Auto-generate employee number
  const employeeNumber = await generateEmployeeNumber();

  // 4. Auto-generate temp password and hash it
  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);

  // 5. Derive username from email prefix (lowercase, alphanumeric only)
  const baseUsername = input.email.split('@')[0]?.toLowerCase().replace(/[^a-z0-9]/g, '') ?? 'teacher';
  const existingUsername = await prisma.user.findUnique({ where: { username: baseUsername } });
  const finalUsername = existingUsername
    ? `${baseUsername}${Date.now().toString().slice(-4)}`
    : baseUsername;

  // 6. Create User + Teacher atomically
  const teacher = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        username: finalUsername,
        email: input.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        phoneNumber: input.phoneNumber,
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
        gender: input.gender as 'Male' | 'Female' | 'Other' | undefined,
        address: input.address,
        city: input.city,
        state: input.state,
        postalCode: input.postalCode,
        country: input.country,
        nationality: input.nationality,
        roles: { create: [{ roleId: teacherRole.roleId }] },
      },
    });

    return tx.teacher.create({
      data: {
        userId: user.userId,
        employeeNumber,
        hireDate: new Date(input.hireDate),
        department: input.department,
        specialization: input.specialization,
        qualification: input.qualification,
        yearsOfExperience: input.yearsOfExperience,
        employmentType: input.employmentType as 'FullTime' | 'PartTime' | 'Contract',
        status: (input.status ?? 'Active') as 'Active' | 'OnLeave' | 'Resigned' | 'Retired',
      },
      include: { user: true },
    });
  });

  return {
    teacher,
    user: {
      userId: teacher.user.userId,
      username: finalUsername,
      email: input.email,
      firstName: input.firstName,
      lastName: input.lastName,
    },
    tempPassword, // plaintext — returned once, never stored again
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd backend && pnpm test -- --testPathPattern="teacher.test" --verbose
```

Expected: all tests PASS (including the 3 `generateEmployeeNumber` tests)

- [ ] **Step 5: Run full type-check**

```bash
cd backend && pnpm exec tsc --noEmit
```

Expected: no errors

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/teacher.service.ts backend/src/__tests__/teacher.test.ts
git commit -m "feat: auto-generate employee number and temp password in teacher service"
```

---

### Task 4: Wire validator into controller

**Files:**
- Modify: `backend/src/controllers/teacher.controller.ts`

- [ ] **Step 1: Update the `create` handler**

Replace the current `create` function:

```typescript
import { createTeacherSchema } from '../validators/teacher.validator';

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parseResult = createTeacherSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({ error: 'Validation failed', details: parseResult.error.flatten() });
      return;
    }
    const result = await teacherService.create(parseResult.data);
    res.status(201).json({ data: result });
  } catch (error: unknown) {
    if (error instanceof Error && error.message.includes('already exists')) {
      res.status(409).json({ error: error.message });
      return;
    }
    next(error);
  }
}
```

- [ ] **Step 2: Run type-check**

```bash
cd backend && pnpm exec tsc --noEmit
```

Expected: no errors

- [ ] **Step 3: Run all backend tests**

```bash
cd backend && pnpm test --verbose
```

Expected: all tests PASS

- [ ] **Step 4: Commit**

```bash
git add backend/src/controllers/teacher.controller.ts
git commit -m "feat: wire Zod validation into teacher create controller"
```

---

## Chunk 2: Frontend

### Task 5: Types and API client

**Files:**
- Modify: `frontend/src/types/teacher.ts`
- Create: `frontend/src/lib/teachers.api.ts`

- [ ] **Step 1: Add new types to `teacher.ts`**

Append to `frontend/src/types/teacher.ts`:

```typescript
export interface CreateTeacherPayload {
  // Personal
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  dateOfBirth?: string;
  gender?: 'Male' | 'Female' | 'Other';
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  nationality?: string;
  // Professional
  department?: string;
  specialization?: string;
  qualification?: string;
  yearsOfExperience?: number;
  employmentType: 'FullTime' | 'PartTime' | 'Contract';
  hireDate: string;
  status: 'Active' | 'OnLeave' | 'Resigned' | 'Retired';
}

export interface AddTeacherResponse {
  teacher: Teacher;
  user: {
    userId: number;
    username: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  tempPassword: string;
}
```

- [ ] **Step 2: Create `teachers.api.ts`**

```typescript
import apiClient from './axios';
import { CreateTeacherPayload, AddTeacherResponse } from '@/types/teacher';

export async function createTeacher(payload: CreateTeacherPayload): Promise<AddTeacherResponse> {
  const res = await apiClient.post<{ data: AddTeacherResponse }>('/api/teachers', payload);
  return res.data.data;
}
```

- [ ] **Step 3: Run frontend type-check**

```bash
cd frontend && pnpm exec tsc --noEmit
```

Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add frontend/src/types/teacher.ts frontend/src/lib/teachers.api.ts
git commit -m "feat: add CreateTeacherPayload types and createTeacher API function"
```

---

### Task 6: Step components

**Files:**
- Create: `frontend/src/components/teachers/steps/PersonalInfoStep.tsx`
- Create: `frontend/src/components/teachers/steps/ProfessionalInfoStep.tsx`
- Create: `frontend/src/components/teachers/steps/ReviewStep.tsx`

- [ ] **Step 1: Create `PersonalInfoStep.tsx`**

```typescript
'use client';

import { Controller, Control, FieldErrors } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { CreateTeacherPayload } from '@/types/teacher';

interface PersonalInfoStepProps {
  control: Control<CreateTeacherPayload>;
  errors: FieldErrors<CreateTeacherPayload>;
}

const inputClass =
  'w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500';

export function PersonalInfoStep({ control, errors }: PersonalInfoStepProps) {
  const { t } = useTranslation('teachers');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* First Name */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.firstName')} <span className="text-red-500">*</span>
          </label>
          <Controller
            name="firstName"
            control={control}
            render={({ field }) => <input {...field} type="text" className={inputClass} />}
          />
          {errors.firstName && (
            <p className="mt-1 text-xs text-red-500">{errors.firstName.message}</p>
          )}
        </div>

        {/* Last Name */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.lastName')} <span className="text-red-500">*</span>
          </label>
          <Controller
            name="lastName"
            control={control}
            render={({ field }) => <input {...field} type="text" className={inputClass} />}
          />
          {errors.lastName && (
            <p className="mt-1 text-xs text-red-500">{errors.lastName.message}</p>
          )}
        </div>
      </div>

      {/* Email */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          {t('form.email')} <span className="text-red-500">*</span>
        </label>
        <Controller
          name="email"
          control={control}
          render={({ field }) => <input {...field} type="email" className={inputClass} />}
        />
        {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
      </div>

      {/* Phone */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          {t('form.phone')}
        </label>
        <Controller
          name="phoneNumber"
          control={control}
          render={({ field }) => <input {...field} type="tel" className={inputClass} />}
        />
        {errors.phoneNumber && (
          <p className="mt-1 text-xs text-red-500">{errors.phoneNumber.message}</p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Date of Birth */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.dateOfBirth')}
          </label>
          <Controller
            name="dateOfBirth"
            control={control}
            render={({ field }) => <input {...field} type="date" className={inputClass} />}
          />
        </div>

        {/* Gender */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.gender')}
          </label>
          <Controller
            name="gender"
            control={control}
            render={({ field }) => (
              <select {...field} className={inputClass}>
                <option value="">{t('form.selectGender')}</option>
                <option value="Male">{t('form.male')}</option>
                <option value="Female">{t('form.female')}</option>
                <option value="Other">{t('form.other')}</option>
              </select>
            )}
          />
        </div>
      </div>

      {/* Address */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          {t('form.address')}
        </label>
        <Controller
          name="address"
          control={control}
          render={({ field }) => <input {...field} type="text" className={inputClass} />}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.city')}
          </label>
          <Controller
            name="city"
            control={control}
            render={({ field }) => <input {...field} type="text" className={inputClass} />}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.state')}
          </label>
          <Controller
            name="state"
            control={control}
            render={({ field }) => <input {...field} type="text" className={inputClass} />}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.postalCode')}
          </label>
          <Controller
            name="postalCode"
            control={control}
            render={({ field }) => <input {...field} type="text" className={inputClass} />}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.country')}
          </label>
          <Controller
            name="country"
            control={control}
            render={({ field }) => <input {...field} type="text" className={inputClass} />}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.nationality')}
          </label>
          <Controller
            name="nationality"
            control={control}
            render={({ field }) => <input {...field} type="text" className={inputClass} />}
          />
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create `ProfessionalInfoStep.tsx`**

```typescript
'use client';

import { Controller, Control, FieldErrors } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { CreateTeacherPayload } from '@/types/teacher';

interface ProfessionalInfoStepProps {
  control: Control<CreateTeacherPayload>;
  errors: FieldErrors<CreateTeacherPayload>;
}

const inputClass =
  'w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500';

export function ProfessionalInfoStep({ control, errors }: ProfessionalInfoStepProps) {
  const { t } = useTranslation('teachers');

  return (
    <div className="space-y-4">
      {/* Department */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          {t('form.department')}
        </label>
        <Controller
          name="department"
          control={control}
          render={({ field }) => <input {...field} type="text" className={inputClass} />}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Specialization */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.specialization')}
          </label>
          <Controller
            name="specialization"
            control={control}
            render={({ field }) => <input {...field} type="text" className={inputClass} />}
          />
        </div>

        {/* Qualification */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.qualification')}
          </label>
          <Controller
            name="qualification"
            control={control}
            render={({ field }) => <input {...field} type="text" className={inputClass} />}
          />
        </div>
      </div>

      {/* Years of Experience */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          {t('form.yearsOfExperience')}
        </label>
        <Controller
          name="yearsOfExperience"
          control={control}
          render={({ field }) => (
            <input
              {...field}
              type="number"
              min={0}
              max={60}
              className={inputClass}
              onChange={(e) => field.onChange(e.target.value === '' ? undefined : Number(e.target.value))}
            />
          )}
        />
        {errors.yearsOfExperience && (
          <p className="mt-1 text-xs text-red-500">{errors.yearsOfExperience.message}</p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Employment Type */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.employmentType')} <span className="text-red-500">*</span>
          </label>
          <Controller
            name="employmentType"
            control={control}
            render={({ field }) => (
              <select {...field} className={inputClass}>
                <option value="">{t('form.selectEmploymentType')}</option>
                <option value="FullTime">{t('fullTime')}</option>
                <option value="PartTime">{t('partTime')}</option>
                <option value="Contract">{t('contract')}</option>
              </select>
            )}
          />
          {errors.employmentType && (
            <p className="mt-1 text-xs text-red-500">{errors.employmentType.message}</p>
          )}
        </div>

        {/* Status */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.status')} <span className="text-red-500">*</span>
          </label>
          <Controller
            name="status"
            control={control}
            render={({ field }) => (
              <select {...field} className={inputClass}>
                <option value="Active">{t('form.statusActive')}</option>
                <option value="OnLeave">{t('form.statusOnLeave')}</option>
                <option value="Resigned">{t('form.statusResigned')}</option>
                <option value="Retired">{t('form.statusRetired')}</option>
              </select>
            )}
          />
          {errors.status && (
            <p className="mt-1 text-xs text-red-500">{errors.status.message}</p>
          )}
        </div>
      </div>

      {/* Hire Date */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          {t('form.hireDate')} <span className="text-red-500">*</span>
        </label>
        <Controller
          name="hireDate"
          control={control}
          render={({ field }) => <input {...field} type="date" className={inputClass} />}
        />
        {errors.hireDate && (
          <p className="mt-1 text-xs text-red-500">{errors.hireDate.message}</p>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create `ReviewStep.tsx`**

```typescript
'use client';

import { useTranslation } from 'react-i18next';
import { CreateTeacherPayload } from '@/types/teacher';

interface ReviewStepProps {
  data: CreateTeacherPayload;
}

function Row({ label, value }: { label: string; value?: string | number }) {
  if (!value && value !== 0) return null;
  return (
    <div className="flex justify-between py-1 border-b border-border-subtle last:border-0">
      <span className="text-sm text-text-secondary">{label}</span>
      <span className="text-sm font-medium text-text-primary">{value}</span>
    </div>
  );
}

export function ReviewStep({ data }: ReviewStepProps) {
  const { t } = useTranslation('teachers');

  const employmentTypeLabel: Record<string, string> = {
    FullTime: t('fullTime'),
    PartTime: t('partTime'),
    Contract: t('contract'),
  };

  return (
    <div className="space-y-5">
      {/* Personal */}
      <div>
        <h4 className="text-sm font-semibold text-text-primary mb-2">{t('steps.personal')}</h4>
        <div className="rounded-lg border border-border-subtle px-4 py-2">
          <Row label={t('form.firstName')} value={data.firstName} />
          <Row label={t('form.lastName')} value={data.lastName} />
          <Row label={t('form.email')} value={data.email} />
          <Row label={t('form.phone')} value={data.phoneNumber} />
          <Row label={t('form.dateOfBirth')} value={data.dateOfBirth} />
          <Row label={t('form.gender')} value={data.gender} />
          <Row label={t('form.address')} value={data.address} />
          <Row label={t('form.city')} value={data.city} />
          <Row label={t('form.country')} value={data.country} />
          <Row label={t('form.nationality')} value={data.nationality} />
        </div>
      </div>

      {/* Professional */}
      <div>
        <h4 className="text-sm font-semibold text-text-primary mb-2">{t('steps.professional')}</h4>
        <div className="rounded-lg border border-border-subtle px-4 py-2">
          <Row label={t('form.department')} value={data.department} />
          <Row label={t('form.specialization')} value={data.specialization} />
          <Row label={t('form.qualification')} value={data.qualification} />
          <Row label={t('form.yearsOfExperience')} value={data.yearsOfExperience} />
          <Row
            label={t('form.employmentType')}
            value={employmentTypeLabel[data.employmentType] ?? data.employmentType}
          />
          <Row label={t('form.hireDate')} value={data.hireDate} />
          <Row label={t('form.status')} value={data.status} />
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run frontend type-check**

```bash
cd frontend && pnpm exec tsc --noEmit
```

Expected: no errors

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/teachers/steps/
git commit -m "feat: add teacher form step components (Personal, Professional, Review)"
```

---

### Task 7: AddTeacherModal

**Files:**
- Create: `frontend/src/components/teachers/AddTeacherModal.tsx`

- [ ] **Step 1: Create the modal**

```typescript
'use client';

import { useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useTranslation } from 'react-i18next';
import { CreateTeacherPayload, AddTeacherResponse } from '@/types/teacher';
import { createTeacher } from '@/lib/teachers.api';
import { PersonalInfoStep } from './steps/PersonalInfoStep';
import { ProfessionalInfoStep } from './steps/ProfessionalInfoStep';
import { ReviewStep } from './steps/ReviewStep';

const schema = yup.object({
  firstName: yup.string().required('First name is required'),
  lastName: yup.string().required('Last name is required'),
  email: yup.string().email('Enter a valid email address').required('Email is required'),
  phoneNumber: yup.string().optional(),
  dateOfBirth: yup.string().optional(),
  gender: yup.string().optional(),
  address: yup.string().optional(),
  city: yup.string().optional(),
  state: yup.string().optional(),
  postalCode: yup.string().optional(),
  country: yup.string().optional(),
  nationality: yup.string().optional(),
  department: yup.string().optional(),
  specialization: yup.string().optional(),
  qualification: yup.string().optional(),
  yearsOfExperience: yup.number().min(0).max(60).optional(),
  employmentType: yup
    .mixed<'FullTime' | 'PartTime' | 'Contract'>()
    .oneOf(['FullTime', 'PartTime', 'Contract'])
    .required('Employment type is required'),
  hireDate: yup.string().required('Hire date is required'),
  status: yup
    .mixed<'Active' | 'OnLeave' | 'Resigned' | 'Retired'>()
    .oneOf(['Active', 'OnLeave', 'Resigned', 'Retired'])
    .required(),
});

interface AddTeacherModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const STEPS = ['personal', 'professional', 'review'] as const;
type StepKey = (typeof STEPS)[number];

function parseApiError(err: unknown): string {
  if (
    err &&
    typeof err === 'object' &&
    'response' in err &&
    err.response &&
    typeof err.response === 'object' &&
    'data' in err.response &&
    err.response.data &&
    typeof err.response.data === 'object' &&
    'error' in err.response.data
  ) {
    return String((err.response.data as { error: string }).error);
  }
  return 'Unknown error';
}

export function AddTeacherModal({ open, onClose, onSuccess }: AddTeacherModalProps) {
  const { t } = useTranslation('teachers');
  const [currentStep, setCurrentStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [successResult, setSuccessResult] = useState<AddTeacherResponse | null>(null);
  const [passwordCopied, setPasswordCopied] = useState(false);

  const form = useForm<CreateTeacherPayload>({
    defaultValues: {
      hireDate: new Date().toISOString().split('T')[0],
      status: 'Active',
      employmentType: 'FullTime',
    },
    resolver: yupResolver(schema) as unknown as Resolver<CreateTeacherPayload>,
    mode: 'onTouched',
  });

  const { control, formState: { errors }, watch, handleSubmit, setError, trigger } = form;

  // Fields validated on each step before advancing
  const STEP_FIELDS: Record<number, (keyof CreateTeacherPayload)[]> = {
    0: ['firstName', 'lastName', 'email'],
    1: ['employmentType', 'hireDate', 'status'],
  };

  const handleNext = async () => {
    const fields = STEP_FIELDS[currentStep];
    const valid = fields ? await trigger(fields) : true;
    if (valid) setCurrentStep((s) => s + 1);
  };

  if (!open) return null;

  const stepLabels: Record<StepKey, string> = {
    personal: t('steps.personal'),
    professional: t('steps.professional'),
    review: t('steps.review'),
  };

  const onSubmit = async (data: CreateTeacherPayload) => {
    setSubmitting(true);
    try {
      const result = await createTeacher(data);
      setSuccessResult(result);
    } catch (err: unknown) {
      const message = parseApiError(err);
      setError('root', { message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyPassword = async () => {
    if (!successResult) return;
    try {
      await navigator.clipboard.writeText(successResult.tempPassword);
      setPasswordCopied(true);
      setTimeout(() => setPasswordCopied(false), 2000);
    } catch {
      // fallback — do nothing if clipboard is unavailable
    }
  };

  const handleClose = () => {
    if (submitting) return;
    if (successResult) onSuccess();
    onClose();
  };

  // ── Success screen ──────────────────────────────────────────────────────────
  if (successResult) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="w-full max-w-md rounded-xl bg-bg-primary shadow-xl p-6 space-y-4">
          <div className="text-center space-y-1">
            <div className="text-4xl">✅</div>
            <h2 className="text-lg font-semibold text-text-primary">
              {t('success.title')}
            </h2>
            <p className="text-sm text-text-secondary">
              {successResult.user.firstName} {successResult.user.lastName}
            </p>
            <p className="text-xs text-text-secondary font-mono">
              {t('success.employeeNumber')}: {successResult.teacher.employeeNumber}
            </p>
          </div>
          <div className="rounded-lg border border-yellow-300 bg-yellow-50 p-4 space-y-2">
            <p className="text-xs font-semibold text-yellow-800 uppercase tracking-wide">
              {t('success.tempPasswordLabel')}
            </p>
            <p className="font-mono text-lg tracking-widest text-gray-900">
              {successResult.tempPassword}
            </p>
            <p className="text-xs text-yellow-700">{t('success.tempPasswordWarning')}</p>
            <button
              onClick={handleCopyPassword}
              className="text-xs text-indigo-600 hover:underline"
            >
              {passwordCopied ? t('success.copied') : t('success.copy')}
            </button>
          </div>
          <button
            onClick={handleClose}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
          >
            {t('success.done')}
          </button>
        </div>
      </div>
    );
  }

  // ── Wizard ──────────────────────────────────────────────────────────────────
  const formData = watch();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-xl bg-bg-primary shadow-xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">{t('addTeacher')}</h2>
          <button
            onClick={handleClose}
            className="text-text-secondary hover:text-text-primary transition-colors text-xl leading-none"
            disabled={submitting}
          >
            ×
          </button>
        </div>

        {/* Step indicator */}
        <div className="flex px-6 py-3 gap-2 border-b border-border-subtle">
          {STEPS.map((step, idx) => (
            <div key={step} className="flex items-center gap-2">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                  idx < currentStep
                    ? 'bg-green-500 text-white'
                    : idx === currentStep
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-200 text-gray-500'
                }`}
              >
                {idx < currentStep ? '✓' : idx + 1}
              </div>
              <span
                className={`text-xs ${idx === currentStep ? 'text-text-primary font-medium' : 'text-text-secondary'}`}
              >
                {stepLabels[step]}
              </span>
              {idx < STEPS.length - 1 && <div className="w-6 h-px bg-border-subtle mx-1" />}
            </div>
          ))}
        </div>

        {/* Step content */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {currentStep === 0 && <PersonalInfoStep control={control} errors={errors} />}
          {currentStep === 1 && <ProfessionalInfoStep control={control} errors={errors} />}
          {currentStep === 2 && <ReviewStep data={formData} />}
          {errors.root && (
            <p className="mt-3 text-sm text-red-600 text-center">{errors.root.message}</p>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-between px-6 py-4 border-t border-border-subtle">
          <button
            type="button"
            onClick={() => setCurrentStep((s) => s - 1)}
            disabled={currentStep === 0 || submitting}
            className="rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-primary hover:bg-bg-secondary disabled:opacity-40 transition-colors"
          >
            {t('form.back')}
          </button>

          {currentStep < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={handleNext}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
            >
              {t('form.next')}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit(onSubmit)}
              disabled={submitting}
              className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-60 transition-colors"
            >
              {submitting ? t('form.creating') : t('form.createTeacher')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Run frontend type-check**

```bash
cd frontend && pnpm exec tsc --noEmit
```

Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/teachers/AddTeacherModal.tsx
git commit -m "feat: add AddTeacherModal with 2-step wizard and success screen"
```

---

### Task 8: Wire up the teachers page

**Files:**
- Modify: `frontend/src/app/(dashboard)/teachers/page.tsx`

- [ ] **Step 1: Add modal state and wire the button**

Add these imports at the top of `teachers/page.tsx`:
```typescript
import { AddTeacherModal } from '@/components/teachers/AddTeacherModal';
```

Add state inside the component (after existing state declarations):
```typescript
const [showAddModal, setShowAddModal] = useState(false);
```

Replace the unwired button (the one inside `{isAdmin && ( ... )}` that has no `onClick`):
```typescript
{isAdmin && (
  <button
    onClick={() => setShowAddModal(true)}
    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
  >
    {t('addTeacher')}
  </button>
)}
```

Add the modal just before the closing `</div>` of the component return:
```typescript
<AddTeacherModal
  open={showAddModal}
  onClose={() => setShowAddModal(false)}
  onSuccess={() => {
    setShowAddModal(false);
    fetchTeachers();
  }}
/>
```

- [ ] **Step 2: Run frontend type-check**

```bash
cd frontend && pnpm exec tsc --noEmit
```

Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add frontend/src/app/\(dashboard\)/teachers/page.tsx
git commit -m "feat: wire Add Teacher button to open AddTeacherModal"
```

---

## Chunk 3: i18n

### Task 9: Expand translation files

**Files:**
- Modify: `frontend/public/locales/en/teachers.json`
- Modify: `frontend/public/locales/es/teachers.json`
- Modify: `frontend/public/locales/fr/teachers.json`

- [ ] **Step 1: Update English (`en/teachers.json`)**

Add the following keys to the existing object (merge — do not replace existing keys):

```json
{
  "steps": {
    "personal": "Personal Information",
    "professional": "Professional Information",
    "review": "Review"
  },
  "form": {
    "firstName": "First Name",
    "lastName": "Last Name",
    "email": "Email",
    "phone": "Phone",
    "dateOfBirth": "Date of Birth",
    "gender": "Gender",
    "selectGender": "Select gender",
    "male": "Male",
    "female": "Female",
    "other": "Other",
    "address": "Address",
    "city": "City",
    "state": "State",
    "postalCode": "Postal Code",
    "country": "Country",
    "nationality": "Nationality",
    "department": "Department",
    "specialization": "Specialization",
    "qualification": "Qualification",
    "yearsOfExperience": "Years of Experience",
    "employmentType": "Employment Type",
    "selectEmploymentType": "Select employment type",
    "status": "Status",
    "statusActive": "Active",
    "statusOnLeave": "On Leave",
    "statusResigned": "Resigned",
    "statusRetired": "Retired",
    "hireDate": "Hire Date",
    "back": "Back",
    "next": "Next",
    "createTeacher": "Create Teacher",
    "creating": "Creating..."
  },
  "validation": {
    "firstNameRequired": "First name is required",
    "lastNameRequired": "Last name is required",
    "emailRequired": "Email is required",
    "emailInvalid": "Enter a valid email address",
    "employmentTypeRequired": "Employment type is required",
    "hireDateRequired": "Hire date is required"
  },
  "success": {
    "title": "Teacher Created",
    "employeeNumber": "Employee No",
    "tempPasswordLabel": "Temporary Password (shown once)",
    "tempPasswordWarning": "Share this with the teacher. It cannot be retrieved later.",
    "copy": "Copy to clipboard",
    "copied": "Copied!",
    "done": "Done"
  }
}
```

- [ ] **Step 2: Update Spanish (`es/teachers.json`)**

Add the following keys:

```json
{
  "steps": {
    "personal": "Información Personal",
    "professional": "Información Profesional",
    "review": "Revisión"
  },
  "form": {
    "firstName": "Nombre",
    "lastName": "Apellido",
    "email": "Correo electrónico",
    "phone": "Teléfono",
    "dateOfBirth": "Fecha de nacimiento",
    "gender": "Género",
    "selectGender": "Seleccionar género",
    "male": "Masculino",
    "female": "Femenino",
    "other": "Otro",
    "address": "Dirección",
    "city": "Ciudad",
    "state": "Estado",
    "postalCode": "Código postal",
    "country": "País",
    "nationality": "Nacionalidad",
    "department": "Departamento",
    "specialization": "Especialización",
    "qualification": "Calificación",
    "yearsOfExperience": "Años de experiencia",
    "employmentType": "Tipo de empleo",
    "selectEmploymentType": "Seleccionar tipo de empleo",
    "status": "Estado",
    "statusActive": "Activo",
    "statusOnLeave": "De baja",
    "statusResigned": "Renunciado",
    "statusRetired": "Retirado",
    "hireDate": "Fecha de contratación",
    "back": "Atrás",
    "next": "Siguiente",
    "createTeacher": "Crear Profesor",
    "creating": "Creando..."
  },
  "validation": {
    "firstNameRequired": "El nombre es obligatorio",
    "lastNameRequired": "El apellido es obligatorio",
    "emailRequired": "El correo es obligatorio",
    "emailInvalid": "Ingresa un correo válido",
    "employmentTypeRequired": "El tipo de empleo es obligatorio",
    "hireDateRequired": "La fecha de contratación es obligatoria"
  },
  "success": {
    "title": "Profesor Creado",
    "employeeNumber": "N.º de empleado",
    "tempPasswordLabel": "Contraseña temporal (se muestra una vez)",
    "tempPasswordWarning": "Comparte esto con el profesor. No podrá recuperarse más tarde.",
    "copy": "Copiar al portapapeles",
    "copied": "¡Copiado!",
    "done": "Listo"
  }
}
```

- [ ] **Step 3: Update French (`fr/teachers.json`)**

Add the following keys:

```json
{
  "steps": {
    "personal": "Informations personnelles",
    "professional": "Informations professionnelles",
    "review": "Révision"
  },
  "form": {
    "firstName": "Prénom",
    "lastName": "Nom de famille",
    "email": "E-mail",
    "phone": "Téléphone",
    "dateOfBirth": "Date de naissance",
    "gender": "Genre",
    "selectGender": "Sélectionner le genre",
    "male": "Masculin",
    "female": "Féminin",
    "other": "Autre",
    "address": "Adresse",
    "city": "Ville",
    "state": "État",
    "postalCode": "Code postal",
    "country": "Pays",
    "nationality": "Nationalité",
    "department": "Département",
    "specialization": "Spécialisation",
    "qualification": "Qualification",
    "yearsOfExperience": "Années d'expérience",
    "employmentType": "Type d'emploi",
    "selectEmploymentType": "Sélectionner le type d'emploi",
    "status": "Statut",
    "statusActive": "Actif",
    "statusOnLeave": "En congé",
    "statusResigned": "Démissionnaire",
    "statusRetired": "Retraité",
    "hireDate": "Date d'embauche",
    "back": "Retour",
    "next": "Suivant",
    "createTeacher": "Créer le professeur",
    "creating": "Création en cours..."
  },
  "validation": {
    "firstNameRequired": "Le prénom est requis",
    "lastNameRequired": "Le nom est requis",
    "emailRequired": "L'e-mail est requis",
    "emailInvalid": "Entrez une adresse e-mail valide",
    "employmentTypeRequired": "Le type d'emploi est requis",
    "hireDateRequired": "La date d'embauche est requise"
  },
  "success": {
    "title": "Professeur créé",
    "employeeNumber": "N° d'employé",
    "tempPasswordLabel": "Mot de passe temporaire (affiché une fois)",
    "tempPasswordWarning": "Partagez-le avec le professeur. Il ne pourra pas être récupéré ultérieurement.",
    "copy": "Copier dans le presse-papier",
    "copied": "Copié !",
    "done": "Terminé"
  }
}
```

- [ ] **Step 4: Run frontend type-check one final time**

```bash
cd frontend && pnpm exec tsc --noEmit
```

Expected: no errors

- [ ] **Step 5: Commit**

```bash
git add frontend/public/locales/
git commit -m "feat: expand teachers i18n with form, validation and success strings (en/es/fr)"
```

---

## Final verification

- [ ] **Run all backend tests**

```bash
cd backend && pnpm test --verbose
```

Expected: all tests PASS

- [ ] **Run full frontend build**

```bash
cd frontend && pnpm build
```

Expected: build succeeds with no type errors

- [ ] **Manual smoke test**
  1. Start the dev server: `pnpm dev` from repo root
  2. Log in as Administrator
  3. Navigate to `/teachers`
  4. Click "Add Teacher" — modal opens at Step 1
  5. Fill in first name, last name, email → click Next
  6. Fill in employment type, hire date → click Next
  7. Review screen shows correct data → click "Create Teacher"
  8. Success screen shows temp password and employee number in `TCH-2026-XXXX` format
  9. Click Done — teacher list refreshes and new teacher appears
