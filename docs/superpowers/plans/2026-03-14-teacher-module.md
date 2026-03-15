# Teacher Module Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete Teacher CRUD with modal-based edit/delete, collapsible filter panel, i18n-first labels (EN/ES/FR), derived course display, and read-only tutor section badge.

**Architecture:** Backend endpoints extended with new filter params and richer includes; frontend components updated to be i18n-first; new `DeleteTeacherModal` component introduced; no schema changes required.

**Tech Stack:** Next.js 16 App Router, TypeScript (strict), Tailwind CSS v4, react-i18next, react-hook-form + yup, Express 5, Prisma 7.

---

## File Map

| File | Change |
|---|---|
| `backend/src/services/teacher.service.ts` | Add `employmentType`/`status` to `TeacherFilters`; extend `findById` + `getClasses` includes |
| `backend/src/controllers/teacher.controller.ts` | Extract + pass `employmentType` and `status` query params |
| `frontend/public/locales/en/teachers.json` | Add ~20 new translation keys |
| `frontend/public/locales/es/teachers.json` | Add ~20 new translation keys (Spanish) |
| `frontend/public/locales/fr/teachers.json` | Add ~20 new translation keys (French) |
| `frontend/src/types/teacher.ts` | Add `TutoredSection` interface; extend `Teacher` and `TeacherClass` |
| `frontend/src/components/teachers/TeacherForm.tsx` | Replace all hardcoded EN strings with `t()` keys; add `useTranslation` |
| `frontend/src/components/teachers/DeleteTeacherModal.tsx` | **New** — confirmation modal for deactivating a teacher |
| `frontend/src/components/teachers/TeacherCard.tsx` | Refactor from `<Link>` wrapper to `<div>`; add admin Edit/Delete buttons |
| `frontend/src/app/(dashboard)/teachers/page.tsx` | Add collapsible filter panel; wire edit modal + delete modal state |
| `frontend/src/app/(dashboard)/teachers/[id]/page.tsx` | Add tutor badge, Courses tab, Edit/Delete buttons; fix EMPLOYMENT_LABELS to use `t()` |

---

## Chunk 1: Backend — Filters + Rich Includes

### Task 0: Auto-generate `employeeNumber` on teacher creation

**Files:**
- Modify: `backend/src/services/teacher.service.ts`

`employeeNumber` uses the format `TCH-YYYY-NNNN` (e.g. `TCH-2026-0001`). `YYYY` = current year, `NNNN` = 4-digit zero-padded sequential counter scoped to that year (4 digits keeps lexicographic DESC sort correct past sequence 999). It is set only on creation and is never updated.

- [ ] **Step 1: Add `generateEmployeeNumber` helper function**

  Add this function to `teacher.service.ts`, above the `findAll` function:

  ```typescript
  async function generateEmployeeNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `TCH-${year}-`;

    const last = await prisma.teacher.findFirst({
      where: { employeeNumber: { startsWith: prefix } },
      orderBy: { employeeNumber: 'desc' },
    });

    let seq = 1;
    if (last) {
      const parts = last.employeeNumber.split('-');
      const lastSeq = parseInt(parts[2], 10);
      if (!isNaN(lastSeq)) seq = lastSeq + 1;
    }

    return `${prefix}${String(seq).padStart(3, '0')}`;
  }
  ```

- [ ] **Step 2: Remove `employeeNumber` from `CreateTeacherInput`**

  In the `CreateTeacherInput` interface, delete the `employeeNumber` field:

  ```typescript
  // Remove this line:
  employeeNumber: string;
  ```

- [ ] **Step 3: Use `generateEmployeeNumber()` in the `create` function**

  Inside `create`, replace the `existing` duplicate-check block and the `employeeNumber` data field:

  ```typescript
  // Remove:
  const existing = await prisma.teacher.findUnique({
    where: { employeeNumber: input.employeeNumber },
  });
  if (existing) throw new Error(`Employee number ${input.employeeNumber} already exists`);

  // Add before the existingUser check:
  const employeeNumber = await generateEmployeeNumber();
  ```

  In the `tx.teacher.create` data block, replace `employeeNumber: input.employeeNumber` with:

  ```typescript
  employeeNumber,
  ```

- [ ] **Step 4: Remove `employeeNumber` from the `update` function**

  The `update` function accepts `Partial<CreateTeacherInput>`. Since `employeeNumber` is now removed from `CreateTeacherInput`, it is automatically excluded from updates. Verify the `tx.teacher.update` data block does **not** reference `employeeNumber` (it currently does not — confirm and leave unchanged).

- [ ] **Step 5: Verify TypeScript compiles**

  ```bash
  cd backend && pnpm tsc --noEmit
  ```

  Expected: no errors.

- [ ] **Step 6: Manual smoke test**

  Call `POST /api/teachers` without an `employeeNumber` field. The created teacher should have `employeeNumber` like `TCH-2026-001`. Create a second teacher — should be `TCH-2026-002`.

- [ ] **Step 7: Commit**

  ```bash
  git add backend/src/services/teacher.service.ts
  git commit -m "feat(backend): auto-generate teacher employeeNumber in TCH-YYYY-NNN format"
  ```

---

### Task 1: Extend `TeacherFilters` and `findAll` with `employmentType` and `status`

**Files:**
- Modify: `backend/src/services/teacher.service.ts`

- [ ] **Step 1: Update `TeacherFilters` interface**

  In `teacher.service.ts`, find the `export interface TeacherFilters` block and replace it:

  ```typescript
  export interface TeacherFilters {
    search?: string;
    schoolLevelId?: number;
    departmentId?: number;
    employmentType?: string;
    status?: string;
    page?: number;
    limit?: number;
  }
  ```

- [ ] **Step 2: Update `findAll` to apply new filters**

  In `findAll`, after the existing `if (departmentId)` check, add:

  ```typescript
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if (filters.employmentType) where.employmentType = filters.employmentType as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if (filters.status) where.status = filters.status as any;
  ```

- [ ] **Step 3: Verify TypeScript compiles**

  ```bash
  cd backend && pnpm tsc --noEmit
  ```

  Expected: no errors.

- [ ] **Step 4: Commit**

  ```bash
  git add backend/src/services/teacher.service.ts
  git commit -m "feat(backend): add employmentType and status filters to teacher findAll"
  ```

---

### Task 2: Extend `findById` to include `tutoredSections`

**Files:**
- Modify: `backend/src/services/teacher.service.ts`

