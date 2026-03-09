# Theme Implementation Plan — School Portal Frontend

## Current State: No Theme System Exists

The frontend has only the bare Next.js scaffold CSS with two CSS variables (`--background`, `--foreground`) and a media-query dark mode stub that is completely disconnected from the component layer. All components use hardcoded Tailwind color classes with no dark-mode variants, no semantic token layer, and no centralized design token file.

### What Exists Today

**`src/app/globals.css` — the only theme-related file**

```css
@import "tailwindcss";

:root {
  --background: #ffffff;
  --foreground: #171717;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
}

@media (prefers-color-scheme: dark) {
  :root {
    --background: #0a0a0a;
    --foreground: #ededed;
  }
}
```

This is the default Next.js 16 scaffold output. The `@theme inline` block bridges these two variables into Tailwind v4's token system, but they are never referenced in any component. The media-query dark-mode block would flip those two values, but since nothing uses `bg-background` or `text-foreground`, it has zero visual effect.

### Known Gaps and Bugs

- **No `tailwind.config.ts`** — correct for Tailwind v4, configuration lives in `globals.css`.
- **No dark mode infrastructure** — zero `dark:` class variants used anywhere in source. No `ThemeProvider`, `next-themes`, or Zustand theme store.
- **No design token files** — no JSON, TS, or JS token files under `src/`.
- **Font fallback is broken** — `body` in `globals.css` uses `Arial, Helvetica, sans-serif` instead of `var(--font-sans)`, so Geist fonts never apply despite being loaded and mapped via `@theme inline`.
- **Missing `purple` badge variant** — `GradeTable.tsx` has a comment `// purple not available; closest to gray`, forcing `Project` assignment type to render with the wrong color.
- **All components use hardcoded Tailwind palette classes** — `bg-white`, `bg-gray-50`, `text-gray-900`, `blue-600`, etc. directly in JSX.

### Component Color Audit

| Pattern | Example files | Colors used |
|---|---|---|
| Sidebar / nav | `Sidebar.tsx` | `bg-gray-900`, `bg-blue-600` (active), `text-gray-300`, `hover:bg-gray-800` |
| Header / footer surface | `Header.tsx`, `Footer.tsx` | `bg-white`, `border-gray-200`, `text-gray-800` |
| Dashboard background | `(dashboard)/layout.tsx` | `bg-gray-50` |
| Cards / tables | `StudentTable.tsx`, `GradeTable.tsx`, `CourseCard.tsx` | `bg-white`, `border-gray-100`, `shadow-sm` |
| Table headers | multiple | `bg-gray-50`, `text-gray-500` |
| Primary accent | `CourseCard.tsx`, `Header.tsx` | `blue-600` / `blue-500` |
| Badge variants | `Badge.tsx`, `Alert.tsx` | `green`, `red`, `yellow`, `blue`, `gray` |
| Stat card accents | `StatCard.tsx` | `blue`, `green`, `purple`, `orange`, `red` |

---

## Implementation Plan

### Success Criteria

- All component color classes reference semantic tokens (e.g., `bg-surface`, `text-muted`) rather than raw palette values.
- Dark mode activates by toggling `class="dark"` on `<html>` and persists across page refreshes.
- A single file (`globals.css`) is the authoritative source for all color values.
- The font fallback bug is fixed.
- No new npm packages required.

---

### Phase 1: Define Semantic Tokens in `globals.css`

**Goal.** Establish all color, font, and radius tokens in one place using Tailwind v4's `@theme` + `:root` / `.dark` approach.

**File to modify:** `frontend/src/app/globals.css`

**Token taxonomy to define:**

