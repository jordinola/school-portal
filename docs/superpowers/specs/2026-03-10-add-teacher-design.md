# Add Teacher Feature — Design Spec

**Date:** 2026-03-10
**Branch:** feat-004-add-student-full-form
**Status:** Approved

---

## Overview

Enable administrators to add new teachers through a multi-step modal form, consistent with the existing Add Student feature. The feature spans backend validation, employee number generation, frontend modal, and i18n.

---

## Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Form structure | 2-step wizard + review | Consistent with student pattern, extensible |
| Employee number | `TCH-{YYYY}-{4-digit sequence}` e.g. `TCH-2026-0042` | Human-readable, year-grouped, sequential |
| Number generation | Query max + increment | Simple, no extra schema objects, low concurrency risk |
| Temp password | Shown once on success, hashed in DB | Same as student flow; future admin reset feature will handle recovery |
| Styling | Reuse existing modal, buttons, icons from AddStudentModal | No new design system pieces |

---

## Backend

### Validator — `backend/src/validators/teacher.validator.ts`
New file using Zod, mirroring `student.validator.ts`.

**Required fields:** `firstName`, `lastName`, `email`, `employmentType`, `hireDate`, `status`

**Optional fields:** `phoneNumber`, `dateOfBirth`, `gender`, `address`, `city`, `state`, `postalCode`, `country`, `nationality`, `department`, `specialization`, `qualification`, `yearsOfExperience`

### Service — `backend/src/services/teacher.service.ts`
Update `create()` to auto-generate `employeeNumber`:
1. Query existing employee numbers matching `TCH-{current year}-XXXX`
2. Find the max sequence number
3. Increment by 1, zero-pad to 4 digits
4. Generate temp password, create `User` + `Teacher` atomically via `$transaction`
5. Return `{ teacher, user, tempPassword }`

### Controller — `backend/src/controllers/teacher.controller.ts`
Wire `createTeacherSchema` validation into the `create()` handler before calling the service (currently passes raw `req.body`).

### Response shape
```ts
{
  teacher: Teacher;
  user: { userId: number; username: string; email: string; firstName: string; lastName: string; };
  tempPassword: string;
}
```

---

## Frontend

### New files

| File | Purpose |
|---|---|
| `src/components/teachers/AddTeacherModal.tsx` | Modal shell — manages step state (1→2→review→success), same structure as `AddStudentModal` |
| `src/components/teachers/steps/PersonalInfoStep.tsx` | Step 1 — firstName, lastName, email, phone, DOB, gender, address, city, state, postalCode, country, nationality |
| `src/components/teachers/steps/ProfessionalInfoStep.tsx` | Step 2 — department, specialization, qualification, yearsOfExperience, employmentType, hireDate, status |
| `src/components/teachers/steps/ReviewStep.tsx` | Step 3 — summary of all entered data before submit |
| `src/lib/teachers.api.ts` | `createTeacher(payload: CreateTeacherPayload)` using the configured axios client |

### Modified files

| File | Change |
|---|---|
| `src/types/teacher.ts` | Add `CreateTeacherPayload` and `AddTeacherResponse` types |
| `src/app/(dashboard)/teachers/page.tsx` | Wire existing "Add Teacher" button to open `AddTeacherModal`; refresh list on success |

### Success screen
After creation, display temp password in a highlighted box (same warning style as student flow): "Share this with the teacher. It cannot be retrieved later." Show the auto-generated employee number.

### TypeScript patterns to follow
- Use `yupResolver(schema) as unknown as Resolver<FormType>` for react-hook-form + Yup
- Reuse same modal wrapper, step indicator component, button variants, and icons as `AddStudentModal`

---

## i18n

Expand `teachers.json` in all three locales (`en`, `es`, `fr`) to mirror the structure of `students.json`:

```json
{
  "addTeacher": "Add Teacher",
  "steps": { "personal": "...", "professional": "...", "review": "..." },
  "form": { "firstName": "...", "department": "...", ... },
  "validation": { "firstNameRequired": "...", "emailRequired": "...", ... },
  "success": { "title": "...", "employeeNumber": "...", "tempPassword": "...", "tempPasswordWarning": "..." }
}
```

---

## Out of Scope

- Assigning classes to a teacher during creation (can be done from the teacher detail page)
- Admin password reset (separate future feature covering both students and teachers)
- Email delivery of temp password