- [ ] **Step 1: Add `tutoredSections` to the `findById` Prisma include**

  In `findById`, inside the `include` block after `classes: { ... }`, add:

  ```typescript
  tutoredSections: {
    include: {
      gradeLevel: {
        select: { gradeLevelId: true, levelName: true },
      },
      academicYear: {
        select: { academicYearId: true, yearName: true },
      },
    },
  },
  ```

- [ ] **Step 2: Verify TypeScript compiles**

  ```bash
  cd backend && pnpm tsc --noEmit
  ```

  Expected: no errors.

- [ ] **Step 3: Commit**

  ```bash
  git add backend/src/services/teacher.service.ts
  git commit -m "feat(backend): include tutoredSections in teacher findById"
  ```

---

### Task 3: Extend `getClasses` to include `section`

**Files:**
- Modify: `backend/src/services/teacher.service.ts`

- [ ] **Step 1: Add `section` to `getClasses` Prisma include**

  In `getClasses`, replace the existing `include`:

  ```typescript
  // Before:
  include: { course: true, term: true },

  // After:
  include: {
    course: true,
    term: true,
    section: {
      select: {
        sectionName: true,
        gradeLevel: { select: { levelName: true } },
      },
    },
  },
  ```

- [ ] **Step 2: Verify TypeScript compiles**

  ```bash
  cd backend && pnpm tsc --noEmit
  ```

  Expected: no errors.

- [ ] **Step 3: Commit**

  ```bash
  git add backend/src/services/teacher.service.ts
  git commit -m "feat(backend): include section info in teacher getClasses"
  ```

---

### Task 4: Update `list` controller to pass `employmentType` and `status`

**Files:**
- Modify: `backend/src/controllers/teacher.controller.ts`

- [ ] **Step 1: Extract new params from query string**

  In the `list` function, after the existing `departmentId` extraction, add:

  ```typescript
  const employmentType = req.query['employmentType'] as string | undefined;
  const status = req.query['status'] as string | undefined;
  ```

- [ ] **Step 2: Pass new params to `findAll`**

  Update the `teacherService.findAll` call:

  ```typescript
  const result = await teacherService.findAll({
    search,
    schoolLevelId,
    departmentId,
    employmentType,
    status,
    page,
    limit,
  });
  ```

- [ ] **Step 3: Verify TypeScript compiles**

  ```bash
  cd backend && pnpm tsc --noEmit
  ```

  Expected: no errors.

- [ ] **Step 4: Manual smoke test**

  Start the backend and call:
  ```
  GET /api/teachers?status=Active&employmentType=FullTime
  ```
  Expected: returns only Active Full-time teachers.

- [ ] **Step 5: Commit**

  ```bash
  git add backend/src/controllers/teacher.controller.ts
  git commit -m "feat(backend): pass employmentType and status filters from controller to service"
  ```

---

## Chunk 2: i18n Keys + TeacherForm Labels

### Task 5: Add new translation keys to all three locale files

**Files:**
- Modify: `frontend/public/locales/en/teachers.json`
- Modify: `frontend/public/locales/es/teachers.json`
- Modify: `frontend/public/locales/fr/teachers.json`

- [ ] **Step 1: Add keys to `en/teachers.json`**

  Append inside the JSON object (before the closing `}`):

  ```json
  "edit": "Edit",
  "deactivate": "Deactivate",
  "confirmDeactivate": "Deactivate teacher?",
  "deactivateDescription": "This will set {{name}} to Resigned. An admin can reverse this.",
  "deactivateSuccess": "Teacher deactivated successfully.",
  "filters": "Filters",
  "activeFilters": "{{count}} active",
  "clearFilters": "Clear filters",
  "allDepartments": "All Departments",
  "allSchoolLevels": "All School Levels",
  "allStatuses": "All Statuses",
  "allEmploymentTypes": "All Employment Types",
  "tutoredSection": "Tutor",
  "noTutoredSection": "No section assigned",
  "tabCourses": "Courses",
  "coursesSubtitle": "Courses are derived from assigned classes. To assign courses, create a class from the Courses module.",
  "noCoursesTitle": "No courses assigned",
  "noCoursesDescription": "This teacher has no classes assigned at the moment.",
  "course": "Course",
  "term": "Term",
  "currentTerm": "Current",
  "section": "Section",
  "firstName": "First Name",
  "lastName": "Last Name",
  "phoneNumber": "Phone Number",
  "schoolLevel": "School Level",
  "selectSchoolLevel": "— Select school level —",
  "selectDepartment": "— Select department —",
  "selectEmploymentType": "— Select —",
  "optional": "optional",
  "saving": "Saving…",
  "saveChanges": "Save Changes",
  "cancel": "Cancel",
  "status": "Status",
  "active": "Active",
  "inactive": "Inactive",
  "onLeave": "On Leave",
  "resigned": "Resigned"
  ```

- [ ] **Step 2: Add keys to `es/teachers.json`**

  Append inside the JSON object:

  ```json
  "edit": "Editar",
  "deactivate": "Desactivar",
  "confirmDeactivate": "¿Desactivar profesor?",
  "deactivateDescription": "Esto marcará a {{name}} como Resignado. Un administrador puede revertirlo.",
  "deactivateSuccess": "Profesor desactivado exitosamente.",
  "filters": "Filtros",
  "activeFilters": "{{count}} activos",
  "clearFilters": "Limpiar filtros",
  "allDepartments": "Todos los Departamentos",
  "allSchoolLevels": "Todos los Niveles",
  "allStatuses": "Todos los Estados",
  "allEmploymentTypes": "Todos los Tipos",
  "tutoredSection": "Tutor",
  "noTutoredSection": "Sin sección asignada",
  "tabCourses": "Cursos",
  "coursesSubtitle": "Los cursos se derivan de las clases asignadas. Para asignar cursos, crea una clase desde el módulo de Cursos.",
  "noCoursesTitle": "Sin cursos asignados",
  "noCoursesDescription": "Este profesor no tiene clases asignadas en este momento.",
  "course": "Curso",
  "term": "Período",
  "currentTerm": "Actual",
  "section": "Sección",
  "firstName": "Nombre",
  "lastName": "Apellido",
  "phoneNumber": "Número de Teléfono",
  "schoolLevel": "Nivel Escolar",
  "selectSchoolLevel": "— Selecciona nivel escolar —",
  "selectDepartment": "— Selecciona departamento —",
  "selectEmploymentType": "— Seleccionar —",
  "optional": "opcional",
  "saving": "Guardando…",
  "saveChanges": "Guardar Cambios",
  "cancel": "Cancelar",
  "status": "Estado",
  "active": "Activo",
  "inactive": "Inactivo",
  "onLeave": "De Licencia",
  "resigned": "Resignado"
  ```