```
Surface tokens (backgrounds)
  --color-bg-base        — page background (white / near-black)
  --color-bg-surface     — card / panel background (white / dark-800)
  --color-bg-subtle      — table headers, hover rows (gray-50 / dark-700)
  --color-bg-sidebar     — sidebar (gray-900 in both modes)

Border tokens
  --color-border         — default border (gray-200 / dark-600)
  --color-border-subtle  — inner table dividers (gray-100 / dark-700)

Text tokens
  --color-text-primary   — main body text (gray-900 / gray-100)
  --color-text-secondary — labels, subtitles (gray-600 / gray-400)
  --color-text-muted     — placeholders, footers (gray-400 / gray-500)
  --color-text-inverse   — text on dark sidebar (white)

Primary/accent tokens
  --color-primary        — main brand blue (blue-600)
  --color-primary-hover  — hover state (blue-700)
  --color-primary-subtle — light tint bg (blue-50 / blue-900/30)
  --color-primary-text   — text on primary bg (blue-700 / blue-300)

Semantic status tokens (for Badge / Alert)
  --color-success-bg     — green-100 / green-900/40
  --color-success-text   — green-800 / green-300
  --color-danger-bg      — red-100 / red-900/40
  --color-danger-text    — red-800 / red-300
  --color-warning-bg     — yellow-100 / yellow-900/40
  --color-warning-text   — yellow-800 / yellow-300
  --color-info-bg        — blue-100 / blue-900/40
  --color-info-text      — blue-700 / blue-300
  --color-neutral-bg     — gray-100 / gray-700
  --color-neutral-text   — gray-700 / gray-300
  --color-purple-bg      — purple-100 / purple-900/40  ← fixes the GradeTable gap
  --color-purple-text    — purple-800 / purple-300

Font tokens (fixes the broken font fallback)
  --font-sans            — var(--font-geist-sans)
  --font-mono            — var(--font-geist-mono)

Radius token
  --radius-card          — 0.75rem  (xl)
```

All tokens are defined under `:root` for light mode and `.dark` for dark mode. The `@theme inline` block maps them all to Tailwind utility class names.

**Risks.** None — purely additive. No existing component is broken.

**Checkpoint.** Confirm all tokens appear under `:root` and `.dark` in `globals.css`, and that the `@theme inline` block maps them to `--color-*` Tailwind names.

---

### Phase 2: Wire Class-Based Dark Mode to Tailwind v4

**Goal.** Configure Tailwind v4 to use the `.dark` class on `<html>` as the dark mode trigger (replacing the media-query stub).

**File to modify:** `frontend/src/app/globals.css`

**Tasks:**

1. Add the Tailwind v4 dark mode variant directive immediately after `@import "tailwindcss"`:

```css
@variant dark (&:where(.dark, .dark *));
```

This replaces the `@media (prefers-color-scheme: dark)` stub entirely. Remove the old media query block.

2. Fix the `body` rule to use semantic tokens and the correct font:

```css
body {
  background-color: var(--color-bg-base);
  color: var(--color-text-primary);
  font-family: var(--font-sans), Arial, sans-serif;
}
```

**Risks.** Low. Tailwind v4's `@variant` directive is stable. Ensure the old media query block is removed to avoid conflicts.

**Checkpoint.** Manually add `class="dark"` to `<html>` in `layout.tsx`, run `pnpm dev`, confirm the background switches to the dark value. Remove the manual class after testing.

---

### Phase 3: Theme Toggle — Zustand Store + `<html>` Class

**Goal.** Allow users to toggle dark/light mode. Preference persists in `localStorage` and is applied before first paint to avoid a flash of unstyled content.

**Files to create/modify:**

**1. Create `frontend/src/store/themeStore.ts`**

A Zustand store with `persist` middleware.
- State: `theme: 'light' | 'dark' | 'system'`
- Action: `setTheme(t: 'light' | 'dark' | 'system')`
- On hydration: apply the theme class to `document.documentElement` based on stored preference.

**2. Modify `frontend/src/app/layout.tsx`**

Add an inline `<script>` tag inside `<head>` (before any CSS loads) that reads `localStorage` and sets `class="dark"` on `<html>` synchronously. This is the standard SSR flash-prevention technique.

```tsx
<script dangerouslySetInnerHTML={{ __html: `
  (function(){
    const t = localStorage.getItem('theme-storage');
    const theme = t ? JSON.parse(t)?.state?.theme : null;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (theme === 'dark' || (!theme && prefersDark)) {
      document.documentElement.classList.add('dark');
    }
  })();
`}} />
```

Note: `dangerouslySetInnerHTML` is intentional and safe here — there is no user input involved.

**3. Create `frontend/src/components/layout/ThemeToggle.tsx`**

A `"use client"` component with a sun/moon icon button that:
- Reads current theme from `themeStore`
- Calls `setTheme()` on click
- Toggles `document.documentElement.classList` between `dark` and `light`

Add `<ThemeToggle />` to `Header.tsx` next to the logout button.

**Risks.** The inline script approach is the only correct method for pre-hydration theme injection in Next.js App Router. No risk, just ensure the `localStorage` key matches the Zustand `persist` store name.

**Checkpoint.** Toggle works, `class="dark"` appears on `<html>`, and on page refresh the correct mode loads without flash.

---

### Phase 4: Migrate Layout-Level Components to Semantic Tokens

