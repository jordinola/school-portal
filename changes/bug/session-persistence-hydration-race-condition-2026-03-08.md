# Bug Fix: Session Persistence Hydration Race Condition

**Date**: 2026-03-08
**Severity**: Critical — all authenticated users were redirected to /login on every page load or refresh

---

## Summary

Zustand's `persist` middleware rehydrates from localStorage **asynchronously** after the initial render. On the very first render the store returns its default values (`isAuthenticated: false`, `user: null`, `token: null`) before localStorage has been read. `AuthGuard` was checking `isAuthenticated` unconditionally on that first render and calling `router.replace('/login')` immediately, evicting every authenticated user on every page load or refresh.

Three files were changed to fix this across the full auth flow.

---

## Files Changed

| File | Change |
|------|--------|
| `frontend/src/store/authStore.ts` | Added `_hasHydrated` flag, `setHasHydrated` action, `partialize` config, and `onRehydrateStorage` callback |
| `frontend/src/components/auth/AuthGuard.tsx` | Gate redirect and render on `_hasHydrated`; show `<Spinner>` during hydration window |
| `frontend/src/lib/axios.ts` | Guard 401 logout behind `_hasHydrated` to prevent wiping a valid session during the hydration window |

---

## Approach

### 1. `authStore.ts` — Hydration flag

A `_hasHydrated: boolean` field (default `false`) was added to the store interface and initial state. A `setHasHydrated` action toggles it. The `persist` config now includes:

- **`partialize`**: excludes `_hasHydrated` and all action functions from the serialised snapshot in localStorage. The flag is runtime-only — it *must* start as `false` on every page load so that consumers correctly wait for the callback.
- **`onRehydrateStorage`**: the callback Zustand calls after reading localStorage. It calls `state?.setHasHydrated(true)`, which triggers a re-render in any subscriber watching that slice.

### 2. `AuthGuard.tsx` — Wait before deciding

The component now reads both `isAuthenticated` and `_hasHydrated` from the store.

- The `useEffect` that drives the redirect is unchanged in logic but now adds `hasHydrated` to its condition: `if (hasHydrated && !isAuthenticated)`. This means the redirect only fires once we know the real auth state.
- The synchronous render path now returns a centered `<Spinner size="lg" />` while `!hasHydrated`, instead of `null`. This prevents a blank flash and gives users visible feedback during the brief hydration window (typically < 50 ms).
- After hydration, if `!isAuthenticated`, it returns `null` as before while the router effect takes hold.

### 3. `axios.ts` — Safe 401 handling

The response interceptor's logout call is now gated:

```typescript
if (useAuthStore.getState()._hasHydrated) {
  useAuthStore.getState().logout();
  window.location.href = '/login';
}
```

Without this guard, any API request that fires (e.g., from an effect in a dashboard component) and receives a 401 *before* hydration completes would call `logout()`, which resets the store and writes empty values back to localStorage — permanently destroying the valid session. The guard ensures this only happens when the 401 is genuinely a post-hydration authentication failure.

---

## Multilanguage

No new translation keys were introduced. This fix is purely runtime state logic.

---

## Theme Changes

No new Tailwind theme tokens or CSS variables were introduced.

---

## Dependencies

No new packages were added.

---

## Testing Notes

### Happy path — authenticated user
1. Log in successfully.
2. Hard-refresh the page (`Cmd+Shift+R`). Expect: brief spinner, then dashboard content. No redirect to /login.
3. Open a new tab to any protected route (e.g., `/students`). Expect: same result.

### Unauthenticated user
1. Open a private/incognito window with no localStorage entry.
2. Navigate to `/dashboard` or any protected route. Expect: spinner briefly, then redirect to `/login`.

### Logout flow
1. While authenticated, click logout. Expect: redirect to `/login`, localStorage `auth-storage` key is cleared or reset.

### 401 during hydration window (edge case)
1. Open DevTools → Network → set throttling to "Slow 3G" to widen the hydration window.
2. Navigate to a dashboard page that fires an API request on mount.
3. Use DevTools to override the response to a 401 for that first request.
4. Expect: the 401 is rejected (the request fails in the UI), but the user is **not** logged out and **not** redirected to /login, because `_hasHydrated` is still `false` at that point. Once hydration completes the user remains authenticated.

### 401 after hydration (genuine expired token)
1. Manually delete or corrupt the token in localStorage (`auth-storage`), then trigger an authenticated API call.
2. Alternatively, let the token expire server-side.
3. Expect: on the next 401 response (after hydration), `logout()` fires, localStorage is cleared, and the user is redirected to `/login`.