- [ ] **Step 3: Add keys to `fr/teachers.json`**

  Append inside the JSON object:

  ```json
  "edit": "Modifier",
  "deactivate": "Désactiver",
  "confirmDeactivate": "Désactiver le professeur ?",
  "deactivateDescription": "Cela définira {{name}} comme Démissionnaire. Un administrateur peut annuler cela.",
  "deactivateSuccess": "Professeur désactivé avec succès.",
  "filters": "Filtres",
  "activeFilters": "{{count}} actif(s)",
  "clearFilters": "Effacer les filtres",
  "allDepartments": "Tous les Départements",
  "allSchoolLevels": "Tous les Niveaux",
  "allStatuses": "Tous les Statuts",
  "allEmploymentTypes": "Tous les Types",
  "tutoredSection": "Tuteur",
  "noTutoredSection": "Aucune section assignée",
  "tabCourses": "Cours",
  "coursesSubtitle": "Les cours sont dérivés des classes assignées. Pour assigner des cours, créez une classe depuis le module Cours.",
  "noCoursesTitle": "Aucun cours assigné",
  "noCoursesDescription": "Ce professeur n'a aucune classe assignée pour le moment.",
  "course": "Cours",
  "term": "Période",
  "currentTerm": "En cours",
  "section": "Section",
  "firstName": "Prénom",
  "lastName": "Nom",
  "phoneNumber": "Numéro de téléphone",
  "schoolLevel": "Niveau scolaire",
  "selectSchoolLevel": "— Sélectionner un niveau —",
  "selectDepartment": "— Sélectionner un département —",
  "selectEmploymentType": "— Sélectionner —",
  "optional": "optionnel",
  "saving": "Enregistrement…",
  "saveChanges": "Enregistrer",
  "cancel": "Annuler",
  "status": "Statut",
  "active": "Actif",
  "inactive": "Inactif",
  "onLeave": "En congé",
  "resigned": "Démissionnaire"
  ```

- [ ] **Step 4: Verify JSON is valid**

  ```bash
  node -e "require('./frontend/public/locales/en/teachers.json'); require('./frontend/public/locales/es/teachers.json'); require('./frontend/public/locales/fr/teachers.json'); console.log('OK')"
  ```

  Expected: `OK`

- [ ] **Step 5: Commit**

  ```bash
  git add frontend/public/locales/en/teachers.json \
          frontend/public/locales/es/teachers.json \
          frontend/public/locales/fr/teachers.json
  git commit -m "feat(i18n): add teacher module translation keys for EN, ES, FR"
  ```

---

### Task 6: Replace hardcoded English strings in `TeacherForm.tsx`

**Files:**
- Modify: `frontend/src/components/teachers/TeacherForm.tsx`

`TeacherForm` currently has no `useTranslation` call and all labels are hardcoded in English.

- [ ] **Step 1: Remove `employeeNumber` from the form schema, type, and JSX**

  `employeeNumber` is now auto-generated — it must not appear in the add or edit form.

  In the Yup schema (currently outside the component, will be moved in Step 2), remove:
  ```typescript
  // Remove:
  employeeNumber: yup.string().required('Employee number is required'),
  ```

  In the `TeacherFormValues` type, remove:
  ```typescript
  // Remove:
  employeeNumber: string;
  ```

  In `defaultValues` inside `useForm`, remove:
  ```typescript
  // Remove:
  employeeNumber: '',
  ```

  In the JSX, remove the entire `employeeNumber` field block (the `<div className="flex flex-col gap-1">` containing the `Employee Number` label and input, and its error message).

  In the `onSubmit` payload, remove:
  ```typescript
  // Remove:
  employeeNumber: values.employeeNumber,
  ```

  After this step, the `TeacherFormValues` type no longer has `employeeNumber`, and the `defaultValues` passed from parent components (list page and detail page edit modals) must also drop the `employeeNumber` field — update those in Task 9 Step 9 and Task 11 Step 8 accordingly (remove `employeeNumber: editingTeacher.employeeNumber` and `employeeNumber: teacher.employeeNumber` from the `defaultValues` objects).

- [ ] **Step 2: Add `useTranslation` import and hook**

  At the top of the file, add to the imports:

  ```typescript
  import { useTranslation } from 'react-i18next';
  ```

  Inside `TeacherForm` function body (before `const isEdit`), add:

  ```typescript
  const { t } = useTranslation('teachers');
  ```

