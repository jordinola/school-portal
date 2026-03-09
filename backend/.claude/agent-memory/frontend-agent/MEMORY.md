# Frontend Agent Memory

## Backend API Response Envelope Patterns

Two distinct patterns exist in the backend. Getting this wrong causes undefined crashes.

### Pattern A — Paginated list (NO wrapper)
Controllers: `student.list`, `teacher.list`, `announcement.list`
- Controller does: `res.json(result)` where `result = { data: [...], total, page, limit, hasMore }`
- Axios chain: `res.data` = `{ data: [...], total, ... }`
- Correct extraction: `res.data?.data ?? []` for the array, `res.data?.total ?? 0` for the count
- WRONG (was in code): `res.data.data.data` / `res.data.data.total`

### Pattern B — Single resource or non-paginated list (WITH wrapper)
Controllers: all other GET endpoints (courses, grades, attendance, announcements/my, classes, etc.)
- Controller does: `res.json({ data: result })`
- Axios chain: `res.data` = `{ data: ... }`
- Correct extraction: `res.data?.data ?? []`

### Quick reference
| Endpoint | Pattern | Array path | Total path |
|---|---|---|---|
| GET /api/students | A (no wrapper) | `res.data?.data` | `res.data?.total` |
| GET /api/teachers | A (no wrapper) | `res.data?.data` | `res.data?.total` |
| GET /api/announcements | A (no wrapper) | `res.data?.data` | `res.data?.total` |
| GET /api/courses | B (with wrapper) | `res.data?.data` | N/A (no pagination) |
| GET /api/classes | B (with wrapper) | `res.data?.data` | N/A |
| GET /api/announcements/my | B (with wrapper) | `res.data?.data` | N/A |
| GET /api/attendance/my | B (with wrapper) | `res.data?.data` | N/A |
| GET /api/grades/class/:id | B (with wrapper) | `res.data?.data` | N/A |

## Key File Paths
- Frontend root: `/Users/james.ordinola/Documents/Repos/shool-portal/frontend`
- Auth store: `frontend/src/store/authStore.ts`
- Axios client: `frontend/src/lib/axios.ts`
- Dashboard pages: `frontend/src/app/(dashboard)/`
- Changelog location: `changes/bug/` and `changes/feat/`

## Zustand Persist Hydration Pattern

Zustand `persist` rehydrates from localStorage asynchronously. Any store used for auth MUST include a `_hasHydrated` flag pattern:

- Add `_hasHydrated: boolean` (default `false`) and `setHasHydrated` action to the store interface and state.
- Use `partialize` to exclude `_hasHydrated` and action functions from the persisted snapshot.
- Use `onRehydrateStorage: () => (state) => state?.setHasHydrated(true)` to flip the flag once localStorage is read.
- In `AuthGuard`: render a `<Spinner>` while `!hasHydrated`; only redirect inside a `useEffect` gated on `hasHydrated && !isAuthenticated`.
- In `axios.ts` 401 interceptor: wrap `logout()` with `if (useAuthStore.getState()._hasHydrated)` to prevent wiping a valid session during the hydration window.

## i18n Infrastructure (confirmed 2026-03-09)

- Config: `frontend/src/lib/i18n.ts` — uses `fetch('/locales/${lang}/${ns}.json')` NOT dynamic `import()` (Next.js App Router does not resolve `public/` dynamic imports reliably)
- Language store: `frontend/src/store/languageStore.ts` — Zustand persist under key `language-storage`; `setLanguage` also writes raw code to `localStorage['i18n-language']` for i18next detector
- Provider: `frontend/src/components/providers/I18nProvider.tsx` — thin `useEffect` sync, no render blocking
- Canonical `LanguageSelector`: `frontend/src/components/common/LanguageSelector.tsx` (button group, not select). A legacy version also exists at `frontend/src/components/layout/LanguageSelector.tsx`.
- Locale files served from `public/locales/<lang>/<namespace>.json`
- Supported languages: `es` (default/fallback), `en`, `fr`
- Namespaces: `common`, `nav`, `auth`, `dashboard`, `students`, `teachers`, `courses`, `grades`, `attendance`, `announcements`, `messages`, `calendar`, `settings`, `materials`
- `layout.tsx` already wraps children with `<I18nProvider>` and has `lang="es"` on `<html>`

## Conventions
- Always add `?? []` and `?? 0` safety nets on array/number API state assignments
- Run `pnpm exec tsc --noEmit` after every change to verify zero TS errors
- Package manager: pnpm only (never npm or yarn)
