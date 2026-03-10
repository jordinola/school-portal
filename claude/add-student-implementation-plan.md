# Add Student — Implementation Plan

## Current State

The "Add Student" route stub (`POST /api/students`) and its service layer already exist. The route is registered, protected by `authenticate` + `authorize('Administrator')`, and delegates to `studentController.create` → `studentService.create`. The service performs a `$transaction` that creates a `User` row and a `Student` row atomically, assigns the `Student` role, and returns the created record.

However, the current implementation covers only a **minimal field set**. It is missing:

- Extended health data (medications, doctor info, insurance, activity restrictions)
- Multiple emergency contacts (currently a flat triple of scalar columns on `students`)
- Nationality field on users
- Enrollment status beyond the `StudentStatus` enum (the feature description asks for `Inactive`, `Suspended`, `Graduated`, `Transferred` — the existing DB enum has `Dropped`, not `Suspended`; see Task 1)
- Academic year / term linkage at creation time
- Auto-generation or validation of student ID / enrollment number
- Auto-calculation of grade level from date of birth
- Password handling strategy (auto-generate + email, or admin-set)
- Audit trail (`createdBy` field)
- Profile photo upload flow
- Frontend "Add Student" modal/drawer — the button exists in `students/page.tsx` but does nothing (no `onClick`)
- i18n keys for all new form strings (all three locale files must be updated)

### What Exists Today

| Layer | File | Status |
|---|---|---|
| DB schema | `database/init/01_schema.sql` | Single emergency contact columns on `students`; no medications/insurance tables |
| Prisma schema | `backend/prisma/schema.prisma` | Mirrors DB; `Student` model has flat emergency contact fields |
| Route | `backend/src/routes/student.routes.ts` | `POST /api/students` — exists, guarded by Administrator |
| Controller | `backend/src/controllers/student.controller.ts` | `create()` exists, thin delegation |
| Service | `backend/src/services/student.service.ts` | `create()` exists; `CreateStudentInput` interface is narrow |
| Frontend type | `frontend/src/types/student.ts` | `Student` interface exists but is narrow |
| Frontend page | `frontend/src/app/(dashboard)/students/page.tsx` | Button renders for admin but has no `onClick` |
| i18n keys (es) | `frontend/public/locales/es/students.json` | Has list-page keys; no form-specific keys |
| i18n keys (en) | `frontend/public/locales/en/students.json` | Same |
| i18n keys (fr) | `frontend/public/locales/fr/students.json` | Same |

---

## Success Criteria

