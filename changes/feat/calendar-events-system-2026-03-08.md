# Feature: Calendar / Events System

**Date**: 2026-03-08
**Type**: feat
**Author**: fullstack-agent

## Summary

Implements a full-stack Calendar/Events system (Task 14 — Advanced Features) that allows administrators and teachers to create and manage school events, while all authenticated users can browse events via a month-grid calendar view and an upcoming events sidebar.

## Changes Made

### Backend

- **`backend/src/services/calendarEvent.service.ts`** (new)
  Uses the existing `Event` Prisma model. Provides `findAll` (paginated, with `startDate`/`endDate`/`type` filters), `findById`, `create`, `update`, `remove` (hard delete — `Event` has no soft-delete field in schema), and `getUpcoming` (next N events from today ordered by `startDate`).

- **`backend/src/controllers/calendarEvent.controller.ts`** (new)
  Thin controller layer that parses query params, delegates to the service, and returns consistent `{ data }` shapes. Handles 404 responses for "Event not found" errors.

- **`backend/src/routes/calendarEvent.routes.ts`** (new)
  Express 5 router (`IRouter`). Static `/upcoming` route registered before `/:id`. Auth/authz middleware applied: `authenticate` on all routes, `authorize('Administrator', 'Teacher')` on POST/PATCH, `authorize('Administrator')` on DELETE.

- **`backend/src/app.ts`** (modified)
  Added import of `calendarEventRouter` and mounted it at `app.use('/api/calendar', calendarEventRouter)`.

### Frontend

- **`frontend/src/types/calendar.ts`** (new)
  Defines `EventType`, `CalendarEvent`, and response/form value interfaces. Maps to the backend `Event` model fields with frontend-friendly names (`allDay`, `type`, `createdBy`).

- **`frontend/src/components/calendar/EventCard.tsx`** (new)
  Displays a single event with a colored left border keyed to event type (Holiday=red, Exam=purple, Assignment=blue, Meeting=green, Other=gray), date range formatting, optional location, description excerpt, and creator name.

- **`frontend/src/components/calendar/CalendarView.tsx`** (new)
  `'use client'` month-grid calendar built purely with TailwindCSS v4 and `date-fns`. Features: prev/next month navigation, Today button, 7-column day grid filling with days from surrounding months, colored dot indicators per event type (max 3 dots + overflow count per day), click-to-select day with a detail panel showing that day's events, and a type legend below the grid.

- **`frontend/src/app/(dashboard)/calendar/page.tsx`** (new)
  `'use client'` page. Fetches both `GET /api/calendar` (filtered to current month's date range, limit 100) and `GET /api/calendar/upcoming` in parallel. Normalizes the backend field names (`eventType` → `type`, `isAllDay` → `allDay`, `creator` → `createdBy`). Renders `<CalendarView>` + upcoming events sidebar. Admins/Teachers see an "Add Event" button that opens a `NewEventModal` (React Hook Form + Yup validation).

- **`frontend/src/components/layout/Sidebar.tsx`** (modified)
  Added `{ href: "/calendar", label: "Calendar", icon: "📅" }` nav item between Announcements and Messages.

## Design Decisions

- **Used existing `Event` model**: The Prisma schema already had an `Event` model so no migration was needed. The model does not have a `classId` field, so class targeting is not available in this iteration. If class-scoped events are needed in future, a `classId` column can be added to the schema.
- **Hard delete for events**: The `Event` model has no `isDeleted`/`status` field, so `remove` uses `prisma.event.delete` (hard delete). This is consistent with the schema design.
- **Field normalization at the page level**: The backend returns Prisma field names (`eventType`, `isAllDay`, `creator`). The page normalizes these to the cleaner frontend `CalendarEvent` interface shape so all child components stay decoupled from the raw API shape.
- **Pure CSS calendar grid**: No external calendar library (react-big-calendar, fullcalendar, etc.) was used. The grid is built with CSS Grid (7 columns), `date-fns` utilities for day-of-week alignment, and TailwindCSS classes — keeping the bundle lean.
- **Date range fetch**: The calendar page fetches events with `startDate`/`endDate` params scoped to the current visible month. The `getUpcoming` endpoint independently fetches the next 5 events from today regardless of the viewed month.

## Testing Notes

1. Start the backend and frontend with `pnpm dev` in each workspace.
2. Log in as an Administrator or Teacher.
3. Navigate to `/calendar` via the sidebar.
4. Verify the month grid renders with prev/next navigation working.
5. Click "Add Event", fill the form (title, type, startDate required), and submit. The calendar should refresh and show the new event dot on the correct day.
6. Click a day cell that has events — a detail panel should appear below the grid with `<EventCard>` components for each event on that day.
7. Verify the "Upcoming Events" sidebar lists the next 5 events chronologically.
8. Log in as a Student — verify the "Add Event" button is not shown, and the calendar is read-only.
9. Test DELETE via the API directly with an Administrator token: `DELETE /api/calendar/:id` should return `{ message: 'Event deleted' }`.

## Related Areas

- `backend/prisma/schema.prisma` — `Event` model is at the bottom of the file. If class-scoped events are required in the future, add `classId Int? @map("class_id")` and a `class Class?` relation, then run `prisma migrate dev`.
- `frontend/src/components/layout/Sidebar.tsx` — Calendar nav item added; ordering can be adjusted.
- The `NotificationType` enum in the schema already includes `Event` — future work could wire event creation to trigger notifications.