- [ ] **Step 2: Replace all hardcoded label strings in the form**

  Replace every hardcoded English label with a `t()` call. Full replacements (search for the exact string on the left, replace with the expression on the right). **Keys marked with (exists) are already in all 3 locale files — no need to add them again, just use `t()` instead of the hardcoded string.**

  | Hardcoded string | Replace with | Note |
  |---|---|---|
  | `'First Name'` (label text) | `{t('firstName')}` | new key (added in Task 5) |
  | `'Last Name'` (label text) | `{t('lastName')}` | new key (added in Task 5) |
  | `'Email'` (label text) | `{t('email')}` | (exists) |
  | `'Phone Number'` (label text) | `{t('phoneNumber')}` | new key (added in Task 5) |
  | `'Hire Date'` (label text) | `{t('hireDate')}` | (exists) |
  | `'School Level'` (label text) | `{t('schoolLevel')}` | new key (added in Task 5) |
  | `'— Select school level —'` (option) | `{t('selectSchoolLevel')}` | new key (added in Task 5) |
  | `'Department'` (label text) | `{t('department')}` | (exists) |
  | `'(optional)'` (span text) | `({t('optional')})` | new key (added in Task 5) |
  | `'— Select department —'` (option) | `{t('selectDepartment')}` | new key (added in Task 5) |
  | `'Specialization'` (label text) | `{t('specialization')}` | (exists) |
  | `'Qualification'` (label text) | `{t('qualification')}` | (exists) |
  | `'Years of Experience'` (label text) | `{t('yearsOfExperience')}` | (exists) |
  | `'Employment Type'` (label text) | `{t('employmentType')}` | (exists) |
  | `'— Select —'` (option) | `{t('selectEmploymentType')}` | new key (added in Task 5) |
  | `'Full-time'` (option) | `{t('fullTime')}` | (exists) |
  | `'Part-time'` (option) | `{t('partTime')}` | (exists) |
  | `'Contract'` (option) | `{t('contract')}` | (exists) |
  | `'Status'` (label text) | `{t('status')}` | new key (added in Task 5) |
  | `'Active'` (option) | `{t('active')}` | new key (added in Task 5) |
  | `'Inactive'` (option) | `{t('inactive')}` | new key (added in Task 5) |
  | Also add options for `'OnLeave'` → `{t('onLeave')}` and `'Resigned'` → `{t('resigned')}` to the Status select so all valid values are representable | — | new keys (added in Task 5) |
  | `'Saving…'` (button text) | `{t('saving')}` | new key (added in Task 5) |
  | `'Save Changes'` (button text) | `{t('saveChanges')}` | new key (added in Task 5) |
  | `'Add Teacher'` (button text) | `{t('addTeacher')}` | (exists) |
  | `'Cancel'` (button text) | `{t('cancel')}` | new key (added in Task 5) |

  Also update the `TeacherFormValues` type at the top of `TeacherForm.tsx` to include all valid status values:

  ```typescript
  // In TeacherFormValues type, replace:
  status?: 'Active' | 'Inactive';
  // with:
  status?: 'Active' | 'Inactive' | 'OnLeave' | 'Resigned';
  ```

  And replace the Yup validation messages with i18n-aware strings. The schema is currently defined **outside** the component. Move it **inside** the component function body so `t()` is in scope, and add `useMemo` to avoid recreating it on every render:

  ```typescript
  export function TeacherForm({ teacherId, defaultValues, onSuccess, onCancel }: TeacherFormProps) {
    const { t } = useTranslation('teachers');

    const schema = useMemo(
      () =>
        yup.object({
          firstName: yup.string().required(t('firstNameRequired')),
          lastName: yup.string().required(t('lastNameRequired')),
          email: yup
            .string()
            .email(t('invalidEmail'))
            .required(t('emailRequired')),
          phoneNumber: yup.string().optional(),
          employeeNumber: yup.string().required(t('employeeNumberRequired')),
          hireDate: yup.string().required(t('hireDateRequired')),
          schoolLevelId: yup.number().nullable().optional(),
          departmentId: yup.number().nullable().optional(),
          specialization: yup.string().optional(),
          qualification: yup.string().optional(),
          yearsOfExperience: yup
            .number()
            .typeError(t('mustBeNumber'))
            .min(0)
            .nullable()
            .optional(),
          employmentType: yup
            .string()
            .oneOf(['FullTime', 'PartTime', 'Contract', ''])
            .optional(),
          status: yup.string().oneOf(['Active', 'Inactive', 'OnLeave', 'Resigned']).optional(),
        }),
      [t],
    );
    // rest of component unchanged...
  }
  ```

  Add `useMemo` to the React import at the top of the file.

  **Important:** The `useForm` call already uses `resolver: yupResolver(schema)`. Because `schema` is now declared with `const schema = useMemo(...)` **before** `useForm` in the function body, this reference continues to work without any change to the `useForm` call. Verify the `schema` declaration appears before `useForm` in the file after you make the move.

  **Note on `filterPanel`:** The spec's key list mentioned `filterPanel` but it is intentionally absent from the locale files — the filter panel toggle button uses the existing `filters` key. No `filterPanel` key is needed.

  Add these extra keys to all 3 locale files (append alongside the other new keys added in Task 5):

  **en:**
  ```json
  "firstNameRequired": "First name is required",
  "lastNameRequired": "Last name is required",
  "emailRequired": "Email is required",
  "invalidEmail": "Invalid email address",
  "hireDateRequired": "Hire date is required",
  "mustBeNumber": "Must be a number"
  ```

  **es:**
  ```json
  "firstNameRequired": "El nombre es obligatorio",
  "lastNameRequired": "El apellido es obligatorio",
  "emailRequired": "El correo es obligatorio",
  "invalidEmail": "Dirección de correo inválida",
  "hireDateRequired": "La fecha de contratación es obligatoria",
  "mustBeNumber": "Debe ser un número"
  ```

  **fr:**
  ```json
  "firstNameRequired": "Le prénom est requis",
  "lastNameRequired": "Le nom est requis",
  "emailRequired": "L'e-mail est requis",
  "invalidEmail": "Adresse e-mail invalide",
  "hireDateRequired": "La date d'embauche est requise",
  "mustBeNumber": "Doit être un nombre"
  ```

- [ ] **Step 3: Verify TypeScript compiles**

  ```bash
  cd frontend && pnpm tsc --noEmit
  ```

  Expected: no errors.

- [ ] **Step 4: Manual check**

  Start the frontend dev server (`pnpm dev` in `frontend/`). Open the Add Teacher modal. Switch the language to French or Spanish from the settings. All labels in the form should update.

- [ ] **Step 5: Commit**

  ```bash
  git add frontend/src/components/teachers/TeacherForm.tsx \
          frontend/public/locales/en/teachers.json \
          frontend/public/locales/es/teachers.json \
          frontend/public/locales/fr/teachers.json
  git commit -m "feat(i18n): replace hardcoded English strings in TeacherForm with t() keys"
  ```

---

## Chunk 3: DeleteTeacherModal + TeacherCard

### Task 7: Create `DeleteTeacherModal.tsx`

**Files:**
- Create: `frontend/src/components/teachers/DeleteTeacherModal.tsx`

