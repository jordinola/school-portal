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
