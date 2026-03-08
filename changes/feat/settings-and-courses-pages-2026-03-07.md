# Settings & Courses Pages — 2026-03-07

## Summary

Implemented Tasks 3 and 4 of the School Portal v2 plan:

- **Task 3**: Replaced the empty Settings page with a fully functional tabbed profile/password management page backed by real API calls.
- **Task 4**: Replaced the empty Courses pages (list and detail) with fully functional pages including card grid, filters, status badges, and a class sections table.

A shared library of common UI primitives (`Badge`, `EmptyState`, `SkeletonCard`, `Pagination`) was also created for use across future pages.

---

## Files Changed

### Created
| File | Purpose |
|---|---|
| `frontend/src/types/course.ts` | Shared TypeScript interfaces: `Course`, `ClassSection`, `Teacher`, `Term` |
| `frontend/src/components/common/Badge.tsx` | Reusable badge pill with green/red/blue/yellow/gray variants |
| `frontend/src/components/common/EmptyState.tsx` | Centered empty state with icon, title, and optional description |
| `frontend/src/components/common/SkeletonCard.tsx` | Animated loading skeleton for card grids |
| `frontend/src/components/common/Pagination.tsx` | Prev/Next pagination with page indicator |
| `frontend/src/components/profile/ProfileForm.tsx` | Profile edit form: fetches profile on mount, submits PUT to `/api/users/profile` |
| `frontend/src/components/profile/ChangePasswordForm.tsx` | Password change form with show/hide toggles, clears on success |
| `frontend/src/components/courses/CourseCard.tsx` | Card for a single course: code, name, department, grade, credits, badges, links to detail |
| `frontend/src/components/courses/CourseFilters.tsx` | Search input + status dropdown filter bar |
| `frontend/src/components/courses/CourseForm.tsx` | Placeholder component (coming soon) for future course creation |

### Modified
| File | Change |
|---|---|
| `frontend/src/app/(dashboard)/settings/page.tsx` | Full replacement: tabbed layout with Profile and Change Password tabs |
| `frontend/src/app/(dashboard)/courses/page.tsx` | Full replacement: fetches courses list, applies filters, renders card grid |
| `frontend/src/app/(dashboard)/courses/[id]/page.tsx` | Full replacement: fetches course detail, renders info tiles and class sections table |

---

## Approach

### Settings Page
- Uses local `useState` to track the active tab (`'Profile'` | `'Change Password'`). Tab switching is instant with no re-fetch.
- `ProfileForm` fetches `GET /api/users/profile` on mount via `useEffect` and calls `reset()` from react-hook-form to pre-fill the form without triggering dirty-state.
- `ChangePasswordForm` clears all fields via `reset()` after a successful password change, preventing accidental resubmission.
- Both forms show inline `Alert` components (reusing the existing `ui/Alert`) for success and error feedback.
- Password fields include an accessible show/hide toggle button with `aria-label`.
- Yup schema marks all profile fields as optional strings, matching the API contract where these fields may not yet be set for a user.

### Courses List Page
- Status filtering is server-driven: the `status` query param is sent to `GET /api/courses?status=Active|Inactive`. When "All" is selected no param is sent.
- Name/code search is client-driven (`useMemo`) to avoid a round-trip on every keystroke. This is valid because the full list for a given status is already in memory.
- The "Add Course" button is conditionally rendered only for users whose `roles` array includes `'Administrator'`, matching the auth store shape (`roles: string[]`).
- Loading state uses six `SkeletonCard` components for a natural-feeling grid placeholder.

### Course Detail Page
- Uses React 19's `use(params)` to unwrap the `Promise<{ id: string }>` that Next.js 16 App Router passes to client page components.
- `classSections` is treated as optional (the API contract on `Course` does not always include it) — an empty state message is shown if the array is absent or empty.
- Time values are formatted from 24-hour `HH:MM:SS` to 12-hour with AM/PM. Date values use `date-fns format` (already installed).
- `InfoTile` is a file-local sub-component (not exported) keeping the detail page self-contained.

### Common Components
- `Badge` covers all status/category cases with a strict `BadgeVariant` union type.
- `Pagination` returns `null` when `totalPages <= 1` to avoid rendering an unnecessary control.

---

## Multilanguage

i18Next is not yet configured in this codebase. All user-facing strings are English literals, consistent with the current state of the project. When i18Next is introduced, the following strings will need translation keys:

- Settings page: tab labels, page title
- ProfileForm: field labels, button text, success/error messages
- ChangePasswordForm: field labels, button text, messages
- CoursesPage: page title, "Add Course" button, empty state messages
- CourseDetailPage: section headings, table column headers, empty message, back link
- Common components: "Previous", "Next", "Page X of Y" in Pagination

---

## Theme Changes

No new Tailwind theme tokens or CSS custom properties were introduced. All styling uses the existing design system conventions defined in the task spec:
- Cards: `rounded-xl border border-gray-100 bg-white shadow-sm hover:shadow-md transition-shadow`
- Primary button: `bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 text-sm font-medium`
- Input: `rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500`

---

## Dependencies

No new packages were added. All libraries used (`react-hook-form`, `@hookform/resolvers`, `yup`, `axios`, `zustand`, `date-fns`) were already installed.

---

## Testing Notes

### Settings — Profile Tab
1. Navigate to `/settings`.
2. Verify the Profile tab is active by default and the form fields are pre-filled from `GET /api/users/profile`.
3. Edit any field and click "Save Changes" — verify the success alert appears.
4. Simulate a network error (kill backend) — verify the error alert appears with a message.
5. Verify the loading spinner appears while the profile fetch is in progress.

### Settings — Change Password Tab
1. Click the "Change Password" tab.
2. Submit with an empty form — verify inline validation errors appear for all three fields.
3. Enter a new password shorter than 8 characters — verify the minimum-length error appears.
4. Enter mismatched confirm password — verify the "Passwords do not match" error.
5. Submit a valid form — verify the success alert appears and all fields are cleared.
6. Simulate an API error — verify the error alert appears.

### Courses List
1. Navigate to `/courses`.
2. Verify six skeleton cards appear during load, then are replaced by real course cards.
3. Verify each card shows: course code, name, department, grade level, credits, badges.
4. Select "Active" from the status dropdown — verify the request includes `?status=Active` and only active courses appear.
5. Type in the search box — verify the grid filters client-side without a new API request.
6. Verify "Add Course" button is visible only when logged in as an Administrator role.
7. Clear all courses (or select a status with none) — verify the empty state message appears.

### Course Detail
1. Click any course card — verify navigation to `/courses/{id}`.
2. Verify the header shows: code pill, name, department, description, status/mandatory badges.
3. Verify the four info tiles show: credits, grade level, mandatory (Yes/No), status.
4. Verify the class sections table renders with all columns (or shows the empty message if none exist).
5. Click "Back to Courses" — verify navigation returns to `/courses`.
6. Navigate to a non-existent course ID — verify the error alert and back link render correctly.