- [ ] **Step 1: Create the component**

  ```typescript
  'use client';

  import { useState } from 'react';
  import { useTranslation } from 'react-i18next';
  import { Spinner } from '@/components/ui/Spinner';
  import { Alert } from '@/components/ui/Alert';
  import apiClient from '@/lib/axios';
  import { Teacher } from '@/types/teacher';

  interface DeleteTeacherModalProps {
    teacher: Teacher;
    onSuccess: () => void;
    onCancel: () => void;
  }

  export function DeleteTeacherModal({ teacher, onSuccess, onCancel }: DeleteTeacherModalProps) {
    const { t } = useTranslation('teachers');
    const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
    const [errorMessage, setErrorMessage] = useState('');

    const fullName = `${teacher.user.firstName} ${teacher.user.lastName}`;

    const handleConfirm = async () => {
      setStatus('loading');
      setErrorMessage('');
      try {
        await apiClient.delete(`/api/teachers/${teacher.teacherId}`);
        onSuccess();
      } catch (err: unknown) {
        const axiosError = err as { response?: { data?: { error?: string } } };
        setErrorMessage(axiosError.response?.data?.error ?? t('loadError'));
        setStatus('error');
      }
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/50" onClick={onCancel} />
        <div className="relative z-10 w-full max-w-md bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-text-primary">
            {t('confirmDeactivate')}
          </h2>
          <p className="text-sm text-text-secondary">
            {t('deactivateDescription', { name: fullName })}
          </p>
          {status === 'error' && <Alert variant="error" message={errorMessage} />}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={status === 'loading'}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors disabled:opacity-60"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={status === 'loading'}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 transition-colors disabled:opacity-60"
            >
              {status === 'loading' && <Spinner size="sm" />}
              {t('deactivate')}
            </button>
          </div>
        </div>
      </div>
    );
  }
  ```

- [ ] **Step 2: Verify TypeScript compiles**

  ```bash
  cd frontend && pnpm tsc --noEmit
  ```

  Expected: no errors.

- [ ] **Step 3: Commit**

  ```bash
  git add frontend/src/components/teachers/DeleteTeacherModal.tsx
  git commit -m "feat(teachers): add DeleteTeacherModal component"
  ```

---

### Task 8: Refactor `TeacherCard.tsx` — add Edit/Delete buttons

**Files:**
- Modify: `frontend/src/components/teachers/TeacherCard.tsx`

The card currently wraps entirely in `<Link>`. We need to convert to a `<div>` wrapper so admin action buttons can be added without nesting interactive elements inside an anchor.

- [ ] **Step 1: Update `TeacherCardProps` interface**

  ```typescript
  interface TeacherCardProps {
    teacher: Teacher;
    isAdmin?: boolean;
    onEdit?: (teacher: Teacher) => void;
    onDelete?: (teacher: Teacher) => void;
  }
  ```

- [ ] **Step 2: Rewrite the component**

  Full replacement of `TeacherCard`:

  ```typescript
  'use client';

  import Link from 'next/link';
  import { useTranslation } from 'react-i18next';
  import { Teacher } from '@/types/teacher';
  import { Badge } from '@/components/common/Badge';

  type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray';

  const EMPLOYMENT_COLORS: Record<string, BadgeVariant> = {
    FullTime: 'green',
    PartTime: 'blue',
    Contract: 'yellow',
  };

  interface TeacherCardProps {
    teacher: Teacher;
    isAdmin?: boolean;
    onEdit?: (teacher: Teacher) => void;
    onDelete?: (teacher: Teacher) => void;
  }

  export function TeacherCard({ teacher, isAdmin, onEdit, onDelete }: TeacherCardProps) {
    const { t } = useTranslation('teachers');
    const initials =
      `${teacher.user.firstName[0]}${teacher.user.lastName[0]}`.toUpperCase();

    const employmentLabel: Record<string, string> = {
      FullTime: t('fullTime'),
      PartTime: t('partTime'),
      Contract: t('contract'),
    };

    return (
      <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm hover:shadow-md transition-shadow p-5 space-y-3">
        {/* Avatar + name + admin actions */}
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0">
            {teacher.user.profilePictureUrl ? (
              <img
                src={teacher.user.profilePictureUrl}
                className="h-12 w-12 rounded-full object-cover"
                alt={`${teacher.user.firstName} ${teacher.user.lastName}`}
              />
            ) : (
              <div className="h-12 w-12 rounded-full bg-indigo-100 text-indigo-700 text-sm font-bold flex items-center justify-center">
                {initials}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-text-primary truncate">
              {teacher.user.firstName} {teacher.user.lastName}
            </p>
            <p className="text-xs text-text-muted">#{teacher.employeeNumber}</p>
          </div>
          {isAdmin && (
            <div className="flex gap-1 flex-shrink-0">
              <button
                type="button"
                onClick={() => onEdit?.(teacher)}
                className="p-1.5 rounded-md text-text-muted hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                title={t('edit')}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536M9 13l6.5-6.5a2 2 0 012.828 2.828L11.828 15.828a2 2 0 01-1.415.586H8v-2.414A2 2 0 019 13z" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => onDelete?.(teacher)}
                className="p-1.5 rounded-md text-text-muted hover:text-red-600 hover:bg-red-50 transition-colors"
                title={t('deactivate')}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {/* Department / specialization */}
        <div className="space-y-0.5">
          {teacher.department && (
            <p className="text-sm text-text-secondary truncate">{teacher.department}</p>
          )}
          {teacher.specialization && (
            <p className="text-xs text-text-muted truncate">{teacher.specialization}</p>
          )}
        </div>

        {/* Badges */}
        <div className="flex flex-wrap items-center gap-2">
          {teacher.employmentType && (
            <Badge
              variant={EMPLOYMENT_COLORS[teacher.employmentType] ?? 'gray'}
              label={employmentLabel[teacher.employmentType] ?? teacher.employmentType}
            />
          )}
          <Badge
            variant={teacher.status === 'Active' ? 'green' : 'gray'}
            label={teacher.status}
          />
        </div>

        {/* View profile link */}
        <Link
          href={`/teachers/${teacher.teacherId}`}
          className="block text-xs text-indigo-600 hover:underline font-medium pt-1"
        >
          {t('viewDetails')} → {/* 'viewDetails' already exists in all 3 locale files */}
        </Link>
      </div>
    );
  }
  ```

- [ ] **Step 3: Verify TypeScript compiles**

  ```bash
  cd frontend && pnpm tsc --noEmit
  ```

  Expected: no errors.

- [ ] **Step 4: Commit**

  ```bash
  git add frontend/src/components/teachers/TeacherCard.tsx
  git commit -m "feat(teachers): refactor TeacherCard to support admin edit/delete actions"
  ```

---

## Chunk 4: List Page — Filter Panel + Edit/Delete Modals

### Task 9: Update `teachers/page.tsx`

**Files:**
- Modify: `frontend/src/app/(dashboard)/teachers/page.tsx`

This task adds the collapsible filter panel, wires edit/delete modal state, and passes admin props to `TeacherCard`.

- [ ] **Step 1: Add new imports**

  Add to the existing imports:

  ```typescript
  import { DeleteTeacherModal } from '@/components/teachers/DeleteTeacherModal';
  ```

