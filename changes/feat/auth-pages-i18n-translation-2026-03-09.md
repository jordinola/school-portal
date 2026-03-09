# Auth Pages i18n Translation — 2026-03-09

## Summary
Completed full i18n translation coverage for both auth pages. The login page was already fully translated. The register page had 11 hardcoded English string literals across yup validation messages, the success message, the role dropdown placeholder, and the "Staff" role label — all replaced with `t()` calls backed by proper translation keys.

## Files Changed

### Modified — source
- `frontend/src/app/(auth)/register/page.tsx`

### Modified — locale files
- `frontend/public/locales/es/auth.json`
- `frontend/public/locales/en/auth.json`
- `frontend/public/locales/fr/auth.json`
- `frontend/public/locales/es/common.json`
- `frontend/public/locales/en/common.json`
- `frontend/public/locales/fr/common.json`

## Approach

### Login page
No changes required. The file already had `useTranslation('auth')` imported and called, and every user-facing string was already using a `t('login.*')` key. The validation messages were also already using translation keys.

### Register page
The following hardcoded strings were replaced:

| Location | Hardcoded string | Replacement |
|---|---|---|
| yup `.min(3, ...)` | `'Username must be at least 3 characters'` | `t('auth:register.validation.usernameMin')` |
| yup `.required(...)` on username | `'Username is required'` (was partly translated) | `t('auth:register.validation.usernameRequired')` |
| yup `.email(...)` | `'Invalid email address'` | `t('auth:register.validation.emailInvalid')` |
| yup `.required(...)` on email | `'Email is required'` | `t('auth:register.validation.emailRequired')` |
| yup `.required(...)` on firstName | `'First name is required'` | `t('auth:register.validation.firstNameRequired')` |
| yup `.required(...)` on lastName | `'Last name is required'` | `t('auth:register.validation.lastNameRequired')` |
| yup `.min(8, ...)` on password | `'Password must be at least 8 characters'` | `t('auth:register.validation.passwordMin')` |
| yup `.required(...)` on password | `'Password is required'` | `t('auth:register.validation.passwordRequired')` |
| yup `.oneOf(...)` on confirmPassword | `'Passwords do not match'` | `t('auth:register.validation.passwordsMustMatch')` |
| yup `.required(...)` on confirmPassword | `'Please confirm your password'` | `t('auth:register.validation.confirmPasswordRequired')` |
| yup `.oneOf(...)` on role | `'Please select a valid role'` | `t('auth:register.validation.roleInvalid')` |
| yup `.required(...)` on role | `'Role is required'` | `t('auth:register.validation.roleRequired')` |
| `setSuccessMessage(...)` | `'Account created successfully. Redirecting...'` | `t('auth:register.successMessage')` |
| `getRoleLabel` staff entry | `'Staff'` | `t('common:staff')` |
| role select placeholder `<option>` | `'Select a role...'` | `t('auth:register.selectRole')` |

The `useTranslation` call was already present using the multi-namespace form `useTranslation(['auth', 'common'])`, which is correct for this component since role labels are sourced from `common`.

## Multilanguage

### New keys added to `auth.json` (all three locales)
Under `register`:
- `selectRole` — placeholder text for the role dropdown
- `successMessage` — success alert after successful registration
- `validation.usernameMin`
- `validation.usernameRequired`
- `validation.emailRequired`
- `validation.emailInvalid`
- `validation.firstNameRequired`
- `validation.lastNameRequired`
- `validation.passwordRequired`
- `validation.passwordMin`
- `validation.confirmPasswordRequired`
- `validation.passwordsMustMatch`
- `validation.roleRequired`
- `validation.roleInvalid`

### New keys added to `common.json` (all three locales)
- `staff` — the fifth role option that was missing from all three locale files

### Translations provided
| Key | es | en | fr |
|---|---|---|---|
| `common:staff` | Personal | Staff | Personnel |
| `auth:register.selectRole` | Selecciona un rol... | Select a role... | Sélectionnez un rôle... |
| `auth:register.successMessage` | Cuenta creada correctamente... | Account created successfully... | Compte créé avec succès... |

## Theme Changes
None.

## Dependencies
None.

## Testing Notes
1. Open `/register` in the browser.
2. Submit the form empty — verify all validation messages appear in the active language (no English fallback strings).
3. Enter a username shorter than 3 characters — verify the minimum-length message appears translated.
4. Enter mismatched passwords — verify the mismatch message appears translated.
5. Open the role dropdown — verify the placeholder reads in the active language and "Staff" appears translated.
6. Switch language (es → en → fr) and repeat steps 2–5 to confirm all three locales render correctly.
7. Complete a valid registration — verify the success alert text is translated (not the old hardcoded English string).
8. Confirm `/login` page is unaffected (already fully translated).
