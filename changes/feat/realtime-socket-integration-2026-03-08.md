# Task 13: Real-Time Features — Socket.io Client Integration

**Date**: 2026-03-08

---

## Summary

Added a full Socket.io client integration to the frontend. The implementation establishes a persistent authenticated WebSocket connection when a user logs into the dashboard, provides real-time attendance updates within the `AttendanceMarker` component, delivers real-time in-app notifications via a reusable hook, and tears down the connection cleanly on logout.

---

## Files Changed

### Created
- `frontend/src/lib/socket.ts` — Singleton socket instance (connect / get / disconnect)
- `frontend/src/hooks/useSocket.ts` — React hook for socket lifecycle tied to auth state
- `frontend/src/hooks/useAttendanceSocket.ts` — Hook that joins a class room and subscribes to `attendance:updated` events
- `frontend/src/hooks/useNotificationSocket.ts` — Hook that subscribes to `notification:new` events and maintains an unread count
- `frontend/src/components/layout/SocketProvider.tsx` — Thin `'use client'` wrapper that calls `useSocket()` so the Server Component layout can remain server-side

### Modified
- `frontend/src/app/(dashboard)/layout.tsx` — Wrapped children with `<SocketProvider>` to establish the socket connection on dashboard load
- `frontend/src/components/attendance/AttendanceMarker.tsx` — Integrated `useAttendanceSocket`; merges incoming socket updates into local state; renders an animated "Live" green badge in the table header when real-time data has been received
- `frontend/src/store/authStore.ts` — Logout action now calls `disconnectSocket()` before clearing auth state
- `frontend/package.json` — Added `socket.io-client: ^4.8.1` to dependencies

---

## Approach

### Singleton pattern for the socket
`socket.ts` exports three functions — `connectSocket`, `getSocket`, `disconnectSocket` — operating on a module-level singleton. This prevents duplicate connections across client-side navigations in the Next.js App Router where each page re-renders but module scope is preserved.

### Server Component compatibility
The dashboard `layout.tsx` is a Server Component. Adding `useSocket()` directly would cause a build error. `SocketProvider.tsx` is a minimal `'use client'` boundary that calls `useSocket()` and renders `children` unchanged, leaving the layout as a Server Component.

### Connection lifecycle
- Connect: triggered once in `useSocket` when `isAuthenticated && token` — idempotent because `connectSocket` returns early if `socket?.connected`
- Persist across navigations: `useSocket` intentionally omits a cleanup/disconnect on unmount so navigating between dashboard pages does not drop the connection
- Disconnect: called explicitly by `authStore.logout()` to ensure the socket is torn down when the user signs out, regardless of which component called logout

### AttendanceMarker real-time merge
Incoming `AttendanceUpdate` events are defensively validated (classId match + valid status string) before being merged into the local `attendance` state map via `setAttendance` functional update. The merge only applies to enrollments already known locally, preventing phantom rows. The "Live" badge renders once the first socket update has been received (`lastUpdate !== null`).

### Null-safety for `getSocket()`
Both `useAttendanceSocket` and `useNotificationSocket` read `getSocket()` at effect time and return early when it is `null`. This covers the race condition where a page mounts before `connectSocket` has been called (e.g., on very first render or SSR hydration).

---

## Multilanguage

No new user-facing strings were introduced. The "Live" badge text is a status indicator rendered inline — it is a strong candidate for a translation key (e.g., `attendance.liveIndicator`) once i18Next is configured in the project.

---

## Theme Changes

No new Tailwind theme tokens or CSS variables were introduced. The "Live" badge uses the existing Tailwind utility classes `bg-green-100`, `text-green-700`, `bg-green-500`, `bg-green-600`, and `animate-ping` (built-in Tailwind).

---

## Dependencies

| Package | Version | Reason |
|---|---|---|
| `socket.io-client` | `^4.8.1` | WebSocket/polling transport client for real-time server communication |

**Install command** (must be run after pulling these changes):
```bash
pnpm --filter frontend add socket.io-client
```

---

## Testing Notes

1. **Socket connection on login**
   - Log in as any user and open the browser DevTools Network tab, filter by "WS"
   - A WebSocket connection to `NEXT_PUBLIC_API_URL` should appear within ~1 second
   - Console should log: `Socket connected: <socket-id>`

2. **Socket disconnect on logout**
   - With the WS connection open, click Logout
   - The WebSocket frame should close in the Network tab
   - Console should log: `Socket disconnected: io client disconnect`

3. **AttendanceMarker live badge**
   - Open an attendance page for a class with enrolled students
   - From a second browser session (different user), trigger an `attendance:updated` event for the same classId
   - The "Live" animated green badge should appear in the Student column header
   - The status button for the affected enrollment should flip to match the incoming status

4. **AttendanceMarker defensive merge**
   - Emit an `attendance:updated` event with an enrollmentId that does not exist in the current class roster
   - Verify the local state does not change and no error is thrown

5. **Notification hook**
   - In a component that calls `useNotificationSocket()`, emit a `notification:new` event from the server
   - Verify `newNotification` is populated and `unreadCount` increments
   - Call `setUnreadCount(0)` (e.g., when user opens the notification panel) and verify the count resets

6. **Socket persistence across navigations**
   - Navigate between dashboard pages (e.g., Students → Courses → Attendance)
   - Verify only one WebSocket connection exists in the Network tab throughout