- [ ] **Step 2: Add `SchoolLevel` interface and new state**

  After the existing `Department` interface, add:

  ```typescript
  interface SchoolLevel {
    schoolLevelId: number;
    name: string; // confirmed: Prisma SchoolLevel.name field, same used in TeacherForm.tsx line 246
  }
  ```

  After the existing state declarations, add:

  ```typescript
  const [showFilters, setShowFilters] = useState(false);
  const [employmentType, setEmploymentType] = useState('');
  const [status, setStatus] = useState('');
  const [schoolLevelId, setSchoolLevelId] = useState('');
  const [schoolLevels, setSchoolLevels] = useState<SchoolLevel[]>([]);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [deletingTeacher, setDeletingTeacher] = useState<Teacher | null>(null);
  ```

- [ ] **Step 3: Fetch school levels on mount**

  In the existing `useEffect` that fetches departments, add a parallel fetch for school levels:

  ```typescript
  useEffect(() => {
    apiClient
      .get<{ data: Department[] }>('/api/departments')
      .then((r) => setDepartments(r.data.data))
      .catch(() => {/* non-critical */});
    apiClient
      .get<{ data: SchoolLevel[] }>('/api/school-levels')
      .then((r) => setSchoolLevels(r.data.data))
      .catch(() => {/* non-critical */});
  }, []);
  ```

- [ ] **Step 4: Add new filter params to `fetchTeachers`**

  In `fetchTeachers`, after the existing `if (departmentId)` line, add:

  ```typescript
  if (schoolLevelId) params.set('schoolLevelId', schoolLevelId);
  if (employmentType) params.set('employmentType', employmentType);
  if (status) params.set('status', status);
  ```

  Add the new state vars to the `useCallback` dependency array:

  ```typescript
  }, [page, search, departmentId, schoolLevelId, employmentType, status, refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps
  ```

- [ ] **Step 5: Compute active filter count**

  Add this derived value after the state declarations:

  ```typescript
  const activeFilterCount = [departmentId, schoolLevelId, employmentType, status].filter(Boolean).length;
  ```

- [ ] **Step 6: Add clear filters handler**

  ```typescript
  const clearFilters = () => {
    setDepartmentId('');
    setSchoolLevelId('');
    setEmploymentType('');
    setStatus('');
    setPage(1);
  };
  ```

