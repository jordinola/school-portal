# Authentication UI — 2026-03-07

## Summary
Implemented the full Authentication UI for the School Portal (Task 2 Frontend). This covers the login page, registration page, Zustand auth store migration to the correct API contract shape, axios instance alignment, reusable UI primitives (Spinner, Alert), client-side route protection (AuthGuard), and Next.js middleware scaffold.

---

## Files Changed

### Created
| File | Purpose |
|---|---|
| `frontend/src/components/ui/Spinner.tsx` | Reusable loading spinner (sm/md/lg sizes) |
| `frontend/src/components/ui/Alert.tsx` | Reusable alert box (error/success/warning/info variants) |
| `frontend/src/components/auth/AuthGuard.tsx` | Client-side auth guard that redirects unauthenticated users to /login |
| `frontend/src/middleware.ts` | Next.js middleware scaffold (passthrough; auth is client-side due to localStorage constraint) |

### Modified
| File | Change |
|---|---|
| `frontend/src/store/authStore.ts` | Full rewrite — updated User interface to match API contract (`id: number`, `username`, `roles: string[]`), added `zustand/middleware persist`, renamed `setUser` to `login` |
| `frontend/src/lib/axios.ts` | Updated token read to use `useAuthStore.getState().token` instead of localStorage directly; 401 interceptor now calls `logout()` on the store; removed stale `/api` suffix from baseURL default |
| `frontend/src/app/(auth)/login/page.tsx` | Full replacement — username+password fields, React Hook Form + Yup, axios integration, authStore.login call, router.push('/'), inline error via Alert, Spinner on submit |
| `frontend/src/app/(auth)/register/page.tsx` | Full replacement — username, email, firstName, lastName, password, confirmPassword, role select; Yup min-8 password + match validation; success redirect to /login |
| `frontend/src/app/(dashboard)/layout.tsx` | Wrapped with AuthGuard for client-side route protection |
| `frontend/src/components/layout/Header.tsx` | Updated `user.role` (string) to `user.roles?.[0]` (string[]) to match new User interface |

---

## Approach

### Auth Store
The original store used `id: string`, a single `role` string, `setUser` instead of `login`, and no persistence middleware. Updated to match the backend API contract exactly (`id: number`, `roles: string[]`, `login`/`logout`). Zustand `persist` middleware is used so the token and user survive page refreshes. `User` is exported so it can be imported in page components for typing API responses.

### Axios Instance
Changed the token source from `localStorage.getItem('token')` to `useAuthStore.getState().token`. This is more correct because Zustand persist hydrates from localStorage on startup, so calling `getState()` on the store is the single source of truth. The 401 handler now calls `store.logout()` which clears both the in-memory state and the persisted localStorage entry atomically.

### Login Page
- `useForm` with `yupResolver` — fields: `username`, `password`
- On success: `authStore.login(token, user)` then `router.push('/')`
- Catches axios errors and extracts `err.response.data.error` for inline display
- `isSubmitting` disables inputs and the submit button and shows a Spinner

### Register Page
- 7 fields: username, email, firstName, lastName, role (select), password, confirmPassword
- `confirmPassword` is excluded from the API payload with destructuring
- On success: shows a success Alert for 1.5 s then redirects to `/login`
- Role options are a `const` typed tuple so they're reusable for both Yup validation and the select options render

### AuthGuard
Uses a `useEffect` that fires whenever `isAuthenticated` changes. If `false`, calls `router.replace('/login')` (replace instead of push so the user cannot navigate back to the guarded page via browser back button). Returns `null` while unauthenticated to avoid rendering the dashboard shell for a flash before redirect.

### Middleware
Kept as a passthrough scaffold. Zustand persist stores auth in localStorage which is inaccessible in the Next.js Edge runtime. A comment documents this architectural constraint and marks it as the extension point for future cookie-based sessions.

---

## Multilanguage
No i18Next integration in this task — the task spec did not request it and no i18n setup exists in the current codebase. All strings are in English. This is flagged as a known gap; translation keys should be added when i18Next is configured.

---

## Theme Changes
No new Tailwind theme tokens or CSS custom properties were introduced. All styling uses standard Tailwind utility classes. Color usage: `blue-600/700` for primary actions, `gray-*` for text and borders, `red-*` for error states, `green-*` for success states.

---

## Dependencies
All required packages were already present in `frontend/package.json`:
- `react-hook-form` ^7.71.2
- `@hookform/resolvers` ^5.2.2
- `yup` ^1.7.1
- `zustand` ^5.0.11
- `axios` ^1.13.6

No new packages were added. `pnpm install` was not run.

---

## Testing Notes

### Login page
1. Navigate to `http://localhost:3000/login`
2. Submit empty form — both fields should show validation errors inline
3. Submit with wrong credentials — red Alert should appear below the header with the API error message
4. Submit with valid credentials — button shows spinner + "Signing in...", then redirects to `/`
5. After redirect, check `localStorage` for `auth-storage` key — should contain `token` and `user`
6. Verify Header shows the user's name and first role as a badge

### Register page
1. Navigate to `/register`
2. Submit empty form — all fields show validation errors
3. Enter a password shorter than 8 chars — password validation error appears
4. Enter non-matching confirmPassword — "Passwords do not match" error
5. Fill all fields correctly — button shows spinner + "Creating account...", then success Alert appears, then redirects to `/login` after 1.5 s
6. Duplicate username/email — API 409 error should appear in the red Alert

### AuthGuard
1. Clear `localStorage` and navigate directly to `http://localhost:3000/` — should redirect to `/login`
2. Log in — should reach `/` dashboard
3. Call `logout()` from Header — should redirect to `/login`

### Axios 401 handling
1. Manually corrupt the stored token in localStorage
2. Trigger any authenticated API call — should auto-redirect to `/login` and clear the stored token