**Goal.** Replace hardcoded colors in the five layout/shell components so all surfaces respond to the theme toggle.

**Files to modify (in priority order — highest visual impact):**

| File | Key changes |
|---|---|
| `src/app/(dashboard)/layout.tsx` | `bg-gray-50` → `bg-bg-base` |
| `src/components/layout/Sidebar.tsx` | `bg-gray-900` → `bg-bg-sidebar`, `bg-blue-600` → `bg-primary`, `text-gray-300` → `text-text-inverse/70`, `hover:bg-gray-800` → `hover:bg-bg-subtle` |
| `src/components/layout/Header.tsx` | `bg-white` → `bg-bg-surface`, `border-gray-200` → `border-border`, `text-gray-800` → `text-text-primary`, `bg-blue-100 text-blue-700` → `bg-primary-subtle text-primary-text` |
| `src/components/layout/Footer.tsx` | `bg-white border-gray-200 text-gray-400` → semantic equivalents |
| `src/app/(auth)/layout.tsx` | `bg-gray-100` → `bg-bg-base` |

**Note on sidebar.** The sidebar is intentionally always dark (`bg-gray-900`). The decision made here: keep it dark in both light and dark modes — many school portals use a persistent dark sidebar regardless of theme. This means `--color-bg-sidebar` is `#111827` in both `:root` and `.dark`.

**Risks.** Low mechanical risk — pure class-string replacements.

**Checkpoint.** With `class="dark"` on `<html>`, sidebar, header, and page background all render in dark colors.

---

### Phase 5: Migrate Shared Components to Semantic Tokens

**Goal.** Update `Badge.tsx`, `Alert.tsx`, `StatCard.tsx`, and `EmptyState.tsx` to use semantic status tokens. Also add the missing `purple` badge variant to fix `GradeTable.tsx`.

**Files to modify:**

**`src/components/common/Badge.tsx`**

- Add `purple` to the `BadgeVariant` union type.
- Replace hardcoded color classes with semantic token classes:

```ts
type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray' | 'purple';

const styles: Record<BadgeVariant, string> = {
  green:  'bg-success-bg text-success-text',
  red:    'bg-danger-bg text-danger-text',
  yellow: 'bg-warning-bg text-warning-text',
  blue:   'bg-info-bg text-info-text',
  gray:   'bg-neutral-bg text-neutral-text',
  purple: 'bg-purple-bg text-purple-text',
};
```

**`src/components/ui/Alert.tsx`**

- Same pattern as Badge using semantic status tokens.

**`src/components/dashboard/StatCard.tsx`**

- `bg-white` → `bg-bg-surface`
- Keep colored left border accent (vivid palette values stay legible in both modes).
- `text-gray-500` → `text-text-secondary`, `text-gray-400` → `text-text-muted`.

**`src/components/grades/GradeTable.tsx`**

- Change `Project` entry from `'gray'` to `'purple'`.
- Remove the `// purple not available; closest to gray` comment.

**`src/components/students/StudentTable.tsx`**

- Update the local `BadgeVariant` type to include `'purple'` to stay in sync with the shared `Badge` component.

**Risks.** Low — pure class-string replacements. The main risk is forgetting to update the local `BadgeVariant` type in `StudentTable.tsx` in addition to `Badge.tsx`. Do both files in one pass to avoid TS errors.

**Checkpoint.** All badges and alerts render correctly in both light and dark modes. `Project` assignment type shows a purple badge.

---

### Phase 6: Migrate Feature-Level Components (Full Sweep)

**Goal.** Apply semantic tokens to all remaining feature components for complete dark-mode coverage.

**Files to sweep:**
- `src/components/courses/CourseCard.tsx`
- `src/components/courses/CourseFilters.tsx`
- `src/components/courses/CourseForm.tsx`
- `src/components/attendance/AttendanceMarker.tsx`
- `src/components/attendance/AttendanceReport.tsx`
- `src/components/grades/GradeForm.tsx`
- `src/components/teachers/` (all files)
- `src/components/profile/` (all files)
- `src/components/notifications/` (all files)
- `src/components/calendar/` (all files)
- `src/components/common/EmptyState.tsx`
- `src/components/common/Pagination.tsx`
- `src/components/common/SkeletonCard.tsx`
- All `src/app/(dashboard)/*/page.tsx` files that contain inline color classes

**Approach.** Run a systematic grep then replace:

```
grep -r "bg-white\|bg-gray-50\|text-gray-\|border-gray-" src/components/
```