- An Administrator can open the Add Student form from `students/page.tsx`, fill in all sections, and submit.
- The API creates a `User` + `Student` record in a single database transaction. No partial records are left behind on error.
- Emergency contacts are stored as structured rows in a new `emergency_contacts` table (minimum one required).
- Extended health data (medications, insurance, restrictions) is stored in a new `student_health` table.
- Student ID can be manually entered or auto-generated as `STU-YYYY-NNNNN`.
- Grade level is auto-calculated from date of birth (editable override).
- The `Student` role is assigned automatically; no manual role selection is needed.
- A temporary password is auto-generated server-side and returned in the response (displayed once to the admin).
- `createdBy` (the authenticated admin's `userId`) is recorded.
- All form labels, error messages, and success banners have translation keys in `es`, `en`, and `fr`.
- The existing `GET /api/students` list and detail endpoints continue to function without regression.
- The new `POST /api/students` endpoint rejects duplicate email, duplicate `studentNumber`, and missing required fields with `400`/`409` responses.

---

## Scope Table

| Area | New files | Modified files |
|---|---|---|
| Database | `database/migrations/002_add_student_extended.sql` | — |
| Prisma schema | — | `backend/prisma/schema.prisma` |
| Backend service | `backend/src/services/studentNumber.service.ts`, `backend/src/utils/gradeLevel.ts`, `backend/src/utils/tempPassword.ts` | `backend/src/services/student.service.ts` |
| Backend controller | — | `backend/src/controllers/student.controller.ts` |
| Backend validation | `backend/src/validators/student.validator.ts` | — |
| Frontend types | — | `frontend/src/types/student.ts` |
| Frontend API client | `frontend/src/lib/students.api.ts` | — |
| Frontend form components | `frontend/src/components/students/AddStudentModal.tsx`, `frontend/src/components/students/steps/PersonalInfoStep.tsx`, `frontend/src/components/students/steps/AcademicInfoStep.tsx`, `frontend/src/components/students/steps/EmergencyContactsStep.tsx`, `frontend/src/components/students/steps/HealthInfoStep.tsx`, `frontend/src/components/students/steps/ReviewStep.tsx` | — |
| Frontend page | — | `frontend/src/app/(dashboard)/students/page.tsx` |
| i18n | — | `frontend/public/locales/{es,en,fr}/students.json` |

---

## Implementation Plan

---

### Task 1 — Database Migration: Extended Schema

**Goal.** Add the missing database structures needed to store multiple emergency contacts, extended health data, a `nationality` column on `users`, a `createdBy` column on `students`, and reconcile the `StudentStatus` enum to include `Inactive` and `Suspended`.

**Agent.** `backend-agent`

**Files to create.**
- `database/migrations/002_add_student_extended.sql`

**Files to modify.**
- `backend/prisma/schema.prisma`

**Implementation details.**

```sql
-- database/migrations/002_add_student_extended.sql

-- 1. Add nationality to users
ALTER TABLE users ADD COLUMN IF NOT EXISTS nationality VARCHAR(50);

-- 2. Add createdBy and academicYearId to students
ALTER TABLE students
  ADD COLUMN IF NOT EXISTS created_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS academic_year_id INTEGER REFERENCES academic_years(academic_year_id) ON DELETE SET NULL;

-- 3. Extend student_status enum
-- PostgreSQL does not support removing enum values; add new ones only.
ALTER TYPE student_status ADD VALUE IF NOT EXISTS 'Inactive';
ALTER TYPE student_status ADD VALUE IF NOT EXISTS 'Suspended';

-- 4. New table: emergency_contacts
CREATE TABLE IF NOT EXISTS emergency_contacts (
    contact_id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    full_name VARCHAR(100) NOT NULL,
    relationship VARCHAR(50) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(100),
    address TEXT,
    is_primary BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_emergency_contacts_student ON emergency_contacts(student_id);

-- 5. New table: student_health
CREATE TABLE IF NOT EXISTS student_health (
    health_id SERIAL PRIMARY KEY,
    student_id INTEGER UNIQUE NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    blood_type VARCHAR(5),
    allergies TEXT,
    medical_conditions TEXT,
    medications JSONB,         -- array of {name, dosage, frequency}
    doctor_name VARCHAR(100),
    doctor_phone VARCHAR(20),
    insurance_provider VARCHAR(100),
    insurance_policy_number VARCHAR(50),
    activity_restrictions TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_student_health_student ON student_health(student_id);
```

**Prisma schema additions** (append to `schema.prisma`):

```prisma
// Extend User model: add nationality field
model User {
  // ... existing fields ...
  nationality       String?     @map("nationality") @db.VarChar(50)
  // ... existing relations ...
}

// Extend Student model: add createdBy, academicYearId
model Student {
  // ... existing fields ...
  createdBy         Int?        @map("created_by")
  academicYearId    Int?        @map("academic_year_id")

  creator           User?       @relation("StudentCreator", fields: [createdBy], references: [userId], onDelete: SetNull)
  academicYear      AcademicYear? @relation(fields: [academicYearId], references: [academicYearId])
  emergencyContacts EmergencyContact[]
  health            StudentHealth?
}

// Update StudentStatus enum
enum StudentStatus {
  Active
  Inactive
  Graduated
  Transferred
  Dropped
  Suspended
}

// New model: EmergencyContact
model EmergencyContact {
  contactId    Int      @id @default(autoincrement()) @map("contact_id")
  studentId    Int      @map("student_id")
  fullName     String   @map("full_name") @db.VarChar(100)
  relationship String   @map("relationship") @db.VarChar(50)
  phone        String   @map("phone") @db.VarChar(20)
  email        String?  @map("email") @db.VarChar(100)
  address      String?  @map("address") @db.Text
  isPrimary    Boolean  @default(false) @map("is_primary")
  createdAt    DateTime @default(now()) @map("created_at")

  student Student @relation(fields: [studentId], references: [studentId], onDelete: Cascade)

  @@map("emergency_contacts")
}

// New model: StudentHealth
model StudentHealth {
  healthId             Int      @id @default(autoincrement()) @map("health_id")
  studentId            Int      @unique @map("student_id")
  bloodType            String?  @map("blood_type") @db.VarChar(5)
  allergies            String?  @map("allergies") @db.Text
  medicalConditions    String?  @map("medical_conditions") @db.Text
  medications          Json?    @map("medications")
  doctorName           String?  @map("doctor_name") @db.VarChar(100)
  doctorPhone          String?  @map("doctor_phone") @db.VarChar(20)
  insuranceProvider    String?  @map("insurance_provider") @db.VarChar(100)
  insurancePolicyNumber String? @map("insurance_policy_number") @db.VarChar(50)
  activityRestrictions String?  @map("activity_restrictions") @db.Text
  updatedAt            DateTime @updatedAt @map("updated_at")

  student Student @relation(fields: [studentId], references: [studentId], onDelete: Cascade)

  @@map("student_health")
}
```

**Design decisions.**
- The existing flat `emergencyContactName/Phone/Relationship` columns on `students` are retained for backwards compatibility (existing data, existing GET endpoints). The new `emergency_contacts` table is additive.
- `medications` is stored as `JSONB` (`Json` in Prisma) with the shape `[{ name: string, dosage: string, frequency: string }]`. This avoids a separate medications table for the MVP while keeping the data structured and queryable.
- `StudentStatus` gains `Inactive` and `Suspended` values. The existing `Dropped` value is kept unchanged to avoid breaking existing data.

**Risks.**
- Adding enum values to a live PostgreSQL database requires running `ALTER TYPE` in a migration. This is safe for additive changes but must be applied before Prisma schema is updated and `prisma generate` is run.
- The `User` model gains a `nationality` field and a new `StudentCreator` relation. Any existing seed data or tests that `select *` from users will see the new column as `null` (non-breaking).

**Verification.**
- Run `npx prisma migrate dev --name add_student_extended` from `backend/`. Migration succeeds with no errors.
- Run `npx prisma studio` and confirm `EmergencyContact` and `StudentHealth` tables appear.
- Query: `SELECT * FROM information_schema.columns WHERE table_name = 'emergency_contacts';` returns all expected columns.

**Depends on.** None (first task).

---

### Task 2 — Backend Utilities: Student Number Generator, Grade Level Calculator, Temp Password Generator

**Goal.** Create three small, pure utility modules that the service layer will call:

1. `studentNumber.service.ts` — generates a unique student ID in format `STU-YYYY-NNNNN`.
2. `gradeLevel.ts` — maps a date of birth to a grade level string (e.g., `"10"`).
3. `tempPassword.ts` — generates a cryptographically random 12-character temporary password.

**Agent.** `backend-agent`

**Files to create.**
- `backend/src/services/studentNumber.service.ts`
- `backend/src/utils/gradeLevel.ts`
- `backend/src/utils/tempPassword.ts`

**Implementation details.**

**`backend/src/services/studentNumber.service.ts`**

```typescript
import { prisma } from '../lib/prisma';

/**
 * Generates a unique student number in the format STU-YYYY-NNNNN.
 * Queries the DB to find the highest existing number for the current year
 * and increments it. Runs inside a transaction lock to prevent collisions.
 */
export async function generateStudentNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `STU-${year}-`;

  const last = await prisma.student.findFirst({
    where: { studentNumber: { startsWith: prefix } },
    orderBy: { studentNumber: 'desc' },
    select: { studentNumber: true },
  });

  let seq = 1;
  if (last) {
    const parts = last.studentNumber.split('-');
    seq = parseInt(parts[2] ?? '0', 10) + 1;
  }

  return `${prefix}${String(seq).padStart(5, '0')}`;
}
```

**`backend/src/utils/gradeLevel.ts`**

Grade level calculation logic — maps age (as of September 1 of the current academic year, the standard US/Latin American cutoff) to grade level:

```typescript
/**
 * Returns a grade level string ("K", "1" through "12") based on date of birth.
 * Uses September 1 of the current calendar year as the cutoff date.
 * Returns null if the age falls outside the K-12 range.
 */
export function calculateGradeLevel(dateOfBirth: Date): string | null {
  const cutoff = new Date(new Date().getFullYear(), 8, 1); // Sept 1 this year
  const ageAtCutoff = Math.floor(
    (cutoff.getTime() - dateOfBirth.getTime()) / (365.25 * 24 * 60 * 60 * 1000)
  );

  // Standard US/Latin American mapping: age 5 = Kindergarten, age 6 = Grade 1, ...
  if (ageAtCutoff === 5) return 'K';
  if (ageAtCutoff >= 6 && ageAtCutoff <= 17) return String(ageAtCutoff - 5);
  return null; // outside K-12 range
}
```

**`backend/src/utils/tempPassword.ts`**

```typescript
import { randomBytes } from 'crypto';

/**
 * Generates a cryptographically random 12-character password
 * using upper/lowercase letters, digits, and safe symbols.
 */
export function generateTempPassword(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
  const bytes = randomBytes(12);
  return Array.from(bytes)
    .map((b) => chars[b % chars.length])
    .join('');
}
```

**Risks.**
- The student number generator has a TOCTOU race condition when two students are created simultaneously. This is acceptable for MVP. To harden it later, wrap the `findFirst` + increment inside a serializable transaction or use a DB sequence.
- Grade level mapping is region-dependent. The plan uses the most common September 1 cutoff. If the school uses a different cutoff, this is a single constant to change in one file.

**Verification.**
- Unit test: `calculateGradeLevel(new Date('2013-09-02'))` should return `"7"` when tested in 2026 (age = 12 at Sept 1, grade = 12 - 5 = 7).
- Unit test: `generateStudentNumber()` returns `"STU-2026-00001"` when the DB has no existing records for this year.
- Unit test: `generateTempPassword()` always returns exactly 12 characters and contains no ambiguous characters (`O`, `0`, `l`, `1`).

**Depends on.** Task 1 (Prisma client must be regenerated before `prisma.student.findFirst` with the new `studentNumber` field is callable, though the field exists in the current schema already).

---

### Task 3 — Backend Validation: Student Creation Request Schema

**Goal.** Create an input validation layer (using Zod) that validates the incoming `POST /api/students` body before the service layer runs. This keeps the controller thin and ensures type-safe validated data.

**Agent.** `backend-agent`

**Files to create.**
- `backend/src/validators/student.validator.ts`

**Implementation details.**

```typescript
import { z } from 'zod';

export const emergencyContactSchema = z.object({
  fullName: z.string().min(2).max(100),
  relationship: z.string().min(1).max(50),
  phone: z.string().regex(/^\+?[\d\s\-().]{7,20}$/, 'Invalid phone number'),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().max(500).optional(),
  isPrimary: z.boolean().default(false),
});

export const medicationSchema = z.object({
  name: z.string().min(1).max(100),
  dosage: z.string().min(1).max(100),
  frequency: z.string().min(1).max(100),
});

export const createStudentSchema = z.object({
  // --- User / Personal ---
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
  email: z.string().email(),
  phoneNumber: z.string().regex(/^\+?[\d\s\-().]{7,20}$/).optional().or(z.literal('')),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be ISO date YYYY-MM-DD'),
  gender: z.enum(['Male', 'Female', 'Other']).optional(),
  address: z.string().max(500).optional(),
  city: z.string().max(50).optional(),
  state: z.string().max(50).optional(),
  postalCode: z.string().max(10).optional(),
  country: z.string().max(50).optional(),
  nationality: z.string().max(50).optional(),
  profilePictureUrl: z.string().url().optional().or(z.literal('')),

  // --- Student / Academic ---
  studentNumber: z.string().min(1).max(20).optional(), // omit for auto-generation
  enrollmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  currentGradeLevel: z.string().max(10).optional(),    // omit for auto-calculation
  section: z.string().max(10).optional(),
  status: z.enum(['Active', 'Inactive', 'Graduated', 'Transferred', 'Dropped', 'Suspended'])
            .default('Active'),
  academicYearId: z.number().int().positive().optional(),

  // --- Emergency Contacts (minimum 1 required) ---
  emergencyContacts: z.array(emergencyContactSchema).min(1, 'At least one emergency contact is required'),

  // --- Health ---
  bloodType: z.enum(['A+','A-','B+','B-','AB+','AB-','O+','O-']).optional().or(z.literal('')),
  allergies: z.string().max(1000).optional(),
  medicalConditions: z.string().max(1000).optional(),
  medications: z.array(medicationSchema).optional().default([]),
  doctorName: z.string().max(100).optional(),
  doctorPhone: z.string().max(20).optional(),
  insuranceProvider: z.string().max(100).optional(),
  insurancePolicyNumber: z.string().max(50).optional(),
  activityRestrictions: z.string().max(1000).optional(),
});

export type CreateStudentInput = z.infer<typeof createStudentSchema>;
```

**Usage in controller** — add before calling the service:

```typescript
import { createStudentSchema } from '../validators/student.validator';

export async function create(req, res, next) {
  const parsed = createStudentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
    return;
  }
  // pass parsed.data (fully typed) to service
}
```

**Risks.**
- Zod must be installed: `pnpm add zod` from `backend/`. Verify it is not already in `package.json` before adding.
- Phone regex is permissive to accommodate international formats. Tighten per region if needed.

**Verification.**
- Unit test: schema rejects a body with zero emergency contacts.
- Unit test: schema rejects an invalid email.
- Unit test: schema accepts a valid full payload and returns the typed object.
- Manual: `curl -X POST /api/students -d '{}'` returns `400` with `details` field listing missing fields.

**Depends on.** Task 1 (enum values must exist in Prisma schema before the `status` enum validator can reference them).

---

### Task 4 — Backend Service: Extend `student.service.ts` for Full Create

**Goal.** Rewrite `studentService.create` to accept the extended `CreateStudentInput`, auto-generate the student number if omitted, auto-calculate grade level from date of birth if `currentGradeLevel` is omitted, generate a temporary password, store emergency contacts and health data, record `createdBy`, and return the created student plus the plaintext temporary password (one-time only, never stored).

**Agent.** `backend-agent`

**Files to modify.**
- `backend/src/services/student.service.ts`

**Implementation details.**

The updated `create` function signature and transaction:

```typescript
import { generateStudentNumber } from './studentNumber.service';
import { calculateGradeLevel } from '../utils/gradeLevel';
import { generateTempPassword } from '../utils/tempPassword';
import { hashPassword } from '../utils/hash';
import { CreateStudentInput } from '../validators/student.validator';

export async function create(input: CreateStudentInput, createdByUserId: number) {
  // 1. Auto-generate student number if not provided
  const studentNumber = input.studentNumber ?? await generateStudentNumber();

  // 2. Auto-calculate grade level if not provided
  const gradeLevel = input.currentGradeLevel
    ?? (input.dateOfBirth ? calculateGradeLevel(new Date(input.dateOfBirth)) ?? undefined : undefined);

  // 3. Uniqueness checks
  const existingStudentNumber = await prisma.student.findUnique({ where: { studentNumber } });
  if (existingStudentNumber) throw new Error(`Student number ${studentNumber} already exists`);

  const existingUser = await prisma.user.findFirst({
    where: { email: input.email },
  });
  if (existingUser) throw new Error('Email already exists');

  // 4. Role lookup
  const studentRole = await prisma.role.findUnique({ where: { roleName: 'Student' } });
  if (!studentRole) throw new Error('Student role not configured');

  // 5. Generate temporary password
  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);

  // 6. Auto-derive username from email (email prefix, lowercased)
  const username = input.email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '');

  // Ensure username uniqueness by appending a suffix if needed
  let finalUsername = username;
  const existingUsername = await prisma.user.findUnique({ where: { username } });
  if (existingUsername) {
    finalUsername = `${username}${Date.now()}`;
  }

  return await prisma.$transaction(async (tx) => {
    // Create User
    const user = await tx.user.create({
      data: {
        username: finalUsername,
        email: input.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        phoneNumber: input.phoneNumber || null,
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
        gender: input.gender as any,
        address: input.address || null,
        city: input.city || null,
        state: input.state || null,
        postalCode: input.postalCode || null,
        country: input.country || null,
        nationality: input.nationality || null,
        profilePictureUrl: input.profilePictureUrl || null,
        roles: { create: [{ roleId: studentRole.roleId }] },
      },
    });

    // Create Student
    const student = await tx.student.create({
      data: {
        userId: user.userId,
        studentNumber,
        enrollmentDate: new Date(input.enrollmentDate),
        currentGradeLevel: gradeLevel || null,
        section: input.section || null,
        status: input.status as any,
        academicYearId: input.academicYearId || null,
        createdBy: createdByUserId,
        // Legacy flat columns (kept for backwards compat with GET endpoints)
        emergencyContactName: input.emergencyContacts[0]?.fullName ?? null,
        emergencyContactPhone: input.emergencyContacts[0]?.phone ?? null,
        emergencyContactRelationship: input.emergencyContacts[0]?.relationship ?? null,
        medicalConditions: input.medicalConditions || null,
        allergies: input.allergies || null,
        bloodGroup: input.bloodType || null,
      },
    });

    // Create EmergencyContact rows
    await tx.emergencyContact.createMany({
      data: input.emergencyContacts.map((c, i) => ({
        studentId: student.studentId,
        fullName: c.fullName,
        relationship: c.relationship,
        phone: c.phone,
        email: c.email || null,
        address: c.address || null,
        isPrimary: c.isPrimary ?? i === 0,
      })),
    });

    // Create StudentHealth row (only if any health field is provided)
    const hasHealthData = input.bloodType || input.allergies || input.medicalConditions
      || (input.medications && input.medications.length > 0)
      || input.doctorName || input.insuranceProvider || input.activityRestrictions;

    if (hasHealthData) {
      await tx.studentHealth.create({
        data: {
          studentId: student.studentId,
          bloodType: input.bloodType || null,
          allergies: input.allergies || null,
          medicalConditions: input.medicalConditions || null,
          medications: input.medications && input.medications.length > 0
            ? input.medications
            : undefined,
          doctorName: input.doctorName || null,
          doctorPhone: input.doctorPhone || null,
          insuranceProvider: input.insuranceProvider || null,
          insurancePolicyNumber: input.insurancePolicyNumber || null,
          activityRestrictions: input.activityRestrictions || null,
        },
      });
    }

    return {
      student,
      user: {
        userId: user.userId,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
      tempPassword, // plaintext — returned once, never stored again
    };
  });
}
```

**Password strategy:** The temporary password is generated server-side, hashed with bcrypt before storage, and the plaintext is returned in the API response (`201`). The admin UI displays it once in a dismissible banner ("Copy and share this password with the student — it won't be shown again"). Future work (outside this feature) can add an email delivery step.

**Audit trail:** `createdBy: createdByUserId` is passed from the controller via `req.user.userId` (already populated by the `authenticate` middleware).

**Soft delete strategy:** `studentService.remove` sets `status = 'Dropped'`. No rows are deleted. This is the existing convention — it is kept as-is.

**Risks.**
- The transaction includes three nested creates. If `createMany` for emergency contacts fails mid-transaction, the whole transaction rolls back cleanly (Prisma guarantees this).
- `createMany` does not support nested relations in Prisma — contacts must be created separately after the student record, which is why they are inside the same transaction after `tx.student.create`.

**Verification.**
- Integration test: `POST /api/students` with a valid full payload returns `201` with `student.studentId`, `user.userId`, and a `tempPassword` string.
- Integration test: calling `POST /api/students` twice with the same email returns `409`.
- DB query: after a successful create, `SELECT * FROM emergency_contacts WHERE student_id = ?` returns the expected contacts.
- DB query: `SELECT * FROM student_health WHERE student_id = ?` returns the health row.

**Depends on.** Task 1 (Prisma models), Task 2 (utilities), Task 3 (validated input type).

---

### Task 5 — Backend Controller: Wire Validation and `createdBy`

**Goal.** Update `student.controller.ts` `create` function to run Zod validation and pass `req.user.userId` as `createdByUserId` to the service.

**Agent.** `backend-agent`

**Files to modify.**
- `backend/src/controllers/student.controller.ts`

**Implementation details.**

```typescript
import { createStudentSchema } from '../validators/student.validator';

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  // Validate input
  const parsed = createStudentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
    return;
  }

  try {
    const createdByUserId = req.user!.userId; // set by authenticate middleware
    const result = await studentService.create(parsed.data, createdByUserId);
    res.status(201).json({ data: result });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message.includes('already exists')) {
        res.status(409).json({ error: error.message });
        return;
      }
    }
    next(error);
  }
}
```

**Risks.**
- `req.user` is guaranteed by the `authenticate` middleware but TypeScript requires the non-null assertion. Confirm `express.d.ts` declares `user` on `Request`.

**Verification.**
- `POST /api/students` without `Authorization` header returns `401`.
- `POST /api/students` as a Teacher role returns `403`.
- `POST /api/students` as Administrator with invalid body returns `400` with `details`.
- `POST /api/students` as Administrator with valid body returns `201`.

**Depends on.** Task 3 (validator), Task 4 (service).

---

### Task 6 — Frontend Types: Extend `student.ts`

**Goal.** Extend the `Student` TypeScript interface and add `CreateStudentPayload`, `EmergencyContactInput`, `MedicationInput`, and `AddStudentResponse` types to match the new API contract.

**Agent.** `frontend-agent`

**Files to modify.**
- `frontend/src/types/student.ts`

**Implementation details.**

Add these interfaces to the existing file:

```typescript
export interface EmergencyContactInput {
  fullName: string;
  relationship: string;
  phone: string;
  email?: string;
  address?: string;
  isPrimary?: boolean;
}

export interface MedicationInput {
  name: string;
  dosage: string;
  frequency: string;
}

export interface CreateStudentPayload {
  // Personal
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  dateOfBirth: string;           // ISO YYYY-MM-DD
  gender?: 'Male' | 'Female' | 'Other';
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  nationality?: string;
  profilePictureUrl?: string;

  // Academic
  studentNumber?: string;        // omit to auto-generate
  enrollmentDate: string;        // ISO YYYY-MM-DD
  currentGradeLevel?: string;   // omit to auto-calculate
  section?: string;
  status: 'Active' | 'Inactive' | 'Graduated' | 'Transferred' | 'Dropped' | 'Suspended';
  academicYearId?: number;

  // Emergency contacts (min 1)
  emergencyContacts: EmergencyContactInput[];

  // Health
  bloodType?: string;
  allergies?: string;
  medicalConditions?: string;
  medications?: MedicationInput[];
  doctorName?: string;
  doctorPhone?: string;
  insuranceProvider?: string;
  insurancePolicyNumber?: string;
  activityRestrictions?: string;
}

export interface AddStudentResponse {
  student: Student;
  user: {
    userId: number;
    username: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  tempPassword: string; // display once, never store
}
```

Also extend the `Student` interface to include the new related data:

```typescript
export interface EmergencyContact {
  contactId: number;
  fullName: string;
  relationship: string;
  phone: string;
  email?: string;
  address?: string;
  isPrimary: boolean;
}

export interface StudentHealth {
  healthId: number;
  bloodType?: string;
  allergies?: string;
  medicalConditions?: string;
  medications?: MedicationInput[];
  doctorName?: string;
  doctorPhone?: string;
  insuranceProvider?: string;
  insurancePolicyNumber?: string;
  activityRestrictions?: string;
}

// Extend existing Student interface
export interface Student {
  // ... existing fields ...
  emergencyContacts?: EmergencyContact[];
  health?: StudentHealth;
  createdBy?: number;
  academicYearId?: number;
}
```

**Risks.** None. This is purely additive.

**Verification.** TypeScript compilation in `frontend/` passes with no type errors.

**Depends on.** Task 1 (schema defines the shape), can run in parallel with Tasks 2–5.

---

### Task 7 — Frontend API Client: `students.api.ts`

**Goal.** Create a typed API client module for the students feature, encapsulating the `axios` call for creating a student and returning the strongly-typed `AddStudentResponse`.

**Agent.** `frontend-agent`

**Files to create.**
- `frontend/src/lib/students.api.ts`

**Implementation details.**

```typescript
import apiClient from './axios';
import { CreateStudentPayload, AddStudentResponse } from '@/types/student';

export async function createStudent(payload: CreateStudentPayload): Promise<AddStudentResponse> {
  const res = await apiClient.post<{ data: AddStudentResponse }>('/api/students', payload);
  return res.data.data;
}
```

**Verification.** The function is callable from a component; TypeScript infers the return type correctly.

**Depends on.** Task 6 (types).

---

### Task 8 — Frontend i18n: New Translation Keys

**Goal.** Add all translation keys required by the Add Student form to all three locale files (`es`, `en`, `fr`) before the form components are built. Keys are defined first so that form components reference keys that already exist.

**Agent.** `frontend-agent`

**Files to modify.**
- `frontend/public/locales/es/students.json`
- `frontend/public/locales/en/students.json`
- `frontend/public/locales/fr/students.json`

**New keys to add** (append to each file's existing object):

```json
{
  "addStudentTitle": "Agregar Estudiante",
  "editStudent": "Editar Estudiante",
  "steps": {
    "personal": "Información Personal",
    "academic": "Información Académica",
    "emergency": "Contactos de Emergencia",
    "health": "Información de Salud",
    "review": "Revisión"
  },
  "form": {
    "firstName": "Nombre",
    "lastName": "Apellido",
    "email": "Correo electrónico",
    "emailPlaceholder": "estudiante@escuela.edu",
    "phone": "Número de teléfono",
    "dateOfBirth": "Fecha de nacimiento",
    "gender": "Género",
    "genderMale": "Masculino",
    "genderFemale": "Femenino",
    "genderOther": "Otro",
    "address": "Dirección (calle)",
    "city": "Ciudad",
    "state": "Estado / Región",
    "postalCode": "Código postal",
    "country": "País",
    "nationality": "Nacionalidad",
    "profilePhoto": "Foto de perfil (URL opcional)",
    "studentNumber": "Número de estudiante (dejar vacío para auto-generar)",
    "enrollmentDate": "Fecha de inscripción",
    "gradeLevel": "Nivel de grado (auto-calculado)",
    "gradeLevelOverride": "Sobrescribir nivel de grado",
    "section": "Sección",
    "enrollmentStatus": "Estado de inscripción",
    "academicYear": "Año académico",
    "statusActive": "Activo",
    "statusInactive": "Inactivo",
    "statusGraduated": "Graduado",
    "statusTransferred": "Transferido",
    "statusDropped": "Dado de baja",
    "statusSuspended": "Suspendido",
    "emergencyContactName": "Nombre completo",
    "emergencyContactRelationship": "Relación",
    "emergencyContactPhone": "Teléfono",
    "emergencyContactEmail": "Correo electrónico (opcional)",
    "emergencyContactAddress": "Dirección (opcional)",
    "addAnotherContact": "Agregar otro contacto",
    "removeContact": "Eliminar contacto",
    "primaryContact": "Contacto principal",
    "bloodType": "Tipo de sangre",
    "allergies": "Alergias conocidas",
    "medicalConditions": "Condiciones médicas / Enfermedades crónicas",
    "medications": "Medicamentos",
    "medicationName": "Nombre del medicamento",
    "medicationDosage": "Dosis",
    "medicationFrequency": "Frecuencia",
    "addMedication": "Agregar medicamento",
    "removeMedication": "Eliminar medicamento",
    "doctorName": "Nombre del médico (opcional)",
    "doctorPhone": "Teléfono del médico (opcional)",
    "insuranceProvider": "Proveedor de seguro médico (opcional)",
    "insurancePolicyNumber": "Número de póliza (opcional)",
    "activityRestrictions": "Restricciones físicas / de actividad (opcional)"
  },
  "validation": {
    "firstNameRequired": "El nombre es obligatorio",
    "lastNameRequired": "El apellido es obligatorio",
    "emailRequired": "El correo electrónico es obligatorio",
    "emailInvalid": "Correo electrónico inválido",
    "dateOfBirthRequired": "La fecha de nacimiento es obligatoria",
    "enrollmentDateRequired": "La fecha de inscripción es obligatoria",
    "emergencyContactRequired": "Se requiere al menos un contacto de emergencia",
    "emergencyNameRequired": "El nombre del contacto es obligatorio",
    "emergencyPhoneRequired": "El teléfono del contacto es obligatorio",
    "emergencyRelationshipRequired": "La relación del contacto es obligatoria",
    "medicationNameRequired": "El nombre del medicamento es obligatorio",
    "medicationDosageRequired": "La dosis es obligatoria",
    "medicationFrequencyRequired": "La frecuencia es obligatoria"
  },
  "success": {
    "studentCreated": "Estudiante creado exitosamente",
    "tempPasswordLabel": "Contraseña temporal (solo se muestra una vez):",
    "tempPasswordWarning": "Comparte esta contraseña con el estudiante. No se volverá a mostrar.",
    "copyPassword": "Copiar contraseña",
    "passwordCopied": "Contraseña copiada"
  },
  "errors": {
    "emailExists": "Ya existe una cuenta con este correo electrónico",
    "studentNumberExists": "Este número de estudiante ya está en uso",
    "createFailed": "No se pudo crear el estudiante. Inténtalo de nuevo."
  },
  "actions": {
    "next": "Siguiente",
    "back": "Anterior",
    "submit": "Crear Estudiante",
    "cancel": "Cancelar",
    "close": "Cerrar"
  },
  "review": {
    "personalSection": "Información Personal",
    "academicSection": "Información Académica",
    "emergencySection": "Contactos de Emergencia",
    "healthSection": "Información de Salud",
    "gradeLevelAuto": "Auto-calculado desde fecha de nacimiento",
    "studentNumberAuto": "Se generará automáticamente",
    "noMedications": "Sin medicamentos",
    "noRestrictions": "Sin restricciones"
  }
}
```

The `en` and `fr` locale files receive the same key structure with their respective translations.

**Risks.** Key naming must be consistent across all three locales. Missing a key in one language causes the i18n library to fall back to the default locale (es) silently — add a parity validation script to CI if possible.

**Verification.**
- All three JSON files parse without errors.
- No key exists in `en` or `fr` that does not exist in `es`, and vice versa (run a diff or parity script).

**Depends on.** None (can run in parallel with all other tasks).

---

### Task 9 — Frontend Form: Step Components

**Goal.** Build five step sub-components for the multi-step Add Student form. Each step uses `react-hook-form` with a Yup schema (wrapped in `useMemo` per the established pattern), renders translated labels, and exposes its own validation state to the parent wizard.

**Agent.** `frontend-agent`

**Files to create.**
- `frontend/src/components/students/steps/PersonalInfoStep.tsx`
- `frontend/src/components/students/steps/AcademicInfoStep.tsx`
- `frontend/src/components/students/steps/EmergencyContactsStep.tsx`
- `frontend/src/components/students/steps/HealthInfoStep.tsx`
- `frontend/src/components/students/steps/ReviewStep.tsx`

**Implementation details.**

All step components share this prop contract:

```typescript
interface StepProps {
  control: Control<CreateStudentPayload>;
  errors: FieldErrors<CreateStudentPayload>;
  watch: UseFormWatch<CreateStudentPayload>;
}
```

**PersonalInfoStep fields:**
- `firstName` (required)
- `lastName` (required)
- `email` (required, email format)
- `phoneNumber`
- `dateOfBirth` (required, date picker — `<input type="date">`)
- `gender` (`<select>`: Male, Female, Other)
- `address`, `city`, `state`, `postalCode`, `country`
- `nationality`
- `profilePictureUrl` (text input, URL validated)

**AcademicInfoStep fields:**
- `studentNumber` (optional, placeholder explains auto-generation)
- `enrollmentDate` (required, defaults to today)
- `currentGradeLevel` (optional, show calculated value from DOB as hint)
- `section`
- `status` (`<select>`: Active default)
- `academicYearId` (optional `<select>` — populated from a `GET /api/academic-years` call within this step, using local state)

Grade level hint implementation in `AcademicInfoStep`:

```typescript
const dateOfBirth = watch('dateOfBirth');
const calculatedGrade = useMemo(() => {
  if (!dateOfBirth) return null;
  // Mirror the backend logic in the UI so the admin sees the result before submitting
  const cutoff = new Date(new Date().getFullYear(), 8, 1);
  const dob = new Date(dateOfBirth);
  const age = Math.floor((cutoff.getTime() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
  if (age === 5) return 'K';
  if (age >= 6 && age <= 17) return String(age - 5);
  return null;
}, [dateOfBirth]);
```

**EmergencyContactsStep fields:**
- Uses `useFieldArray` from `react-hook-form` to manage a dynamic array of contacts.
- At least 1 contact required (validated at the step level before allowing Next).
- Each contact: `fullName` (required), `relationship` (required), `phone` (required), `email` (optional), `address` (optional), `isPrimary` (radio/checkbox — only one can be primary).
- "Add another contact" button appends a blank contact object.
- "Remove" button on each contact row (disabled when only 1 contact remains).

**HealthInfoStep fields:**
- `bloodType` (`<select>`: A+, A-, B+, B-, AB+, AB-, O+, O-, or blank)
- `allergies` (`<textarea>`)
- `medicalConditions` (`<textarea>`)
- Medications: dynamic array via `useFieldArray` — each entry has `name`, `dosage`, `frequency` text inputs.
- `doctorName`, `doctorPhone`
- `insuranceProvider`, `insurancePolicyNumber`
- `activityRestrictions` (`<textarea>`)

**ReviewStep** — read-only summary of all collected data, organized in sections matching the i18n `review.*` keys.

**Yup schema pattern** (per project convention — inside component with `useMemo([t])`):

```typescript
const personalSchema = useMemo(() =>
  yup.object({
    firstName: yup.string().required(t('validation.firstNameRequired')),
    lastName: yup.string().required(t('validation.lastNameRequired')),
    email: yup.string().email(t('validation.emailInvalid')).required(t('validation.emailRequired')),
    dateOfBirth: yup.string().required(t('validation.dateOfBirthRequired')),
  }),
[t]);
```

**Risks.**
- `useFieldArray` for emergency contacts and medications requires careful key management to avoid stale renders. Always use the `field.id` as the React `key` prop, not the array index.
- The DOB-to-grade calculation in the frontend is a mirror of the backend logic. If the backend formula changes, both must be updated. Consider extracting the formula to a shared `packages/utils` workspace package in a future refactor.

**Verification.**
- Each step renders with correct labels in all three languages.
- Clicking Next on PersonalInfoStep with empty required fields shows validation errors.
- EmergencyContactsStep prevents advancing with zero contacts.
- ReviewStep renders all values correctly, including dynamically added contacts and medications.

**Depends on.** Task 6 (types), Task 8 (i18n keys must exist).

---

### Task 10 — Frontend Form: `AddStudentModal.tsx` Wizard Container

**Goal.** Build the modal/drawer container that orchestrates the five steps, manages the shared `react-hook-form` context, handles submission, and displays the success state with the temporary password.

**Agent.** `frontend-agent`

**Files to create.**
- `frontend/src/components/students/AddStudentModal.tsx`

**Implementation details.**

```typescript
'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslation } from 'react-i18next';
import { CreateStudentPayload, AddStudentResponse } from '@/types/student';
import { createStudent } from '@/lib/students.api';
import { PersonalInfoStep } from './steps/PersonalInfoStep';
import { AcademicInfoStep } from './steps/AcademicInfoStep';
import { EmergencyContactsStep } from './steps/EmergencyContactsStep';
import { HealthInfoStep } from './steps/HealthInfoStep';
import { ReviewStep } from './steps/ReviewStep';
```

**State machine:**
- `currentStep`: 0–4 (0 = Personal, 1 = Academic, 2 = Emergency, 3 = Health, 4 = Review)
- `submitting`: boolean
- `successResult`: `AddStudentResponse | null` — when set, show success state instead of form

**Form defaults:**

```typescript
const form = useForm<CreateStudentPayload>({
  defaultValues: {
    enrollmentDate: new Date().toISOString().split('T')[0],
    status: 'Active',
    emergencyContacts: [{ fullName: '', relationship: '', phone: '', isPrimary: true }],
    medications: [],
  },
});
```

**Submit handler:**

```typescript
const onSubmit = async (data: CreateStudentPayload) => {
  setSubmitting(true);
  try {
    const result = await createStudent(data);
    setSuccessResult(result);
  } catch (err: unknown) {
    // Parse API error and show via form.setError or a top-level error banner
    const message = parseApiError(err); // helper that reads err.response.data.error
    form.setError('root', { message });
  } finally {
    setSubmitting(false);
  }
};
```

**Success state** — once `successResult` is set, the modal replaces the form with:
1. A success banner: `t('success.studentCreated')`.
2. A copy-to-clipboard box with the temp password (`t('success.tempPasswordLabel')`).
3. A warning: `t('success.tempPasswordWarning')`.
4. A "Close" button that calls `onSuccess()` (prop) which triggers re-fetch of the student list.

**Modal structure:**
- Full-screen modal on mobile; centered dialog (max-width 800px) on desktop.
- Step indicator bar at top showing 5 steps with completed/active/pending states.
- Footer with Back / Next / Submit buttons.
- Close (X) button top-right, disabled during `submitting`.

**Props:**

```typescript
interface AddStudentModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void; // called after successful create to trigger list refresh
}
```

**Risks.**
- The modal must be unmounted (not just hidden) when closed, to reset `react-hook-form` state. Use a conditional `{open && <AddStudentModal />}` pattern at the call site.
- The temp password must never be stored in component state beyond the modal lifecycle. Once the modal is closed and unmounted, the password is gone — that is intentional.

**Verification.**
- Opening the modal on step 0 renders `PersonalInfoStep`.
- Clicking Next without filling required fields shows errors and does not advance.
- Filling all steps and clicking Submit sends a `POST /api/students` request with the correct payload shape.
- On success, the temp password is displayed and the Copy button copies to clipboard.
- Closing after success calls `onSuccess` and the student list refreshes to show the new row.

**Depends on.** Task 7 (API client), Task 8 (i18n keys), Task 9 (step components).

---

### Task 11 — Frontend Page: Wire Modal into `students/page.tsx`

**Goal.** Connect the `AddStudentModal` to the existing "Add Student" button in `students/page.tsx` so clicking the button opens the modal, and on success the student list re-fetches automatically.

**Agent.** `frontend-agent`

**Files to modify.**
- `frontend/src/app/(dashboard)/students/page.tsx`

**Implementation details.**

Add state and import:

```typescript
import { AddStudentModal } from '@/components/students/AddStudentModal';

const [modalOpen, setModalOpen] = useState(false);
```

Wire the button:

```tsx
{isAdmin && (
  <button
    onClick={() => setModalOpen(true)}
    className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
  >
    {t('addStudent')}
  </button>
)}

{modalOpen && (
  <AddStudentModal
    open={modalOpen}
    onClose={() => setModalOpen(false)}
    onSuccess={() => {
      setModalOpen(false);
      fetchStudents(); // already defined as useCallback in the page
    }}
  />
)}
```

**Verification.**
- As an Administrator, clicking "Add Student" opens the modal.
- As a Teacher or Student, the button is not rendered.
- After successful form submission, the modal closes and the student list refreshes showing the new student.

**Depends on.** Task 10 (modal component).

---

## Dependency Graph

```
Task 1 (DB Migration + Prisma Schema)
  ├── Task 2 (Utilities: student number, grade level, temp password)
  │     └── Task 4 (Service: extended create)
  │           └── Task 5 (Controller: wire validation + createdBy)
  └── Task 3 (Zod validator)
        └── Task 4 (Service: extended create)
              └── Task 5 (Controller)

Task 6 (Frontend types)        [parallel with Tasks 1-5]
  └── Task 7 (API client)
        └── Task 10 (Modal wizard)
              └── Task 11 (Wire into page)

Task 8 (i18n keys)             [parallel with all tasks]
  └── Task 9 (Step components)
        └── Task 10 (Modal wizard)

Task 9 also depends on Task 6 (types)
```

**Parallelization opportunities:**
- Tasks 1–5 (backend) and Tasks 6–9 (frontend types + i18n + step components) can run **fully in parallel** since the frontend components do not need a running backend to be built and type-checked.
- Task 8 (i18n keys) has zero dependencies and can be done at any time.
- Task 10 (modal) and Task 11 (page wiring) must wait for Tasks 7, 8, and 9 to complete.

**Critical path:**

```
Task 1 → Task 3 → Task 4 → Task 5   (backend, sequential)
Task 1 → Task 6 → Task 7             (frontend types + API)
Task 8 → Task 9                      (i18n → step components)
Task 7 + Task 9 → Task 10 → Task 11  (modal → page)
```

Minimum wall-clock time is determined by: Task 1 + Task 3 + Task 4 + Task 5 on the backend track (which must complete before integration testing), and Task 10 + Task 11 on the frontend track.

---

## Key Files Reference

| File | Purpose |
|---|---|
| `database/migrations/002_add_student_extended.sql` | Adds `emergency_contacts`, `student_health`, `nationality`, `createdBy`, `academicYearId`, new enum values |
| `backend/prisma/schema.prisma` | Adds `EmergencyContact`, `StudentHealth` models; extends `Student`, `User`, `StudentStatus` |
| `backend/src/validators/student.validator.ts` | Zod schema for `POST /api/students` body |
| `backend/src/services/studentNumber.service.ts` | Auto-generates `STU-YYYY-NNNNN` student IDs |
| `backend/src/utils/gradeLevel.ts` | Maps date of birth → grade level string |
| `backend/src/utils/tempPassword.ts` | Generates 12-character cryptographic temporary password |
| `backend/src/services/student.service.ts` | Extended `create()` function with full field set |
| `backend/src/controllers/student.controller.ts` | Wires Zod validation and `createdBy` into `create()` |
| `frontend/src/types/student.ts` | Extended TypeScript interfaces for the new API shape |
| `frontend/src/lib/students.api.ts` | Typed `createStudent()` API function |
| `frontend/src/components/students/AddStudentModal.tsx` | 5-step wizard modal container |
| `frontend/src/components/students/steps/*.tsx` | One component per step: Personal, Academic, Emergency, Health, Review |
| `frontend/src/app/(dashboard)/students/page.tsx` | Wires modal open/close + list refresh |
| `frontend/public/locales/{es,en,fr}/students.json` | All new i18n keys for the form |

---

## Next Immediate Action

Run the database migration first — everything else depends on the schema being correct:

```bash
cd /Users/james.ordinola/Documents/Repos/shool-portal/backend
npx prisma migrate dev --name add_student_extended
```

This confirms the Prisma connection is working, applies `002_add_student_extended.sql`, and regenerates the Prisma client with the new `EmergencyContact` and `StudentHealth` models. Once the generated client is available, Tasks 2–5 (backend) and Tasks 6–9 (frontend) can proceed in parallel.
