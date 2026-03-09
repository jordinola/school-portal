# i18n Infrastructure Setup

**Date:** 2026-03-09
**Task:** Task 1 — Install packages and create i18n configuration

## Summary

Installed i18n packages and wired up the full i18n infrastructure for the school portal frontend. This includes the i18next configuration module, a Zustand language store, a client-side `I18nProvider`, and a `LanguageSelector` component. The setup supports three languages (`es`, `en`, `fr`) with Spanish as the fallback, loads locale JSON files from `public/locales/` via `fetch()`, and persists the user's language choice to `localStorage` under the key `i18n-language` (the same key read by `i18next-browser-languagedetector`).

## Files Changed

| File | Action |
|---|---|
| `frontend/src/lib/i18n.ts` | Modified — switched from dynamic `import()` to `fetch('/locales/...')` for loading locale JSON |
| `frontend/src/store/languageStore.ts` | Rewritten — simplified storage to use default Zustand `persist` with a manual `localStorage.setItem('i18n-language', ...)` call inside `setLanguage` |
| `frontend/src/components/providers/I18nProvider.tsx` | Rewritten — simplified to a `useEffect`-based sync provider (no `I18nextProvider` wrapper, no ready-state gating) |
| `frontend/src/components/common/LanguageSelector.tsx` | Created — button-group language switcher at the canonical `common/` path |
| `frontend/src/app/layout.tsx` | No change required — already had `<I18nProvider>` wrapping children and `lang="es"` on `<html>` |

## Approach

### `fetch()` instead of dynamic `import()`
Next.js App Router does not reliably resolve dynamic `import()` paths that point into `public/`. Using `fetch('/locales/${language}/${namespace}.json')` targets the static file server directly, which is guaranteed to work for files in `public/locales/`.

### Simplified `languageStore`
The previous implementation used a custom `storage` adapter to write the raw language code string to localStorage. This was replaced with the simpler pattern: use default Zustand `persist` (which writes a JSON object under `language-storage`) and additionally call `localStorage.setItem('i18n-language', language)` inside `setLanguage` to keep the i18next detector key in sync. Both keys are maintained independently.

### `I18nProvider` as a thin sync layer
The previous implementation used `I18nextProvider` and gated rendering behind an `isInitialized` flag, which could cause a blank screen during initialization. The new implementation simply imports `@/lib/i18n` as a side effect (triggering initialization) and uses a `useEffect` to sync language changes — no render blocking.

### `LanguageSelector` location
The component spec places `LanguageSelector` at `src/components/common/`. The existing implementation at `src/components/layout/LanguageSelector.tsx` was left intact to avoid breaking existing imports; the canonical `common/` version was created as specified.

## Multilanguage

No new translation keys were added in this task. This task establishes the infrastructure only — translation keys will be added in subsequent tasks when individual pages are migrated.

## Theme Changes

No new Tailwind theme tokens or CSS variables introduced. The `LanguageSelector` uses existing semantic tokens: `bg-primary`, `text-white`, `text-text-muted`, `bg-bg-subtle`, `text-text-secondary`.

## Dependencies

Packages added to `frontend/`:

| Package | Purpose |
|---|---|
| `i18next` | Core i18n engine |
| `react-i18next` | React bindings (`useTranslation`, `I18nextProvider`) |
| `i18next-browser-languagedetector` | Auto-detects language from localStorage / browser `Accept-Language` |
| `i18next-resources-to-backend` | Lazy-loads locale JSON files on demand |

## Testing Notes

1. Start the dev server: `cd frontend && pnpm dev`
2. Open the app in a browser. Confirm no console errors related to i18next initialization.
3. Open DevTools > Application > Local Storage. Confirm the key `i18n-language` is present after any page load.
4. Click each language button in the `LanguageSelector`. Confirm:
   - `localStorage['i18n-language']` updates to `es`, `en`, or `fr`
   - `document.documentElement.lang` attribute updates accordingly
   - i18next loads the corresponding locale files (Network tab shows requests to `/locales/<lang>/<namespace>.json`)
5. Refresh the page. Confirm the previously selected language is restored from localStorage.
6. Edge case: Clear localStorage and reload. App should default to `es`.
7. Edge case: Set browser language to `fr` with no localStorage entry. App should detect `fr`.