Work through the results file by file. Each replacement follows the same substitution table established in Phases 4 and 5.

**Completion check.** Run the grep again after the sweep — it should return zero results for any raw `bg-white`, `bg-gray-*` surface classes.

**Risks.** Medium effort but low risk. The only hazard is missing a file. The grep check at the end catches stragglers.

**Checkpoint.** `grep -r "bg-white\|bg-gray-50" src/components/` returns zero results.

---

## Critical Path

```
Phase 1: Define semantic tokens in globals.css
  |
  v
Phase 2: Wire @variant dark directive, fix body rule
  |
  +---> Phase 3: Zustand themeStore + layout flash-prevention script
  |       |
  |       v
  |     ThemeToggle component added to Header
  |
  +---> Phase 4: Layout shell components (layout.tsx, Sidebar, Header, Footer)
          |
          v
        Phase 5: Shared components (Badge, Alert, StatCard) + purple fix
          |
          v
        Phase 6: Feature component sweep (complete dark mode coverage)
```

Phases 3 and 4 can be worked in parallel — they touch different files and have no dependency on each other. Both depend on Phase 2 completing first.

---

## Key Files Reference

| File | Role |
|---|---|
| `frontend/src/app/globals.css` | Only theme configuration file — where all tokens live. Single source of truth. |
| `frontend/src/app/layout.tsx` | Root layout — add flash-prevention inline script in `<head>` |
| `frontend/src/store/themeStore.ts` | New — Zustand persist store for `'light' \| 'dark' \| 'system'` preference |
| `frontend/src/components/layout/ThemeToggle.tsx` | New — sun/moon toggle button client component |
| `frontend/src/components/layout/Header.tsx` | Add ThemeToggle, migrate hardcoded color classes to semantic tokens |
| `frontend/src/components/layout/Sidebar.tsx` | Migrate hardcoded color classes; sidebar stays dark in both modes |
| `frontend/src/components/layout/Footer.tsx` | Migrate hardcoded color classes |
| `frontend/src/components/common/Badge.tsx` | Add `purple` variant, replace hardcoded classes with semantic tokens |
| `frontend/src/components/ui/Alert.tsx` | Replace hardcoded classes with semantic status tokens |
| `frontend/src/components/dashboard/StatCard.tsx` | `bg-white` → `bg-bg-surface`, text classes → semantic equivalents |
| `frontend/src/components/grades/GradeTable.tsx` | Change `Project` type from `'gray'` to `'purple'`, remove workaround comment |
| `frontend/src/components/students/StudentTable.tsx` | Update local `BadgeVariant` type to include `'purple'` |

---

## Additional Notes

### No New Dependencies Required

The entire plan is implemented using:
- Tailwind v4's native `@theme` and `@variant` directives (already installed)
- Zustand's built-in `persist` middleware (already installed, used by `authStore`)
- Next.js `dangerouslySetInnerHTML` for the flash-prevention script (built-in)

`next-themes` is a popular alternative for the theme toggle but adds a dependency. The Zustand approach is preferred here to stay consistent with the existing store pattern.

### Tailwind v4 Token Naming Convention

In Tailwind v4, tokens defined in `@theme inline` as `--color-bg-surface` become available as utility classes `bg-bg-surface`, `text-bg-surface`, etc. The naming convention chosen here (`bg-*` prefix for background tokens, `text-*` prefix for text tokens) is intentional — it makes the utility class read naturally: `bg-bg-surface` clearly means "background color: surface".

If the double-`bg` feels awkward, an alternative convention is to drop the category prefix and name tokens semantically: `--color-surface`, `--color-muted-text`, etc., yielding `bg-surface`, `text-muted-text`. Either is valid — just pick one and apply it consistently across all six phases.

### Sidebar Decision

The sidebar (`bg-gray-900`) is intentionally kept dark in both light and dark modes. This is a common UX pattern in admin/portal applications. The `--color-bg-sidebar` token is set to `#111827` (gray-900) in both `:root` and `.dark`, so toggling the theme does not affect the sidebar color. If this decision changes in the future, only the token value needs updating — not any component class.

### Recommended Implementation Order for a Single Developer

If implementing solo in one session, the recommended order is:
1. Phase 1 + Phase 2 together (both are changes to the same file)
2. Phase 4 (layout shell — gives immediate visible feedback)
3. Phase 3 (toggle — now you can actually test switching)
4. Phase 5 (shared components — high leverage, few files)
5. Phase 6 (full sweep — mechanical but thorough)