- [ ] **Step 7: Replace the Filters JSX section**

  Replace the existing `{/* Filters */}` section with:

  ```tsx
  {/* Search + filter toggle row */}
  <div className="flex flex-col sm:flex-row gap-3">
    <input
      type="text"
      placeholder={t('searchPlaceholder')}
      value={searchInput}
      onChange={(e) => setSearchInput(e.target.value)}
      className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
    />
    <button
      type="button"
      onClick={() => setShowFilters((v) => !v)}
      className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
        activeFilterCount > 0
          ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
          : 'border-gray-300 bg-white text-text-secondary hover:bg-bg-subtle'
      }`}
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L13 13.414V19a1 1 0 01-.553.894l-4 2A1 1 0 017 21v-7.586L3.293 6.707A1 1 0 013 6V4z" />
      </svg>
      {t('filters')}
      {activeFilterCount > 0 && (
        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-600 text-white text-xs font-bold">
          {activeFilterCount}
        </span>
      )}
    </button>
  </div>

  {/* Collapsible filter panel */}
  {showFilters && (
    <div className="rounded-lg border border-border-subtle bg-bg-subtle p-4 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select
          value={departmentId}
          onChange={(e) => { setDepartmentId(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="">{t('allDepartments')}</option>
          {departments.map((d) => (
            <option key={d.departmentId} value={String(d.departmentId)}>
              {d.departmentName}
            </option>
          ))}
        </select>
        <select
          value={schoolLevelId}
          onChange={(e) => { setSchoolLevelId(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="">{t('allSchoolLevels')}</option>
          {schoolLevels.map((sl) => (
            <option key={sl.schoolLevelId} value={String(sl.schoolLevelId)}>
              {sl.name}
            </option>
          ))}
        </select>
        <select
          value={employmentType}
          onChange={(e) => { setEmploymentType(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="">{t('allEmploymentTypes')}</option>
          <option value="FullTime">{t('fullTime')}</option>
          <option value="PartTime">{t('partTime')}</option>
          <option value="Contract">{t('contract')}</option>
        </select>
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="">{t('allStatuses')}</option>
          <option value="Active">{t('active')}</option>
          <option value="Inactive">{t('inactive')}</option>
          <option value="OnLeave">{t('onLeave')}</option>
          <option value="Resigned">{t('resigned')}</option>
        </select>
      </div>
      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={clearFilters}
          className="text-sm text-indigo-600 hover:underline font-medium"
        >
          {t('clearFilters')}
        </button>
      )}
    </div>
  )}
  ```

- [ ] **Step 8: Pass `isAdmin`, `onEdit`, `onDelete` to TeacherCard**

  In the grid section, update `<TeacherCard>`:

  ```tsx
  <TeacherCard
    key={teacher.teacherId}
    teacher={teacher}
    isAdmin={isAdmin}
    onEdit={(teacher) => setEditingTeacher(teacher)}
    onDelete={(t) => setDeletingTeacher(t)}
  />
  ```

- [ ] **Step 9: Add Edit modal JSX**

  After the existing `{showForm && (...)}` block, add:

  ```tsx
  {/* Edit Teacher modal */}
  {editingTeacher && (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/50"
        onClick={() => setEditingTeacher(null)}
      />
      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">{t('edit')}</h2>
          <button
            type="button"
            onClick={() => setEditingTeacher(null)}
            className="text-text-secondary hover:text-text-primary transition-colors"
            aria-label="Close"
          >
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <TeacherForm
            teacherId={editingTeacher.teacherId}
            defaultValues={{
              firstName: editingTeacher.user.firstName,
              lastName: editingTeacher.user.lastName,
              email: editingTeacher.user.email,
              phoneNumber: editingTeacher.user.phoneNumber ?? '',
              employeeNumber: editingTeacher.employeeNumber,
              hireDate: editingTeacher.hireDate.split('T')[0],
              schoolLevelId: editingTeacher.schoolLevelId ?? null,
              departmentId: editingTeacher.departmentId ?? null,
              specialization: editingTeacher.specialization ?? '',
              qualification: editingTeacher.qualification ?? '',
              yearsOfExperience: editingTeacher.yearsOfExperience ?? null,
              employmentType: editingTeacher.employmentType ?? '',
              status: (editingTeacher.status as 'Active' | 'Inactive' | 'OnLeave' | 'Resigned') ?? 'Active',
            }}
            onSuccess={() => {
              setEditingTeacher(null);
              setRefreshKey((k) => k + 1);
            }}
            onCancel={() => setEditingTeacher(null)}
          />
        </div>
      </div>
    </div>
  )}

  {/* Delete confirmation modal */}
  {deletingTeacher && (
    <DeleteTeacherModal
      teacher={deletingTeacher}
      onSuccess={() => {
        setDeletingTeacher(null);
        setRefreshKey((k) => k + 1);
      }}
      onCancel={() => setDeletingTeacher(null)}
    />
  )}
  ```

- [ ] **Step 10: Verify TypeScript compiles**

  ```bash
  cd frontend && pnpm tsc --noEmit
  ```

  Expected: no errors.

- [ ] **Step 11: Manual smoke test**

  - Open `/teachers` in the browser.
  - Click the "Filters" button — panel should expand.
  - Filter by Employment Type → list should update.
  - Active filter count badge should appear on the button.
  - As admin: click ✏️ on a card → Edit modal with pre-filled data should open.
  - As admin: click 🗑 on a card → Delete confirmation modal should open.

- [ ] **Step 12: Commit**

  ```bash
  git add frontend/src/app/(dashboard)/teachers/page.tsx
  git commit -m "feat(teachers): add collapsible filter panel and edit/delete modal support on list page"
  ```

---

## Chunk 5: Types + Detail Page

### Task 10: Update `Teacher` types

**Files:**
- Modify: `frontend/src/types/teacher.ts`

- [ ] **Step 1: Add `TutoredSection` interface and extend `Teacher` and `TeacherClass`**

  Full replacement of `frontend/src/types/teacher.ts`:

  ```typescript
  export interface TeacherUser {
    userId: number;
    email: string;
    firstName: string;
    lastName: string;
    phoneNumber?: string;
    profilePictureUrl?: string;
    status: string;
  }

  export interface TeacherClass {
    classId: number;
    className: string;
    roomNumber?: string;
    scheduleDays?: string;
    startTime?: string;
    endTime?: string;
    maxCapacity?: number;
    currentEnrollment?: number;
    course: { courseName: string; courseCode: string };
    term: { termName: string; isCurrent?: boolean };
    section?: {
      sectionName: string;
      gradeLevel: { levelName: string };
    };
  }

  export interface TutoredSection {
    sectionId: number;
    sectionName: string;
    gradeLevel: {
      gradeLevelId: number;
      levelName: string;
    };
    academicYear?: {
      academicYearId: number;
      yearName: string;
    };
  }

  export interface Teacher {
    teacherId: number;
    employeeNumber: string;
    /** @deprecated replaced by departmentId */
    department?: string;
    schoolLevelId?: number;
    departmentId?: number | null;
    specialization?: string;
    qualification?: string;
    yearsOfExperience?: number;
    employmentType?: 'FullTime' | 'PartTime' | 'Contract';
    status: string;
    hireDate: string;
    user: TeacherUser;
    classes?: TeacherClass[];
    tutoredSections?: TutoredSection[];
  }

  export interface TeachersApiResponse {
    data: Teacher[];
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
  }
  ```

- [ ] **Step 2: Verify TypeScript compiles**

  ```bash
  cd frontend && pnpm tsc --noEmit
  ```

  Expected: no errors.

- [ ] **Step 3: Commit**

  ```bash
  git add frontend/src/types/teacher.ts
  git commit -m "feat(types): add TutoredSection, extend Teacher and TeacherClass types"
  ```

---

### Task 11: Update `teachers/[id]/page.tsx` — tutor badge, Courses tab, Edit/Delete

**Files:**
- Modify: `frontend/src/app/(dashboard)/teachers/[id]/page.tsx`

- [ ] **Step 1: Add new imports**

  Add to the existing imports:

  ```typescript
  import { useAuthStore } from '@/store/authStore';
  import { TeacherForm } from '@/components/teachers/TeacherForm';
  import { DeleteTeacherModal } from '@/components/teachers/DeleteTeacherModal';
  import { useRouter } from 'next/navigation';
  ```

- [ ] **Step 2: Update `Tab` type and `TABS` array**

  The existing code has `'Profile' | 'Classes' | 'Schedule'`. Per the spec, the Classes tab is **replaced** by the Courses tab. Replace the `Tab` type:

  ```typescript
  type Tab = 'Profile' | 'Courses' | 'Schedule';
  ```

  Replace the `TABS` array inside the component:

  ```typescript
  const TABS: { key: Tab; label: string }[] = [
    { key: 'Profile', label: t('tabProfile') },   // 'tabProfile' exists in all 3 locale files
    { key: 'Courses', label: t('tabCourses') },   // 'tabCourses' added in Task 5
    { key: 'Schedule', label: t('tabSchedule') }, // 'tabSchedule' exists in all 3 locale files
  ];
  ```

  Also update `useState<Tab>('Profile')` — no change needed since the default is Profile. But verify that no remaining code references `'Classes'` as a Tab value after this rename.

- [ ] **Step 3: Add new state and auth check**

  After existing state declarations, add:

  ```typescript
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.roles?.includes('Administrator');
  const router = useRouter();

  const [courses, setCourses] = useState<TeacherClass[]>([]);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  ```

- [ ] **Step 4: Fix hardcoded `EMPLOYMENT_LABELS` to use `t()`**

  Remove the hardcoded `EMPLOYMENT_LABELS` constant at the top of the file:

  ```typescript
  // DELETE this:
  const EMPLOYMENT_LABELS: Record<string, string> = {
    FullTime: 'Full-time',
    PartTime: 'Part-time',
    Contract: 'Contract',
  };
  ```

  Inside the component, add a derived object using `t()`:

  ```typescript
  const employmentLabels: Record<string, string> = {
    FullTime: t('fullTime'),
    PartTime: t('partTime'),
    Contract: t('contract'),
  };
  ```

  Update every reference from `EMPLOYMENT_LABELS` to `employmentLabels`.

- [ ] **Step 5: Fetch courses when Courses tab is selected**

  Update the `useEffect` to also fetch courses (from `/api/teachers/:id/classes`):

  ```typescript
  useEffect(() => {
    Promise.all([
      apiClient.get(`/api/teachers/${id}`),
      apiClient.get(`/api/teachers/${id}/schedule`),
      apiClient.get(`/api/teachers/${id}/classes`),
    ])
      .then(([teacherRes, scheduleRes, classesRes]) => {
        setTeacher(teacherRes.data.data);
        setSchedule(scheduleRes.data.data);
        setCourses(classesRes.data.data);
      })
      .catch(() => {
        setNotFound(true);
      })
      .finally(() => setLoading(false));
  }, [id]);
  ```

- [ ] **Step 6: Add tutor badge and Edit/Delete buttons to the header card**

  Inside the header card, after the existing badges row (`<div className="flex flex-wrap items-center gap-3">`), add the tutor badge before the closing `</div>`:

  ```tsx
  {teacher.tutoredSections && teacher.tutoredSections.length > 0 && (
    <Badge
      variant="yellow"
      label={`${t('tutoredSection')} · ${teacher.tutoredSections[0].gradeLevel.levelName} – ${teacher.tutoredSections[0].sectionName}`}
    />
  )}
  ```

  After the `<div className="flex-1 min-w-0">` block closes, add the Edit/Delete buttons:

  ```tsx
  {isAdmin && (
    <div className="flex gap-2 flex-shrink-0 self-start">
      <button
        type="button"
        onClick={() => setShowEditModal(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536M9 13l6.5-6.5a2 2 0 012.828 2.828L11.828 15.828a2 2 0 01-1.415.586H8v-2.414A2 2 0 019 13z" />
        </svg>
        {t('edit')}
      </button>
      <button
        type="button"
        onClick={() => setShowDeleteModal(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
        </svg>
        {t('deactivate')}
      </button>
    </div>
  )}
  ```

- [ ] **Step 7: Replace the Classes tab panel with the Courses tab panel**

  The existing code has a `{activeTab === 'Classes' && (...)}` block. **Remove the entire Classes tab block** and replace it with the Courses tab panel:

  ```tsx
  {/* Courses tab — replaces the former Classes tab */}
  {activeTab === 'Courses' && (
    <>
      <p className="text-xs text-text-muted mb-4">{t('coursesSubtitle')}</p>
      {courses.length === 0 ? (
        <EmptyState
          title={t('noCoursesTitle')}
          description={t('noCoursesDescription')}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border-subtle">
            <thead className="bg-bg-subtle">
              <tr>
                {/* 'course', 'term', 'section' added in Task 5; 'enrollmentCapacity' already exists in all 3 locale files */}
              {[t('course'), t('term'), t('section'), t('enrollmentCapacity')].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {courses.map((cls) => (
                <tr key={cls.classId} className="hover:bg-bg-subtle transition-colors">
                  <td className="px-4 py-3">
                    <p className="text-sm font-medium text-text-primary">{cls.course.courseName}</p>
                    <p className="text-xs text-text-muted">{cls.course.courseCode}</p>
                  </td>
                  <td className="px-4 py-3">
                    {cls.term.isCurrent ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                        {t('currentTerm')}
                      </span>
                    ) : (
                      <span className="text-sm text-text-secondary">{cls.term.termName}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-text-secondary">
                    {cls.section
                      ? `${cls.section.gradeLevel.levelName} – ${cls.section.sectionName}`
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-sm text-text-secondary">
                    {cls.currentEnrollment != null
                      ? cls.maxCapacity != null
                        ? `${cls.currentEnrollment} / ${cls.maxCapacity}`
                        : String(cls.currentEnrollment)
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )}
  ```

- [ ] **Step 8: Add Edit and Delete modals at the bottom of the return**

  Before the closing `</div>` of the component return, add:

  ```tsx
  {/* Edit modal */}
  {showEditModal && teacher && (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/50"
        onClick={() => setShowEditModal(false)}
      />
      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">{t('edit')}</h2>
          <button
            type="button"
            onClick={() => setShowEditModal(false)}
            className="text-text-secondary hover:text-text-primary transition-colors"
            aria-label="Close"
          >
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <TeacherForm
            teacherId={teacher.teacherId}
            defaultValues={{
              firstName: teacher.user.firstName,
              lastName: teacher.user.lastName,
              email: teacher.user.email,
              phoneNumber: teacher.user.phoneNumber ?? '',
              employeeNumber: teacher.employeeNumber,
              hireDate: teacher.hireDate.split('T')[0],
              schoolLevelId: teacher.schoolLevelId ?? null,
              departmentId: teacher.departmentId ?? null,
              specialization: teacher.specialization ?? '',
              qualification: teacher.qualification ?? '',
              yearsOfExperience: teacher.yearsOfExperience ?? null,
              employmentType: teacher.employmentType ?? '',
              status: (teacher.status as 'Active' | 'Inactive' | 'OnLeave' | 'Resigned') ?? 'Active',
            }}
            onSuccess={() => {
              setShowEditModal(false);
              // Re-fetch to show updated data
              apiClient.get(`/api/teachers/${id}`).then((r) => setTeacher(r.data.data));
            }}
            onCancel={() => setShowEditModal(false)}
          />
        </div>
      </div>
    </div>
  )}

  {/* Delete modal */}
  {showDeleteModal && teacher && (
    <DeleteTeacherModal
      teacher={teacher}
      onSuccess={() => {
        setShowDeleteModal(false);
        router.push('/teachers');
      }}
      onCancel={() => setShowDeleteModal(false)}
    />
  )}
  ```

- [ ] **Step 9: Verify TypeScript compiles**

  ```bash
  cd frontend && pnpm tsc --noEmit
  ```

  Expected: no errors.

- [ ] **Step 10: Manual smoke test**

  - Navigate to `/teachers/:id`.
  - Verify the tutor badge appears in the header if the teacher has a tutored section, and is absent otherwise.
  - Click the "Courses" tab — verify the table shows courses with section names and current-term badge.
  - Switch language to French/Spanish — verify all labels translate (including Employment Type badge).
  - As admin: click Edit → pre-filled modal opens; save → data refreshes.
  - As admin: click Deactivate → confirmation modal; confirm → redirects to `/teachers`.

- [ ] **Step 11: Commit**

  ```bash
  git add frontend/src/app/(dashboard)/teachers/[id]/page.tsx
  git commit -m "feat(teachers): add tutor badge, Courses tab, and Edit/Deactivate on detail page"
  ```
