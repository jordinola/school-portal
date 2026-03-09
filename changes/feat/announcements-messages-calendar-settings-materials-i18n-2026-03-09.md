# i18n Translation — Announcements, Messages, Calendar, Settings, Materials

**Date:** 2026-03-09
**Type:** Feature (i18n translation pass)

---

## Summary

Translated all user-facing string literals in the Announcements, Messages, Calendar, Settings, and Materials pages/components to use i18next. Every hardcoded display string has been replaced with a `t()` call from the appropriate namespace. Locale JSON files for `en`, `es`, and `fr` were updated with all required keys.

---

## Files Changed

### Components / Pages (string replacement only — logic untouched)

| File | Namespace |
|---|---|
| `frontend/src/app/(dashboard)/announcements/page.tsx` | `announcements`, `common` |
| `frontend/src/app/(dashboard)/messages/page.tsx` | `messages` |
| `frontend/src/app/(dashboard)/calendar/page.tsx` | `calendar`, `common` |
| `frontend/src/app/(dashboard)/settings/page.tsx` | `settings` |
| `frontend/src/components/calendar/EventCard.tsx` | `calendar` |
| `frontend/src/components/materials/MaterialForm.tsx` | `materials`, `common` |

### Locale files updated (all 3 languages: en, es, fr)

| File | Keys added / changed |
|---|---|
| `public/locales/{en,es,fr}/announcements.json` | `addAnnouncement`, `announcementTitle`, `content`, `audience`, `noAnnouncements`, `postedBy`, `audiences.*` |
| `public/locales/{en,es,fr}/messages.json` | `sending`, `inbox`, `sent`, `noMessages`, `selectConversation`, `selectConversationDesc`, `typeMessage`, `you`, `sendError` |
| `public/locales/{en,es,fr}/calendar.json` | `addNewEvent`, `upcomingEvents`, `noUpcomingEvents`, `noUpcomingDesc`, `eventType`, `endDateOptional`, `locationOptional`, `descriptionOptional`, `allDay`, `saving`, `addEvent2`, `loadError`, `createError`, `types.*` |
| `public/locales/{en,es,fr}/settings.json` | `changePassword`, `appearance`, `light`, `dark`, `system`, `selectLanguage`, `save`, `saving`, `saveSuccess`, `saveError` |
| `public/locales/{en,es,fr}/materials.json` | `addCourseMaterial`, `adding`, `addError`, `materialTitle`, `type`, `storageProvider`, `fileUrl`, `fileSizeMb` |

---

## Approach

- Added `useTranslation` from `react-i18next` to each component. Where a component uses two namespaces (e.g., both `announcements` and `common`), two `useTranslation` calls with aliased `t` functions were used (`t` and `tCommon`).
- All TypeScript types, react-hook-form registrations, yup schemas, API calls, and business logic were left untouched — only JSX string literals were replaced.
- `AnnouncementCard` and `EventCard` sub-components were given their own `useTranslation` call since they render user-visible text independently.
- `EventCard` previously had hardcoded labels in the `typeStyles` map; these were removed from the map and resolved at render time via `t('types.${type}')` with a `defaultValue` fallback to the raw type string.
- The Settings page tab array was refactored from a `const` string tuple to a derived array of `{ key, label }` objects so that translated labels are computed at render time from the `settings` namespace.
- `common.json` already contained `description`, `title`, `type`, `publish`, `publishing`, `cancel`, and `optional` keys — these were used directly via `tCommon()`.

---

## Multilanguage

### New translation keys

**announcements namespace**
- `addAnnouncement`, `announcementTitle`, `content`, `audience`, `noAnnouncements`, `postedBy` (interpolated: `{{name}}`), `audiences.All`, `audiences.Administrator`, `audiences.Teacher`, `audiences.Student`, `audiences.Parent`

**messages namespace**
- `sending`, `inbox`, `sent`, `noMessages`, `selectConversation`, `selectConversationDesc`, `typeMessage`, `you`, `sendError`, `noMessagesDescription`

**calendar namespace**
- `addNewEvent`, `upcomingEvents`, `noUpcomingEvents`, `noUpcomingDesc`, `eventTitle`, `eventType`, `startDate`, `endDateOptional`, `locationOptional`, `descriptionOptional`, `allDay`, `saving`, `addEvent2`, `loadError`, `createError`, `types.Holiday`, `types.Exam`, `types.Assignment`, `types.Meeting`, `types.Other`

**settings namespace**
- `changePassword`, `appearance`, `light`, `dark`, `system`, `selectLanguage`, `save`, `saving`, `saveSuccess`, `saveError`

**materials namespace**
- `addCourseMaterial`, `adding`, `addError`, `materialTitle`, `type`, `storageProvider`, `fileUrl`, `fileSizeMb`

---

## Theme Changes

None.

---

## Dependencies

None — `react-i18next` was already installed.

---

## Testing Notes

1. Switch language via `LanguageSelector` (es / en / fr) and verify all text in each page changes correctly.
2. **Announcements**: Open the "New Announcement" modal; verify all form labels (Title, Content, Target Audience, Expires At), audience dropdown options, Publish/Publishing/Cancel buttons, and the "Posted by" footer in each card use translated text.
3. **Messages**: Verify the "Inbox" sidebar heading, empty state, compose placeholder, send button `aria-label`, and error messages are translated.
4. **Calendar**: Open the "Add Event" modal; verify all field labels (Title, Type, Start Date, End Date, Location, Description, All-day), event type `<select>` options, Add Event / Saving / Cancel buttons, and the "Upcoming Events" sidebar heading are translated.
5. **Settings**: Verify "Settings" heading and "Profile" / "Change Password" tab labels are translated.
6. **Materials**: Open `MaterialForm` (e.g., from a course detail page); verify "Add Course Material" heading, all field labels, and Add Material / Adding / Cancel buttons are translated.
7. **EventCard**: Verify event type badge labels ("Holiday", "Exam", etc.) translate in the upcoming events sidebar.
8. Verify `pnpm exec tsc --noEmit` passes with zero errors after changes (confirmed clean).
