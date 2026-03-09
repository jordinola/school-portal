# Communication System UI — 2026-03-08

## Summary
Implemented Task 11: Communication System frontend. This includes a fully functional Announcements page with a create-announcement modal (role-gated), a NotificationBell component added to the Header with 30-second polling and mark-read/mark-all-read support, and a two-panel Messages page with a threaded inbox list and real-time chat bubble conversation view.

## Files Changed

### Created
- `frontend/src/types/announcement.ts` — `Announcement` interface
- `frontend/src/types/message.ts` — `Message` and `InboxThread` interfaces
- `frontend/src/types/notification.ts` — `Notification` interface
- `frontend/src/components/notifications/NotificationBell.tsx` — Bell icon with unread badge, dropdown panel, polling, mark-read actions
- `frontend/src/app/(dashboard)/messages/page.tsx` — Two-panel messages page (inbox + conversation)

### Modified
- `frontend/src/app/(dashboard)/announcements/page.tsx` — Full implementation replacing placeholder
- `frontend/src/components/layout/Header.tsx` — Added `<NotificationBell />` import and placement
- `frontend/src/components/layout/Sidebar.tsx` — Added Messages nav item (`/messages`, icon `✉`)

## Approach

### Announcements Page
- Fetches `GET /api/announcements/my` (user-scoped endpoint) on mount via `useCallback` + `useEffect`
- `AnnouncementCard` sub-component renders title, truncated content (200 chars), author, time-ago, optional target role badge (color-coded), and optional class tag
- `NewAnnouncementModal` uses `react-hook-form` + `yup` validation schema; fields: title (required, max 200), content (required), targetRole (select, defaults to "All"), expiresAt (optional date)
- Create button is only shown to users with `Administrator` or `Teacher` roles
- Inline pulse skeleton replaces `SkeletonCard` to match the card list layout

### NotificationBell
- Self-contained client component; lives in `frontend/src/components/notifications/`
- Uses `useEffect` + `setInterval(30_000)` for unread count polling via `GET /api/notifications/unread-count`
- Dropdown opens on click, fetches `GET /api/notifications?limit=10` once per open
- Outside-click detection via `useRef` + `document.addEventListener('mousedown', ...)`
- Per-notification mark-read: `PATCH /api/notifications/:id/read`; local state updated optimistically
- Mark-all-read: `PATCH /api/notifications/read-all`; local state updated in bulk
- All API failures are silent (no disruptive error UI for a notification bell)

### Messages Page
- Two-panel layout: left 288px inbox list, right flex-1 conversation — height fills viewport minus header/breadcrumb (`h-[calc(100vh-10rem)]`)
- `InboxItem` shows avatar initials, partner name, last message preview, time-ago, unread count badge
- `ConversationPanel` is mounted with a `key={partnerId}` so it fully resets when the user switches threads
- Messages rendered as `ChatBubble` components: sent = right-aligned blue, received = left-aligned gray
- Marking messages read fires `PATCH /api/messages/:messageId/read` for all unread messages where `receiverId === currentUserId` on load
- Send: `POST /api/messages` with `{ receiverId, content }`; Enter key submits, Shift+Enter inserts newline
- Auto-scroll to bottom via `useRef` + `scrollIntoView({ behavior: 'smooth' })` on messages change
- First thread in inbox is auto-selected on initial load

## Multilanguage
- i18Next is not yet configured in the codebase. All user-facing strings are English and are candidates for translation keys in a future i18n pass. Key strings include:
  - `announcements.page.title`, `announcements.modal.title`, `announcements.empty.*`
  - `notifications.panel.title`, `notifications.markAllRead`, `notifications.empty`
  - `messages.page.title`, `messages.inbox.empty`, `messages.compose.placeholder`

## Theme Changes
- No new Tailwind theme tokens or CSS custom properties introduced
- Colors used follow existing patterns: `blue-600` for primary actions, `gray-*` for text and borders, `indigo-*` for avatar backgrounds (consistent with TeacherCard pattern)
- `bg-blue-50/50` used for unread notification background (Tailwind opacity modifier, no new token needed)

## Dependencies
- No new packages added. `date-fns` (already installed) used for `formatDistanceToNow` and `format`.

## Testing Notes

### Announcements
1. Log in as an Administrator or Teacher — verify "+ New Announcement" button appears
2. Log in as a Student or Parent — verify button is absent
3. Click "+ New Announcement", submit with empty fields — verify validation errors appear
4. Submit a valid form — verify modal closes, list refreshes, new card appears
5. Verify long content is truncated at ~200 characters with ellipsis
6. Verify the targetRole badge color matches: Administrator=red, Teacher=blue, Student=green, Parent=yellow, All=gray
7. Log in as a user with no matching announcements — verify EmptyState renders

### NotificationBell
1. After login, verify bell appears in header between role badge and Logout button
2. If backend returns unread count > 0, verify red badge shows on bell
3. Click bell — verify dropdown opens and fetches notifications
4. Click "Mark as read" on an individual notification — verify dot changes and unread count decrements
5. Click "Mark all read" — verify all dots clear and count badge disappears
6. Wait 30 seconds without interaction — verify count refreshes in background (check network tab)
7. Click outside the panel — verify it closes

### Messages
1. Navigate to `/messages` — verify two-panel layout renders
2. Verify first thread is auto-selected and conversation loads
3. Click a different thread — verify `ConversationPanel` resets and loads new conversation
4. Type a message and press Enter — verify it appears as a sent bubble immediately
5. Press Shift+Enter — verify newline is inserted, not sent
6. Verify sent messages appear right-aligned blue, received messages left-aligned gray
7. Open a thread with unread messages — verify mark-read PATCH calls fire
8. Verify inbox thread unread badge clears when thread is selected
9. With empty inbox (new account) — verify EmptyState renders in left panel and right panel
