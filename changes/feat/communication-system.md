# Communication System

**Date**: 2026-03-08
**Type**: feat
**Scope**: backend

## Summary
Implemented the full communication system for the school portal, covering announcements, direct messages, and notifications. All three subsystems follow the established layered architecture (routes → controllers → services) and are registered on the Express app.

## Changes Made

### New Files
- `backend/src/services/announcement.service.ts` — CRUD + active-for-user query with audience/class filtering
- `backend/src/controllers/announcement.controller.ts` — HTTP handlers: list, getById, create, update, remove, getMyAnnouncements
- `backend/src/routes/announcement.routes.ts` — REST routes with role-based authorization
- `backend/src/services/message.service.ts` — Inbox, conversation thread, send, mark-read, unread count
- `backend/src/controllers/message.controller.ts` — HTTP handlers: getInbox, getConversation, send, markRead, getUnreadCount
- `backend/src/routes/message.routes.ts` — REST routes for messaging
- `backend/src/services/notification.service.ts` — Per-user notifications with pagination, bulk create, mark-read, mark-all-read
- `backend/src/controllers/notification.controller.ts` — HTTP handlers: list, getUnreadCount, markRead, markAllRead
- `backend/src/routes/notification.routes.ts` — REST routes for notifications

### Modified Files
- `backend/src/app.ts` — Registered `/api/announcements`, `/api/messages`, and `/api/notifications` routes

## Design Decisions

### Announcement Soft Delete
The `Announcement` model has no explicit `status` field. Soft delete is implemented by setting `isPublished = false`, which effectively hides the announcement from all active queries. This avoids irreversible data loss while keeping the record for audit purposes.

### getMyAnnouncements — Class ID Resolution in Controller
The `getActiveForUser` service function is deliberately kept pure (just querying announcements). The controller resolves the user's class IDs by querying the `Student` or `Teacher` models based on JWT roles, then passes those IDs into the service. This keeps the service testable and role-agnostic.

### Message Inbox Deduplication in Application Layer
PostgreSQL does not natively support `DISTINCT ON` through Prisma's query builder. The inbox deduplication (one latest message per conversation partner) is done in the application layer using a `Set` after fetching all messages ordered by `sentAt DESC`. This is acceptable given typical inbox sizes; can be replaced with a raw query for very large datasets.

### Notification createBulk
Uses `createMany` for efficiency when broadcasting notifications to multiple users (e.g., after a new announcement). `skipDuplicates` is not set because each (userId, notificationId) pair is naturally unique via autoincrement PK.

### Static Routes Before Dynamic Routes
All static route segments (`/my`, `/inbox`, `/unread-count`, `/read-all`) are declared before their dynamic sibling routes (`/:id`, `/:userId`, `/:messageId/read`) to prevent Express from matching them as ID parameters.

### Authorization
- Announcements: `Administrator` and `Teacher` can create/update; only `Administrator` can delete (unpublish).
- Messages and Notifications: all authenticated users; ownership enforced at the service layer (markRead checks recipientId/userId).

## Database Changes
No schema changes. All models (`Announcement`, `Message`, `Notification`) already exist in `backend/prisma/schema.prisma`. No new migrations required.

## Testing Notes
- `GET /api/announcements/my` — requires a valid JWT; returns active, non-expired announcements targeted at the user's roles and enrolled classes.
- `POST /api/messages` body: `{ recipientId, content, subject? }` — sender is derived from JWT.
- `PATCH /api/messages/:messageId/read` — returns 403 if the authenticated user is not the recipient.
- `PATCH /api/notifications/read-all` — marks all unread notifications for the JWT user as read.
- Edge case: `getMyAnnouncements` with a user who has no student/teacher record returns only global (`All`) announcements.
- Edge case: sending a message to a non-existent recipientId will trigger a Prisma foreign key error, which surfaces as a 500; input validation (e.g., with zod) should be added in a follow-up.
