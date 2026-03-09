# Real-Time Features — Socket.io Backend Setup

**Date**: 2026-03-08
**Type**: feat
**Scope**: backend

## Summary
Implemented a production-ready Socket.io 4 server attached to the existing HTTP server. Added JWT authentication middleware so only authenticated users can establish socket connections. Introduced real-time room management (personal user rooms, class rooms) and wired the notification service to push live events to connected clients whenever a notification is persisted.

## Changes Made
- **Created** `backend/src/socket/index.ts` — Socket.io server factory with JWT auth middleware, room management, event handlers, and a `getIO`/`setIO` singleton for service-layer access
- **Modified** `backend/src/app.ts` — Removed inline, unauthenticated `io` setup; replaced with `initSocket(httpServer)` call from the new socket module; maintained `io` export for backward compatibility
- **Modified** `backend/src/services/notification.service.ts` — `create` and `createBulk` now emit `notification:new` to the relevant user room(s) after persisting to the database; errors are silently swallowed so the service degrades gracefully in test environments where Socket.io is not initialized

## Design Decisions

### Socket module extracted from `app.ts`
The original `app.ts` had a bare `io.on('connection')` with no auth and no room logic. Extracting to `src/socket/index.ts` follows the single-responsibility principle and keeps `app.ts` as a pure Express/HTTP wiring file.

### JWT auth enforced at the transport layer
Using `io.use()` middleware to verify the JWT before the `connection` event fires means unauthenticated sockets are rejected immediately, never reaching event handlers. The token is read from `socket.handshake.auth['token']` (bracket notation required for strict TypeScript).

### `AuthenticatedSocket` local interface over `any`
Rather than casting to `any`, the socket is cast through `unknown` to a local `AuthenticatedSocket` interface that types the `user` property as `JwtPayload`. This keeps strict mode satisfied while avoiding polluting the global Socket type.

### `getIO`/`setIO` singleton pattern
Services that need to emit events call `getIO()`. It throws if Socket.io was never initialized, but all call sites wrap the call in `try/catch` so test suites that skip socket initialization are unaffected.

### `setIO` called inside `initSocket`
`initSocket` calls `setIO(io)` before returning so the singleton is registered in a single step, reducing the risk of a caller forgetting to register it.

### CORS origin: `FRONTEND_URL` preferred over `CORS_ORIGIN`
The socket CORS origin uses `process.env.FRONTEND_URL || config.cors.origin`. This allows deployments to configure a separate WebSocket origin from the REST API's CORS origin if needed.

### `createBulk` emits payload inline (not from DB)
`prisma.notification.createMany` does not return created records, so the emitted payload for bulk notifications is constructed from the input rather than the persisted rows. Individual `id` and `createdAt` values are unavailable; the client should refresh its notification list on receipt if it needs those fields.

## Database Changes
None — no schema changes required.

## Testing Notes
- Connect a Socket.io client with a valid JWT in `socket.handshake.auth.token`; verify connection succeeds and the client is placed in `user:<userId>` room
- Attempt connection without a token or with an invalid token; verify the socket is rejected with an `Authentication required` / `Invalid token` error
- Emit `join:class` with a class ID; then emit `attendance:update` from another socket in the same class and verify the first socket receives `attendance:updated`
- Call `POST /api/notifications` (or trigger `notification.service.create` internally); verify the connected client receives a `notification:new` event
- Run the notification service in a test environment without calling `initSocket`; verify no uncaught exceptions are thrown (silent catch path)
