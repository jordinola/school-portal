# Frontend Agent Memory

> Keep this file under 200 lines. Link to topic files for detail.

## Project Structure
- Monorepo root: `/Users/james.ordinola/Documents/Repos/shool-portal`
- Frontend scope: `frontend/` + root `package.json`
- Package manager: pnpm (never npm or yarn)

## Key File Paths
- Auth store: `frontend/src/store/authStore.ts`
- Axios instance: `frontend/src/lib/axios.ts`
- Auth layout: `frontend/src/app/(auth)/layout.tsx`
- Dashboard layout: `frontend/src/app/(dashboard)/layout.tsx`
- Layout components: `frontend/src/components/layout/` (Header, Sidebar, Footer)
- UI primitives: `frontend/src/components/ui/` (Spinner, Alert)
- Auth guard: `frontend/src/components/auth/AuthGuard.tsx`
- Middleware: `frontend/src/middleware.ts`

## Auth Store Shape (confirmed against API contract)
```typescript
interface User {
  id: number;       // number, not string
  username: string;
  email: string;
  name: string;
  roles: string[];  // array, not single role string
}
interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
}
```
- Uses `zustand/middleware persist` with `name: 'auth-storage'`
- `User` is exported from `authStore.ts` for use in page components

## Axios Instance Pattern
- baseURL: `process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'`
- Token source: `useAuthStore.getState().token` (NOT localStorage directly)
- 401 interceptor calls `useAuthStore.getState().logout()` then redirects

## Auth Guard Pattern
- `AuthGuard` is a client component wrapping dashboard layout
- Uses `router.replace('/login')` (not push) to prevent back-navigation to guarded pages
- Returns `null` while unauthenticated to avoid dashboard flash

## Middleware Constraint
- Next.js middleware runs on Edge runtime — localStorage is NOT accessible
- Auth enforcement is client-side via `AuthGuard`, not middleware
- Middleware is a passthrough scaffold for future cookie-based sessions

## Installed Dependencies (frontend/package.json)
- react-hook-form ^7.71.2, @hookform/resolvers ^5.2.2, yup ^1.7.1
- zustand ^5.0.11, axios ^1.13.6, date-fns ^4.1.0
- recharts ^3.8.0, next 16.1.6, react 19.2.3
- TailwindCSS v4 (@tailwindcss/postcss), TypeScript ^5

## i18Next Status
- NOT yet configured in the codebase (as of 2026-03-07)
- No locale files exist yet
- All auth page strings are currently hardcoded English — flagged as a gap

## Header Component
- Reads `user.roles?.[0]` for the role badge (updated from `user.role`)
- Reads `user.name` for display name

## Changelog Convention
- Location: `changes/feat/` for features, `changes/bug/` for bug fixes
- Filename: kebab-case + date, e.g. `authentication-ui-2026-03-07.md`

## Common Component Library (`frontend/src/components/common/`)
- `Badge.tsx` — pill with variants: green/red/blue/yellow/gray
- `EmptyState.tsx` — centered empty state with icon, title, optional description
- `SkeletonCard.tsx` — animated loading skeleton for card grids
- `Pagination.tsx` — prev/next with page indicator, hidden when totalPages <= 1

## Course & Profile Components
- Types: `frontend/src/types/course.ts` — Course, ClassSection, Teacher, Term
- Profile: `frontend/src/components/profile/` — ProfileForm, ChangePasswordForm
- Courses: `frontend/src/components/courses/` — CourseCard, CourseFilters, CourseForm (placeholder)

## Next.js 16 App Router — params in Client Pages
- In Next.js 16 with React 19, `params` is `Promise<{ id: string }>` in client page components
- Unwrap with `const { id } = use(params)` (React 19's `use` hook) — NOT `await` (cannot await in client components)

## react-hook-form Pattern
- Use `type UseFormRegisterReturn` (not complex generic) for typing `register()` return in sub-components
- Call `reset()` with API data in `useEffect` to pre-fill forms without triggering dirty state
- Call `reset()` with no args on success to clear password forms

## Role-based UI
- Check `user?.roles?.includes('Administrator')` (not `user.role`) for admin-only features
- Pattern confirmed in CoursesPage "Add Course" button
- Multi-role check: `user?.roles?.some(r => ['Administrator', 'Teacher'].includes(r))` for medical tab access

## Student / Teacher Type Files (confirmed complete)
- `frontend/src/types/student.ts` — exports: `StudentUser`, `StudentParent`, `StudentEnrollment`, `Student`, `ReportCard`, `StudentsApiResponse`
- `frontend/src/types/teacher.ts` — exports: `TeacherUser`, `TeacherClass`, `Teacher`, `TeachersApiResponse`
- DO NOT redefine these — they are already richer than task specs

## StudentTable Component Gotchas
- `StudentTable` renders its own `bg-white rounded-xl border border-gray-100 shadow-sm` wrapper — do NOT wrap it again on the page
- `StudentTableSkeleton` is exported from `StudentTable.tsx` — prefer it over a Spinner for list loading states
- `ReportCardTable` prop is `reportCards` (plural, `ReportCard[]`) — not `entries`

## Teacher Components
- `frontend/src/components/teachers/` — TeacherCard.tsx, TeacherSchedule.tsx
- TeacherCard: card link to `/teachers/:id`, shows avatar, department, employment badge
- TeacherSchedule: table (Days/Start/End/Room/Class/Course), shows EmptyState when empty
- Teacher pages use `indigo` accent color (vs `blue` for students) for visual distinction

## Debounce Pattern for Search
- Two state vars: `searchInput` (bound to input) and `search` (drives API fetch)
- `useEffect` with 300 ms `setTimeout` propagates `searchInput` → `search` and resets page to 1
- `fetchStudents`/`fetchTeachers` wrapped in `useCallback([page, search, filter])`
