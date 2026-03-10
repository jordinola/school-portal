# Planner Agent Memory

## Project Structure
- Monorepo root: `/Users/james.ordinola/Documents/Repos/shool-portal`
- Workspaces: `backend`, `frontend`, `infrastructure`, `database`
- Plans are saved to: `/Users/james.ordinola/Documents/Repos/shool-portal/claude/`

## Established Planning Conventions

### Plan format (confirmed by theme-plan.md and i18n-implementation-plan.md)
- Begin with a "Current State" section that audits what exists today
- Include a volume/scope table before the plan body
- Number tasks sequentially with Goal, Files, Implementation details, Risks, Checkpoint sections
- Include actual code snippets for key files
- End with a Critical Path diagram and a Key Files Reference table
- Final line: "Next Immediate Action" — the single first command to run

### Zustand store pattern (confirmed in themeStore.ts, authStore.ts)
- Use `create<State>()(persist(...))` with `zustand/middleware`
- Store name matches the localStorage key (e.g., `'theme-storage'`, `'auth-storage'`)
- Actions are NOT persisted via `partialize`
- Custom `onRehydrateStorage` callbacks for side effects on load
- Replicate this exact pattern for new stores (e.g., languageStore.ts)

### i18next in Next.js App Router (from i18n plan)
- Must use `'use client'` provider pattern — cannot import i18next in Server Components
- Set `useSuspense: false` to avoid SSR suspense boundary issues
- Use `i18next-resources-to-backend` with dynamic `import()` for lazy-loading locale JSONs
- Zustand languageStore requires a custom storage adapter — default persist writes JSON object, but `i18next-browser-languagedetector` reads a raw string from localStorage
- `lookupLocalStorage` key in i18next detector must match the Zustand persist `name`
- `<html lang>` attribute must be updated via `document.documentElement.setAttribute('lang', lang)` on language change (layout.tsx is a Server Component and cannot be reactive)

### Yup schema translation pattern
- Yup schemas defined at module scope cannot call `t()` (hook rule)
- Move schema definition inside the component body wrapped in `useMemo([t])`:
  ```typescript
  const schema = useMemo(() => yup.object({ ... }), [t]);
  ```

### API enum vs. display label separation
- Backend enum values (e.g., `"Active"`, `"Graduated"`, `"Present"`) must NEVER be translated
- Only translate the display label shown to the user
- `<option value="Active">{t('statusActive')}</option>` is the correct pattern

## Known File Inventory (frontend)
- Stores: `src/store/authStore.ts`, `src/store/themeStore.ts`
- Layout components: `src/components/layout/` — Header, Sidebar, Footer, ThemeToggle, SocketProvider
- Auth guard: `src/components/auth/AuthGuard.tsx`
- Notifications: `src/components/notifications/NotificationBell.tsx` (large, many hardcoded strings)
- Dashboard route: `src/app/(dashboard)/` — page.tsx + students, teachers, courses, grades, attendance, announcements, messages, calendar, settings
- Auth route: `src/app/(auth)/` — login, register
- No i18n packages installed as of plan creation (March 2026)

## Common Risks to Flag in Plans
- Next.js App Router server/client boundary: hooks and browser APIs must be in `'use client'` components
- Zustand `persist` + `_hasHydrated` flag pattern — always wait for hydration before acting on auth state
- Yup schemas at module scope cannot use `t()` — must be inside component with useMemo
- `Footer.tsx` has no `'use client'` directive by default — adding it is safe (no server-only imports)
- Translation key parity across languages — TypeScript augmentation only catches missing keys in the default language's JSON; run a key parity script for all language files
- PostgreSQL enum values are additive-only — `ALTER TYPE ... ADD VALUE` is safe; removing enum values requires a table rewrite
- `useFieldArray` (react-hook-form): always use `field.id` as React key, never array index

## Backend Architecture Patterns (confirmed in student feature)
- Route → Controller → Service layering; controller is thin (validation + delegation only)
- `authenticate` middleware populates `req.user`; `authorize('Role')` guards routes
- All `POST` responses wrapped as `{ data: result }` matching frontend `res.data.data` read
- Soft delete: set `status = 'Dropped'` (or equivalent inactive enum), never hard-delete student/user rows
- Transactional creates: use `prisma.$transaction(async (tx) => {...})` for multi-table creates
- Auto-generated IDs: query last record with prefix, increment, pad — no DB sequence used (TOCTOU risk noted; acceptable for MVP)
- `createdBy` pattern: pass `req.user!.userId` from controller to service as second argument
- Temp password strategy: generate server-side, hash before storage, return plaintext once in the 201 response body — never store plaintext

## Known File Inventory (backend)
- `backend/src/services/student.service.ts` — `CreateStudentInput` interface, `create/findAll/findById/update/remove/search/getEnrollments/getReportCard`
- `backend/src/controllers/student.controller.ts` — thin; delegates to service
- `backend/src/routes/student.routes.ts` — all CRUD + `/search` + `/:id/enrollments` + `/:id/report-card`
- `backend/src/utils/hash.ts` — `hashPassword()`
- `backend/src/utils/jwt.ts` — JWT utilities
- `backend/src/middleware/authenticate.ts` + `authorize.ts`

## Multi-step Form Planning Pattern (from Add Student plan)
- Use a parent wizard container (`AddStudentModal`) with shared `useForm` context passed as props to step sub-components
- Each step component receives `{ control, errors, watch }` — no local form state per step
- `useFieldArray` for dynamic lists (emergency contacts, medications)
- Grade level calculation: mirror backend formula in frontend with `useMemo([dateOfBirth])` so admin sees the result before submit
- Mount modal conditionally (`{open && <Modal />}`) so unmounting resets form state and discards temp password from memory
