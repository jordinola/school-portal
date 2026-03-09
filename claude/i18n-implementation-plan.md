# i18n Implementation Plan — School Portal Frontend

## Current State

No i18n system exists. All UI text is hardcoded in JSX across every component and page. There is no language store, no translation files, and none of the required packages (`i18next`, `react-i18next`, `i18next-browser-languagedetector`) are installed. The `frontend/src/store/` directory contains only `authStore.ts` and `themeStore.ts`.

### What Exists Today

- `frontend/src/store/themeStore.ts` — Zustand `persist` store, exact pattern to replicate for the language store
- `frontend/src/app/layout.tsx` — bare root layout with no providers beyond the body; `<html lang="en">` is hardcoded and must be made dynamic
- `frontend/src/components/layout/Header.tsx` — hardcoded `"Logout"`, `"Guest"`, `"School Portal"`
- `frontend/src/components/layout/Sidebar.tsx` — `navItems` array with hardcoded English labels
- `frontend/src/components/layout/Footer.tsx` — `"School Portal. All rights reserved."`
- `frontend/src/components/notifications/NotificationBell.tsx` — `"Notifications"`, `"Mark all read"`, `"You have no notifications."`, `"Could not load notifications."`
- All pages under `(auth)/` and `(dashboard)/` have hardcoded English strings throughout

### Volume Estimate

| Domain | Files with strings |
|---|---|
| Layout (Sidebar, Header, Footer) | 3 |
| Auth pages (login, register) | 2 |
| Dashboard (page + 3 role components) | 4 |
| Students | 3 (page, `[id]`, StudentTable) |
| Teachers | 3 (page, `[id]`, TeacherCard) |
| Courses | 3 (page, `[id]`, CourseCard/Form/Filters) |
| Grades | 2 (page, GradeTable/Form) |
| Attendance | 2 (page, AttendanceMarker/Report) |
| Announcements | 1 (page — large, includes modal) |
| Messages | 1 |
| Calendar | 2 (page, CalendarView/EventCard) |
| Settings | 3 (page, ProfileForm, ChangePasswordForm) |
| Materials | 3 (MaterialCard, MaterialForm, MaterialList) |
| Notifications | 1 (NotificationBell) |
| Common UI | 4 (EmptyState, Badge, Alert, Pagination) |
| **Total** | **~37 files** |

---

## Success Criteria

- Spanish (`es`) is the default and fallback language; the app renders in Spanish on first visit with no `localStorage` entry.
- English (`en`) and French (`fr`) are fully available and switch instantly without a page reload.
- The selected language persists across page refreshes via `localStorage` (key `i18n-language`).
- No URL changes when the language changes — no `/es/`, `/en/` prefixes.
- Zero hardcoded UI strings remain in any `.tsx` file (verifiable with a `grep` command).
- `t('key')` calls are type-safe via TypeScript module augmentation.
- The `<html lang="...">` attribute updates to match the active language.

---

## Implementation Plan

---

### Task 1 — Package Installation and i18next Configuration

**Goal.** Install the i18n packages and create the central `i18next` configuration module that all components will import from.

**Files.**
- `frontend/package.json` — add dependencies
- `frontend/src/lib/i18n.ts` — new file, core i18next config

**Packages to install (run from `frontend/`).**

```bash
pnpm add i18next react-i18next i18next-browser-languagedetector i18next-resources-to-backend
```

| Package | Purpose |
|---|---|
| `i18next` | Core translation engine |
| `react-i18next` | React bindings — `useTranslation`, `Trans`, `I18nextProvider` |
| `i18next-browser-languagedetector` | Detects language from localStorage, navigator, html tag |
| `i18next-resources-to-backend` | Lazy-loads JSON translation files from `public/locales/` |

**Implementation — `frontend/src/lib/i18n.ts`.**

```typescript
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import resourcesToBackend from 'i18next-resources-to-backend';

export const SUPPORTED_LANGUAGES = ['es', 'en', 'fr'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const LANGUAGE_LABELS: Record<SupportedLanguage, { label: string; flag: string }> = {
  es: { label: 'Español', flag: '🇪🇸' },
  en: { label: 'English', flag: '🇬🇧' },
  fr: { label: 'Français', flag: '🇫🇷' },
};

export const NAMESPACES = [
  'common', 'nav', 'auth', 'dashboard',
  'students', 'teachers', 'courses', 'grades',
  'attendance', 'announcements', 'messages',
  'calendar', 'settings', 'materials',
] as const;

export type Namespace = (typeof NAMESPACES)[number];

i18n
  .use(LanguageDetector)
  .use(resourcesToBackend(
    (language: string, namespace: string) =>
      import(`../../public/locales/${language}/${namespace}.json`)
  ))
  .use(initReactI18next)
  .init({
    fallbackLng: 'es',
    defaultNS: 'common',
    ns: NAMESPACES,
    supportedLngs: SUPPORTED_LANGUAGES,

    detection: {
      // Check localStorage first (key set by our languageStore),
      // fall back to browser language, then default to 'es'.
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'i18n-language',
      caches: ['localStorage'],
    },

    interpolation: {
      escapeValue: false, // React already escapes
    },

    react: {
      useSuspense: false, // Prevents SSR suspense boundary issues
    },
  });

export default i18n;
```

**Key decisions.**
- `useSuspense: false` — required in Next.js App Router; suspense boundaries behave differently from CRA.
- Detection order `['localStorage', 'navigator']` — user choice wins over browser default; no URL-based detection.
- `lookupLocalStorage: 'i18n-language'` — matches the key used in `languageStore.ts` (Task 4).
- Lazy loading via `i18next-resources-to-backend` with a dynamic `import()` means only the active language's JSON files are fetched.

**Risks.**
- The dynamic `import()` path (`../../public/locales/...`) is resolved relative to the bundled output. In Next.js this path works because `public/` is served statically and the backend translates the import into a fetch at runtime. If the path resolves incorrectly during build, switch to `fetch('/locales/${language}/${namespace}.json')` as the backend function.

**Checkpoint.** `pnpm build` completes without errors. `i18n.t('common:save')` returns the Spanish string when called in a test component.

---

### Task 2 — Translation File Structure

**Goal.** Create all translation JSON files for `es`, `en`, and `fr` across all 14 namespaces.

**Directory structure.**

```
frontend/public/locales/
  es/
    common.json
    nav.json
    auth.json
    dashboard.json
    students.json
    teachers.json
    courses.json
    grades.json
    attendance.json
    announcements.json
    messages.json
    calendar.json
    settings.json
    materials.json
  en/
    (same 14 files)
  fr/
    (same 14 files)
```

**Namespace definitions and example keys.**

---

#### `common.json` — shared buttons, labels, status values, generic errors

```json
// es/common.json
{
  "save": "Guardar",
  "cancel": "Cancelar",
  "delete": "Eliminar",
  "edit": "Editar",
  "create": "Crear",
  "search": "Buscar",
  "filter": "Filtrar",
  "loading": "Cargando...",
  "error": "Error",
  "retry": "Reintentar",
  "close": "Cerrar",
  "confirm": "Confirmar",
  "back": "Volver",
  "next": "Siguiente",
  "previous": "Anterior",
  "noResults": "Sin resultados",
  "all": "Todos",
  "active": "Activo",
  "inactive": "Inactivo",
  "status": "Estado",
  "actions": "Acciones",
  "optional": "opcional",
  "required": "requerido",
  "allRights": "© {{year}} School Portal. Todos los derechos reservados.",
  "guest": "Invitado",
  "publish": "Publicar",
  "publishing": "Publicando...",
  "by": "Por"
}
```

```json
// en/common.json
{
  "save": "Save",
  "cancel": "Cancel",
  "delete": "Delete",
  "edit": "Edit",
  "create": "Create",
  "search": "Search",
  "filter": "Filter",
  "loading": "Loading...",
  "error": "Error",
  "retry": "Retry",
  "close": "Close",
  "confirm": "Confirm",
  "back": "Back",
  "next": "Next",
  "previous": "Previous",
  "noResults": "No results",
  "all": "All",
  "active": "Active",
  "inactive": "Inactive",
  "status": "Status",
  "actions": "Actions",
  "optional": "optional",
  "required": "required",
  "allRights": "© {{year}} School Portal. All rights reserved.",
  "guest": "Guest",
  "publish": "Publish",
  "publishing": "Publishing...",
  "by": "By"
}
```

```json
// fr/common.json
{
  "save": "Enregistrer",
  "cancel": "Annuler",
  "delete": "Supprimer",
  "edit": "Modifier",
  "create": "Créer",
  "search": "Rechercher",
  "filter": "Filtrer",
  "loading": "Chargement...",
  "error": "Erreur",
  "retry": "Réessayer",
  "close": "Fermer",
  "confirm": "Confirmer",
  "back": "Retour",
  "next": "Suivant",
  "previous": "Précédent",
  "noResults": "Aucun résultat",
  "all": "Tous",
  "active": "Actif",
  "inactive": "Inactif",
  "status": "Statut",
  "actions": "Actions",
  "optional": "optionnel",
  "required": "requis",
  "allRights": "© {{year}} School Portal. Tous droits réservés.",
  "guest": "Invité",
  "publish": "Publier",
  "publishing": "Publication...",
  "by": "Par"
}
```

---

#### `nav.json` — sidebar labels and header branding

```json
// es/nav.json
{
  "appName": "SchoolPortal",
  "dashboard": "Inicio",
  "students": "Estudiantes",
  "teachers": "Profesores",
  "courses": "Cursos",
  "attendance": "Asistencia",
  "grades": "Calificaciones",
  "announcements": "Anuncios",
  "calendar": "Calendario",
  "messages": "Mensajes",
  "settings": "Configuración",
  "logout": "Cerrar sesión",
  "notifications": "Notificaciones",
  "markAllRead": "Marcar todo como leído",
  "noNotifications": "No tienes notificaciones.",
  "notificationsError": "No se pudieron cargar las notificaciones.",
  "showingLatest": "Mostrando los últimos {{count}} notificación",
  "showingLatest_other": "Mostrando los últimos {{count}} notificaciones"
}
```

```json
// en/nav.json
{
  "appName": "SchoolPortal",
  "dashboard": "Dashboard",
  "students": "Students",
  "teachers": "Teachers",
  "courses": "Courses",
  "attendance": "Attendance",
  "grades": "Grades",
  "announcements": "Announcements",
  "calendar": "Calendar",
  "messages": "Messages",
  "settings": "Settings",
  "logout": "Logout",
  "notifications": "Notifications",
  "markAllRead": "Mark all read",
  "noNotifications": "You have no notifications.",
  "notificationsError": "Could not load notifications.",
  "showingLatest": "Showing latest {{count}} notification",
  "showingLatest_other": "Showing latest {{count}} notifications"
}
```

```json
// fr/nav.json
{
  "appName": "SchoolPortal",
  "dashboard": "Tableau de bord",
  "students": "Étudiants",
  "teachers": "Professeurs",
  "courses": "Cours",
  "attendance": "Présence",
  "grades": "Notes",
  "announcements": "Annonces",
  "calendar": "Calendrier",
  "messages": "Messages",
  "settings": "Paramètres",
  "logout": "Déconnexion",
  "notifications": "Notifications",
  "markAllRead": "Tout marquer comme lu",
  "noNotifications": "Vous n'avez aucune notification.",
  "notificationsError": "Impossible de charger les notifications.",
  "showingLatest": "Affichage des dernières {{count}} notification",
  "showingLatest_other": "Affichage des dernières {{count}} notifications"
}
```

---

#### `auth.json` — login and register pages

```json
// es/auth.json
{
  "appTitle": "School Portal",
  "login": {
    "subtitle": "Inicia sesión en tu cuenta",
    "usernameLabel": "Usuario",
    "passwordLabel": "Contraseña",
    "rememberMe": "Recordarme",
    "signIn": "Iniciar sesión",
    "signingIn": "Iniciando sesión...",
    "needAccount": "¿No tienes cuenta?",
    "register": "Regístrate",
    "errorFallback": "Error al iniciar sesión. Inténtalo de nuevo.",
    "validation": {
      "usernameRequired": "El usuario es obligatorio",
      "passwordRequired": "La contraseña es obligatoria"
    }
  },
  "register": {
    "subtitle": "Crea tu cuenta",
    "firstNameLabel": "Nombre",
    "lastNameLabel": "Apellido",
    "emailLabel": "Correo electrónico",
    "usernameLabel": "Usuario",
    "passwordLabel": "Contraseña",
    "confirmPasswordLabel": "Confirmar contraseña",
    "roleLabel": "Rol",
    "submit": "Crear cuenta",
    "submitting": "Creando cuenta...",
    "hasAccount": "¿Ya tienes cuenta?",
    "signIn": "Inicia sesión",
    "errorFallback": "Error al registrarse. Inténtalo de nuevo."
  }
}
```

```json
// en/auth.json
{
  "appTitle": "School Portal",
  "login": {
    "subtitle": "Sign in to your account",
    "usernameLabel": "Username",
    "passwordLabel": "Password",
    "rememberMe": "Remember me",
    "signIn": "Sign in",
    "signingIn": "Signing in...",
    "needAccount": "Need an account?",
    "register": "Register",
    "errorFallback": "Login failed. Please try again.",
    "validation": {
      "usernameRequired": "Username is required",
      "passwordRequired": "Password is required"
    }
  },
  "register": {
    "subtitle": "Create your account",
    "firstNameLabel": "First name",
    "lastNameLabel": "Last name",
    "emailLabel": "Email address",
    "usernameLabel": "Username",
    "passwordLabel": "Password",
    "confirmPasswordLabel": "Confirm password",
    "roleLabel": "Role",
    "submit": "Create account",
    "submitting": "Creating account...",
    "hasAccount": "Already have an account?",
    "signIn": "Sign in",
    "errorFallback": "Registration failed. Please try again."
  }
}
```

```json
// fr/auth.json
{
  "appTitle": "School Portal",
  "login": {
    "subtitle": "Connectez-vous à votre compte",
    "usernameLabel": "Nom d'utilisateur",
    "passwordLabel": "Mot de passe",
    "rememberMe": "Se souvenir de moi",
    "signIn": "Se connecter",
    "signingIn": "Connexion...",
    "needAccount": "Pas encore de compte ?",
    "register": "S'inscrire",
    "errorFallback": "Échec de la connexion. Veuillez réessayer.",
    "validation": {
      "usernameRequired": "Le nom d'utilisateur est obligatoire",
      "passwordRequired": "Le mot de passe est obligatoire"
    }
  },
  "register": {
    "subtitle": "Créez votre compte",
    "firstNameLabel": "Prénom",
    "lastNameLabel": "Nom de famille",
    "emailLabel": "Adresse e-mail",
    "usernameLabel": "Nom d'utilisateur",
    "passwordLabel": "Mot de passe",
    "confirmPasswordLabel": "Confirmer le mot de passe",
    "roleLabel": "Rôle",
    "submit": "Créer un compte",
    "submitting": "Création...",
    "hasAccount": "Vous avez déjà un compte ?",
    "signIn": "Se connecter",
    "errorFallback": "Échec de l'inscription. Veuillez réessayer."
  }
}
```

---

#### Remaining namespace key inventories (create in all 3 languages)

**`dashboard.json`**
```json
{
  "title": "Inicio",
  "welcome": "Bienvenido, {{name}}",
  "adminTitle": "Panel de Administración",
  "teacherTitle": "Panel del Profesor",
  "studentTitle": "Panel del Estudiante",
  "totalStudents": "Total de Estudiantes",
  "totalTeachers": "Total de Profesores",
  "totalCourses": "Total de Cursos",
  "activeEnrollments": "Inscripciones Activas",
  "recentActivity": "Actividad Reciente",
  "myCourses": "Mis Cursos",
  "myGrades": "Mis Calificaciones",
  "upcomingClasses": "Próximas Clases"
}
```

**`students.json`**
```json
{
  "title": "Estudiantes",
  "addStudent": "Agregar Estudiante",
  "searchPlaceholder": "Buscar por nombre, correo o número...",
  "allStatuses": "Todos los estados",
  "statusActive": "Activo",
  "statusGraduated": "Graduado",
  "statusTransferred": "Transferido",
  "statusDropped": "Dado de baja",
  "noStudentsTitle": "No se encontraron estudiantes",
  "noStudentsDescription": "Intenta ajustar tu búsqueda o filtros",
  "studentDetail": "Detalle del Estudiante",
  "reportCard": "Boleta de Calificaciones"
}
```

**`teachers.json`**
```json
{
  "title": "Profesores",
  "addTeacher": "Agregar Profesor",
  "searchPlaceholder": "Buscar por nombre o correo...",
  "noTeachersTitle": "No se encontraron profesores",
  "noTeachersDescription": "Intenta ajustar tu búsqueda",
  "teacherDetail": "Detalle del Profesor",
  "schedule": "Horario",
  "assignedCourses": "Cursos Asignados"
}
```

**`courses.json`**
```json
{
  "title": "Cursos",
  "addCourse": "Agregar Curso",
  "searchPlaceholder": "Buscar cursos...",
  "noCoursesTitle": "No se encontraron cursos",
  "noCoursesDescription": "Intenta ajustar tu búsqueda",
  "courseDetail": "Detalle del Curso",
  "enroll": "Inscribirse",
  "unenroll": "Darse de baja",
  "materials": "Materiales",
  "assignments": "Tareas",
  "roster": "Lista de Alumnos",
  "credits": "Créditos",
  "schedule": "Horario"
}
```

**`grades.json`**
```json
{
  "title": "Calificaciones",
  "addGrade": "Agregar Calificación",
  "noGradesTitle": "Sin calificaciones",
  "noGradesDescription": "No hay calificaciones registradas aún",
  "assignment": "Tarea",
  "exam": "Examen",
  "quiz": "Cuestionario",
  "project": "Proyecto",
  "score": "Puntaje",
  "maxScore": "Puntaje Máximo",
  "percentage": "Porcentaje",
  "date": "Fecha",
  "type": "Tipo"
}
```

**`attendance.json`**
```json
{
  "title": "Asistencia",
  "markAttendance": "Registrar Asistencia",
  "present": "Presente",
  "absent": "Ausente",
  "late": "Tarde",
  "excused": "Justificado",
  "noAttendanceTitle": "Sin registros de asistencia",
  "noAttendanceDescription": "No hay registros disponibles",
  "report": "Reporte de Asistencia",
  "rate": "Tasa de Asistencia",
  "date": "Fecha"
}
```

**`announcements.json`**
```json
{
  "title": "Anuncios",
  "newAnnouncement": "+ Nuevo Anuncio",
  "modalTitle": "Nuevo Anuncio",
  "titleLabel": "Título",
  "contentLabel": "Contenido",
  "targetAudience": "Audiencia Objetivo",
  "expiresAt": "Expira el",
  "titlePlaceholder": "Escribe el título del anuncio",
  "contentPlaceholder": "Escribe tu anuncio aquí…",
  "noAnnouncementsTitle": "Sin anuncios",
  "noAnnouncementsDescription": "No hay anuncios para ti ahora mismo. Vuelve más tarde.",
  "loadError": "Error al cargar los anuncios. Inténtalo de nuevo.",
  "createError": "Error al crear el anuncio. Inténtalo de nuevo.",
  "system": "Sistema",
  "validation": {
    "titleRequired": "El título es obligatorio",
    "titleMaxLength": "El título no puede superar 200 caracteres",
    "contentRequired": "El contenido es obligatorio"
  }
}
```

**`messages.json`**
```json
{
  "title": "Mensajes",
  "newMessage": "Nuevo Mensaje",
  "noMessagesTitle": "Sin mensajes",
  "noMessagesDescription": "No tienes mensajes aún",
  "send": "Enviar",
  "reply": "Responder",
  "to": "Para",
  "subject": "Asunto",
  "body": "Mensaje",
  "loadError": "Error al cargar los mensajes"
}
```

**`calendar.json`**
```json
{
  "title": "Calendario",
  "addEvent": "Agregar Evento",
  "noEventsTitle": "Sin eventos",
  "noEventsDescription": "No hay eventos programados",
  "eventTitle": "Título del Evento",
  "startDate": "Fecha de Inicio",
  "endDate": "Fecha de Fin",
  "description": "Descripción",
  "today": "Hoy",
  "month": "Mes",
  "week": "Semana",
  "day": "Día"
}
```

**`settings.json`**
```json
{
  "title": "Configuración",
  "profile": "Perfil",
  "security": "Seguridad",
  "saveProfile": "Guardar Perfil",
  "savingProfile": "Guardando...",
  "changePassword": "Cambiar Contraseña",
  "currentPassword": "Contraseña Actual",
  "newPassword": "Nueva Contraseña",
  "confirmPassword": "Confirmar Contraseña",
  "updatePassword": "Actualizar Contraseña",
  "profileUpdated": "Perfil actualizado correctamente",
  "passwordUpdated": "Contraseña actualizada correctamente",
  "firstName": "Nombre",
  "lastName": "Apellido",
  "email": "Correo electrónico",
  "phone": "Teléfono",
  "language": "Idioma",
  "theme": "Tema"
}
```

**`materials.json`**
```json
{
  "title": "Materiales",
  "addMaterial": "Agregar Material",
  "noMaterialsTitle": "Sin materiales",
  "noMaterialsDescription": "No hay materiales disponibles para este curso",
  "upload": "Subir Archivo",
  "download": "Descargar",
  "fileName": "Nombre del Archivo",
  "fileType": "Tipo",
  "uploadedBy": "Subido por",
  "uploadDate": "Fecha de Subida",
  "deleteConfirm": "¿Estás seguro de que deseas eliminar este material?"
}
```

**Risks.**
- Translation quality for French — if a native speaker is not available, machine-translated French should be flagged for review before production.
- Pluralization rules differ across languages. i18next uses `_zero`, `_one`, `_other` suffixes. Verify Spanish and French plural forms are correct (French treats 0 and 1 as singular).

**Checkpoint.** All 42 JSON files exist (`3 languages × 14 namespaces`). A JSON linter (`jq . file.json`) validates each file with no errors. All 3 language files for a given namespace contain the same top-level keys.

---

### Task 3 — i18n Provider Setup

**Goal.** Wrap the app in a client-side provider that initializes i18next before any component renders, and update the root layout's `<html lang>` attribute to be dynamic.

**Files.**
- `frontend/src/components/providers/I18nProvider.tsx` — new file
- `frontend/src/app/layout.tsx` — integrate provider, make `lang` dynamic

**Why a provider component is needed in Next.js App Router.**
`layout.tsx` is a Server Component. The `import '@/lib/i18n'` side effect and `I18nextProvider` from `react-i18next` are browser-only. The provider must be a `'use client'` component that is imported into the server layout, which causes Next.js to correctly split the client boundary.

**Implementation — `frontend/src/components/providers/I18nProvider.tsx`.**

```typescript
'use client';

import { useEffect, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/lib/i18n';

interface I18nProviderProps {
  children: React.ReactNode;
}

export function I18nProvider({ children }: I18nProviderProps) {
  // Track whether i18next has finished its async initialization
  // (loading the default language's JSON files from public/locales/).
  // Render nothing until ready to avoid a flash of untranslated content.
  const [ready, setReady] = useState(i18n.isInitialized);

  useEffect(() => {
    if (!i18n.isInitialized) {
      i18n.on('initialized', () => setReady(true));
    }
  }, []);

  if (!ready) {
    // Return null (or a minimal skeleton) during the brief init window.
    // AuthGuard's spinner covers this for authenticated routes.
    return null;
  }

  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}
```

**Implementation — `frontend/src/app/layout.tsx` (updated).**

```typescript
import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { I18nProvider } from '@/components/providers/I18nProvider';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'School Portal',
  description: 'School management portal',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // lang="es" is the static server-rendered default.
    // The LanguageSelector (Task 4) calls document.documentElement.lang = lang
    // on the client to keep it in sync after hydration.
    <html lang="es">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme-storage');var theme=t?JSON.parse(t)?.state?.theme:null;var prefersDark=window.matchMedia('(prefers-color-scheme: dark)').matches;if(theme==='dark'||(theme!=='light'&&prefersDark)){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
```

**Note on `<html lang>`.** Because `layout.tsx` is a Server Component it cannot read `localStorage`. The static `lang="es"` attribute is correct for the initial SSR pass. The `LanguageSelector` component (Task 4) must call `document.documentElement.setAttribute('lang', lang)` whenever the language changes, and the `I18nProvider` should apply the stored language on mount.

**Risks.**
- If i18next's async init is slower than expected (network latency on the first `public/locales/` fetch), users will see a blank screen briefly. Mitigation: inline the Spanish (`es`) strings directly in the i18n config as a `resources` fallback so there is always an immediate render path, and remote fetch updates them asynchronously.
- Next.js may emit a hydration mismatch warning if the server renders text in Spanish but the client hydrates in a different language. Since `useSuspense: false` and default is `es`, this should be minimal in practice.

**Checkpoint.** Running `pnpm dev` and opening the browser shows the app rendered in Spanish. The React DevTools component tree shows `I18nextProvider` wrapping the app.

---

### Task 4 — Language Store and Language Selector Component

**Goal.** Create a Zustand store that persists the user's language choice in `localStorage`, and a `LanguageSelector` dropdown component in the header.

**Files.**
- `frontend/src/store/languageStore.ts` — new file
- `frontend/src/components/layout/LanguageSelector.tsx` — new file
- `frontend/src/components/layout/Header.tsx` — add `LanguageSelector`

**Implementation — `frontend/src/store/languageStore.ts`.**

Mirrors the exact pattern from `themeStore.ts`.

```typescript
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SupportedLanguage } from '@/lib/i18n';

interface LanguageState {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: 'es',
      setLanguage: (language) => set({ language }),
    }),
    {
      name: 'i18n-language',
      // Store only the primitive string — not actions.
      // i18next-browser-languagedetector reads localStorage key 'i18n-language'
      // directly, so the persisted value must be the raw language code string,
      // not a JSON-wrapped object. Use a custom storage serializer:
      storage: {
        getItem: (key) => {
          const val = localStorage.getItem(key);
          // LanguageDetector reads the raw string; return it as a Zustand state object
          return val ? { state: { language: val as SupportedLanguage } } : null;
        },
        setItem: (key, value) => {
          // Write only the raw language code so LanguageDetector can read it
          localStorage.setItem(key, value.state.language);
        },
        removeItem: (key) => localStorage.removeItem(key),
      },
    }
  )
);
```

**Note on storage format.** `i18next-browser-languagedetector` with `lookupLocalStorage: 'i18n-language'` reads the raw string value at that key (e.g., `"es"`). Zustand's default `persist` would write a JSON object like `{"state":{"language":"es"},"version":0}`, which the detector cannot parse. The custom storage adapter above ensures the raw string is stored while still giving Zustand a proper state-shaped return value.

**Implementation — `frontend/src/components/layout/LanguageSelector.tsx`.**

```typescript
'use client';

import { useTranslation } from 'react-i18next';
import { useLanguageStore } from '@/store/languageStore';
import { SUPPORTED_LANGUAGES, LANGUAGE_LABELS, type SupportedLanguage } from '@/lib/i18n';

export function LanguageSelector() {
  const { i18n } = useTranslation();
  const { language, setLanguage } = useLanguageStore();

  const handleChange = (lang: SupportedLanguage) => {
    setLanguage(lang);
    i18n.changeLanguage(lang);
    // Keep the <html lang> attribute in sync (layout.tsx is static server-rendered)
    document.documentElement.setAttribute('lang', lang);
  };

  return (
    <div className="relative">
      <select
        value={language}
        onChange={(e) => handleChange(e.target.value as SupportedLanguage)}
        className="rounded-lg border border-border bg-bg-surface px-2 py-1 text-sm text-text-secondary focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
        aria-label="Select language"
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang} value={lang}>
            {LANGUAGE_LABELS[lang].flag} {LANGUAGE_LABELS[lang].label}
          </option>
        ))}
      </select>
    </div>
  );
}
```

**Integration into `Header.tsx`.**

Add `<LanguageSelector />` to the right-side actions row, between `ThemeToggle` and `NotificationBell`:

```typescript
// In the actions div of Header.tsx:
<ThemeToggle />
<LanguageSelector />
<NotificationBell />
```

**Risks.**
- The custom Zustand storage adapter requires careful testing — if the `getItem` return format doesn't match what Zustand expects on rehydration, the store will reset to `'es'` on every page load. Test by: set language to `'en'`, verify `localStorage.getItem('i18n-language') === 'en'`, refresh, confirm app renders in English.
- On mobile, a native `<select>` renders the OS picker which may not show flag emojis. If a custom dropdown is preferred later, this component can be upgraded to a Headless UI `Listbox`.

**Checkpoint.** Language selector renders in the header. Selecting English switches all translated strings instantly. Refreshing the page preserves the selected language. `localStorage.getItem('i18n-language')` returns the plain string `"en"` (not JSON).

---

### Task 5 — Translate Layout and Shared Components

**Goal.** Replace all hardcoded strings in the shell components that render on every page.

**Files.**
- `frontend/src/components/layout/Sidebar.tsx`
- `frontend/src/components/layout/Header.tsx`
- `frontend/src/components/layout/Footer.tsx`
- `frontend/src/components/notifications/NotificationBell.tsx`
- `frontend/src/components/common/EmptyState.tsx`
- `frontend/src/components/common/Badge.tsx`
- `frontend/src/components/ui/Alert.tsx`

**Key replacements.**

`Sidebar.tsx` — `navItems` array must be rebuilt inside the component using `useTranslation('nav')` since the labels are now dynamic. The `icon` and `href` values are static; only `label` is translated.

```typescript
// Before (static module-level array):
const navItems = [
  { href: '/', label: 'Dashboard', icon: '⊞' },
  ...
];

// After (inside component body):
export default function Sidebar() {
  const { t } = useTranslation('nav');
  const navItems = [
    { href: '/', label: t('dashboard'), icon: '⊞' },
    { href: '/students', label: t('students'), icon: '🎓' },
    { href: '/teachers', label: t('teachers'), icon: '👨‍🏫' },
    { href: '/courses', label: t('courses'), icon: '📚' },
    { href: '/attendance', label: t('attendance'), icon: '✅' },
    { href: '/grades', label: t('grades'), icon: '📊' },
    { href: '/announcements', label: t('announcements'), icon: '📢' },
    { href: '/calendar', label: t('calendar'), icon: '📅' },
    { href: '/messages', label: t('messages'), icon: '✉' },
    { href: '/settings', label: t('settings'), icon: '⚙️' },
  ];
  // ... rest unchanged
}
```

`Header.tsx` — replace `"Logout"` and `"Guest"` with `t('nav:logout')` and `t('common:guest')`.

`Footer.tsx` — replace the copyright string with `t('common:allRights', { year: new Date().getFullYear() })`. Note: `Footer.tsx` currently has no `'use client'` directive. Add it to enable `useTranslation`.

`NotificationBell.tsx` — replace:
- `"Notifications"` → `t('nav:notifications')`
- `"Mark all read"` → `t('nav:markAllRead')`
- `"You have no notifications."` → `t('nav:noNotifications')`
- `"Could not load notifications."` → `t('nav:notificationsError')`
- `"Showing latest {{count}} notification(s)"` → `t('nav:showingLatest', { count: notifications.length })`
- The `aria-label` on the bell button → `` `${t('nav:notifications')}${hasUnread ? ` (${unreadCount})` : ''}` ``

`EmptyState.tsx` — this component receives `title` and `description` as props from the calling page, so the component itself needs no change. The calling pages (Tasks 7–11) will pass translated strings.

**Risks.**
- `Footer.tsx` lacks `'use client'` — adding it makes it a Client Component, which is correct since `useTranslation` is client-only. There is no data-fetching or server-only import in Footer, so this is safe.
- `navItems` being moved inside the component body means it is recreated on every render. This is negligible for a 10-item array but can be memoized with `useMemo` if needed.

**Checkpoint.** Sidebar labels, header "Logout", footer copyright, and notification panel text all change when the language is toggled. No English text remains in these files.

---

### Task 6 — Translate Auth Pages

**Goal.** Translate all form labels, placeholders, button text, error messages, and validation messages in the auth flow.

**Files.**
- `frontend/src/app/(auth)/login/page.tsx`
- `frontend/src/app/(auth)/register/page.tsx`

**Key replacements for `login/page.tsx`.**

```typescript
const { t } = useTranslation('auth');

// Yup schema — validation messages become translated strings:
const schema = yup.object({
  username: yup.string().required(t('login.validation.usernameRequired')),
  password: yup.string().required(t('login.validation.passwordRequired')),
});
```

**Important:** Yup schemas are typically defined at module scope (outside the component), but `t()` must be called inside a React component or hook. The schema definition must be moved inside the component body, or wrapped in a `useMemo` that depends on `t`.

```typescript
export default function LoginPage() {
  const { t } = useTranslation('auth');

  const schema = useMemo(() =>
    yup.object({
      username: yup.string().required(t('login.validation.usernameRequired')),
      password: yup.string().required(t('login.validation.passwordRequired')),
    }),
    [t]
  );
  // ...
}
```

Replace:
- `"School Portal"` → `t('appTitle')`
- `"Sign in to your account"` → `t('login.subtitle')`
- `"Username"` label → `t('login.usernameLabel')`
- `"Password"` label → `t('login.passwordLabel')`
- `"Remember me"` → `t('login.rememberMe')`
- `"Sign in"` / `"Signing in..."` → `t('login.signIn')` / `t('login.signingIn')`
- `"Need an account?"` → `t('login.needAccount')`
- `"Register"` link → `t('login.register')`
- Fallback error → `t('login.errorFallback')`

**Risks.**
- Yup schema inside the component means the resolver reference changes on re-render if `schema` is not memoized. Always wrap with `useMemo` depending on `[t]`.
- The `i18n.language` can change while the form is open (e.g., user opens LanguageSelector in a different tab). This is an edge case that will resolve naturally on the next render cycle.

**Checkpoint.** Login page renders in Spanish by default. All labels, placeholders, and the submit button are in Spanish. Switching to English updates all strings. Submitting an empty form shows validation errors in the active language.

---

### Task 7 — Translate Dashboard and Analytics

**Goal.** Translate the main dashboard page and all three role-specific dashboard components.

**Files.**
- `frontend/src/app/(dashboard)/page.tsx`
- `frontend/src/components/dashboard/AdminDashboard.tsx`
- `frontend/src/components/dashboard/TeacherDashboard.tsx`
- `frontend/src/components/dashboard/StudentDashboard.tsx`
- `frontend/src/components/dashboard/StatCard.tsx`

**Namespace:** `dashboard`

**Key replacements.**

`page.tsx` — uses `useTranslation('dashboard')`, replaces any hardcoded role-based greeting or section header.

`AdminDashboard.tsx` — stat card labels (`"Total Students"`, `"Total Teachers"`, `"Total Courses"`, `"Active Enrollments"`) map to keys like `t('totalStudents')`, `t('totalTeachers')`, etc.

`StatCard.tsx` — this component likely only renders its `label` and `value` props, so it needs no direct translation. The caller passes a translated `label` string.

**Risks.**
- Role-based welcome messages (e.g., `"Welcome back, {{name}}"`) require interpolation: `t('welcome', { name: user.name })`. Verify that all 3 language files include the `{{name}}` placeholder.

**Checkpoint.** The dashboard renders in Spanish. All stat card labels are translated. Switching language updates the dashboard instantly.

---

### Task 8 — Translate Student and Teacher Pages

**Goal.** Translate all strings in the students and teachers feature.

**Files.**
- `frontend/src/app/(dashboard)/students/page.tsx`
- `frontend/src/app/(dashboard)/students/[id]/page.tsx`
- `frontend/src/app/(dashboard)/teachers/page.tsx`
- `frontend/src/app/(dashboard)/teachers/[id]/page.tsx`
- `frontend/src/components/students/StudentTable.tsx`
- `frontend/src/components/students/ReportCardTable.tsx`
- `frontend/src/components/teachers/TeacherCard.tsx`
- `frontend/src/components/teachers/TeacherSchedule.tsx`

**Namespaces:** `students`, `teachers`, `common`

**Key replacements in `students/page.tsx`.**

```typescript
const { t } = useTranslation(['students', 'common']);

// Page header
<h1>{t('students:title')}</h1>
<button>{t('students:addStudent')}</button>

// Search input
<input placeholder={t('students:searchPlaceholder')} />

// Status filter
<option value="">{t('students:allStatuses')}</option>
<option value="Active">{t('students:statusActive')}</option>
<option value="Graduated">{t('students:statusGraduated')}</option>
<option value="Transferred">{t('students:statusTransferred')}</option>
<option value="Dropped">{t('students:statusDropped')}</option>

// Empty state
<EmptyState
  title={t('students:noStudentsTitle')}
  description={t('students:noStudentsDescription')}
/>
```

**Key replacements in `StudentTable.tsx`.**

Table column headers map to `students` namespace keys: `name`, `email`, `studentNumber`, `status`, `grade`, and any action buttons.

**Risks.**
- Status filter values are sent to the API as English strings (`"Active"`, `"Graduated"`, etc.) — these are backend enum values and must NOT be translated. Only the display labels are translated. The `value` attribute on the `<option>` elements must remain in English.

**Checkpoint.** Students page renders in Spanish. All column headers and status labels are translated. The API call still sends `status=Active` (not the Spanish translation).

---

### Task 9 — Translate Courses, Grades, and Attendance

**Goal.** Translate the courses, grades, and attendance features.

**Files.**
- `frontend/src/app/(dashboard)/courses/page.tsx`
- `frontend/src/app/(dashboard)/courses/[id]/page.tsx`
- `frontend/src/app/(dashboard)/grades/page.tsx`
- `frontend/src/app/(dashboard)/attendance/page.tsx`
- `frontend/src/components/courses/CourseCard.tsx`
- `frontend/src/components/courses/CourseForm.tsx`
- `frontend/src/components/courses/CourseFilters.tsx`
- `frontend/src/components/grades/GradeTable.tsx`
- `frontend/src/components/grades/GradeForm.tsx`
- `frontend/src/components/attendance/AttendanceMarker.tsx`
- `frontend/src/components/attendance/AttendanceReport.tsx`
- `frontend/src/components/enrollment/EnrollmentForm.tsx`
- `frontend/src/components/enrollment/ClassRoster.tsx`
- `frontend/src/components/enrollment/TranscriptView.tsx`
- `frontend/src/components/assignments/AssignmentList.tsx`
- `frontend/src/components/assignments/AssignmentForm.tsx`

**Namespaces:** `courses`, `grades`, `attendance`, `common`

**Key concern for grade type labels.**

`GradeTable.tsx` has the comment `// purple not available; closest to gray` for the `Project` assignment type. The `type` values (`Assignment`, `Exam`, `Quiz`, `Project`) are displayed strings. Map them through the `grades` namespace:

```typescript
const GRADE_TYPE_LABELS: Record<string, string> = {
  Assignment: t('grades:assignment'),
  Exam: t('grades:exam'),
  Quiz: t('grades:quiz'),
  Project: t('grades:project'),
};
```

**Key concern for attendance status.**

The `present`, `absent`, `late`, `excused` values are displayed strings but the `value` sent to the API must remain as the English backend enum. Apply the same separation as in Task 8 (display label vs. API value).

**Risks.**
- `CourseForm.tsx` and `GradeForm.tsx` likely have Yup schemas at module scope. Move them inside the component with `useMemo` (same pattern as Task 6).
- `TranscriptView.tsx` may render data from the API that already contains English strings (e.g., course names, grade type labels). Only translate the UI chrome (column headers, section titles), not the data values.

**Checkpoint.** Courses page renders in Spanish. Grade type badges show translated labels. Attendance markers show translated status labels. API calls still use English enum values.

---

### Task 10 — Translate Communication and Calendar

**Goal.** Translate the announcements, messages, and calendar features.

**Files.**
- `frontend/src/app/(dashboard)/announcements/page.tsx`
- `frontend/src/app/(dashboard)/messages/page.tsx`
- `frontend/src/app/(dashboard)/calendar/page.tsx`
- `frontend/src/components/calendar/CalendarView.tsx`
- `frontend/src/components/calendar/EventCard.tsx`

**Namespaces:** `announcements`, `messages`, `calendar`, `common`

**Key replacements in `announcements/page.tsx` (large file — 428 lines).**

This file contains both the page and the `NewAnnouncementModal` component. It has the most hardcoded strings of any single file. All strings in the modal form must be translated, including:
- Modal title: `t('announcements:modalTitle')`
- Field labels: `t('announcements:titleLabel')`, `t('announcements:contentLabel')`, `t('announcements:targetAudience')`, `t('announcements:expiresAt')`
- Placeholders: `t('announcements:titlePlaceholder')`, `t('announcements:contentPlaceholder')`
- Target role options: `t('common:all')`, `"Administrators"`, `"Teachers"`, `"Students"`, `"Parents"` — add these to `common.json` as `administrator`, `teacher`, `student`, `parent` (plural: `administrators`, `teachers`, `students`, `parents`)
- Buttons: `t('common:cancel')`, `t('common:publish')` / `t('common:publishing')`
- Errors: `t('announcements:loadError')`, `t('announcements:createError')`
- Yup schema validation: move inside `NewAnnouncementModal` with `useMemo`

**Key concern for `AnnouncementCard`.**

The `"By {{name}}"` footer text → `t('common:by') + ' ' + authorName` or use the Trans component:
```typescript
<Trans i18nKey="common:by" values={{ name: authorName }}>
  By <span className="font-medium">{{authorName}}</span>
</Trans>
```
Add `"by": "Por {{name}}"` to `common.json` (with interpolation) for a cleaner solution.

**Risks.**
- The `"By System"` fallback when `announcement.author` is null → add `"system": "Sistema"` to `announcements.json` and reference it: `announcement.author ? fullName : t('announcements:system')`.

**Checkpoint.** Announcements page, modal, and cards all render in Spanish. Switching to English updates all strings. The announcement create modal opens with Spanish field labels.

---

### Task 11 — Translate Settings, Materials, and Notifications

**Goal.** Translate the settings page and profile forms, materials components, and any remaining UI strings.

**Files.**
- `frontend/src/app/(dashboard)/settings/page.tsx`
- `frontend/src/components/profile/ProfileForm.tsx`
- `frontend/src/components/profile/ChangePasswordForm.tsx`
- `frontend/src/components/materials/MaterialCard.tsx`
- `frontend/src/components/materials/MaterialForm.tsx`
- `frontend/src/components/materials/MaterialList.tsx`

**Namespaces:** `settings`, `materials`, `common`

**Key additions to `settings.json`.**

Consider adding a `"language"` entry to the settings page to display the language selector in a dedicated section (optional UX enhancement). The `LanguageSelector` component from Task 4 can be embedded in the settings page as well as the header.

**Risks.**
- `ChangePasswordForm.tsx` likely has a Yup schema — apply the `useMemo` pattern.
- Profile form success/error toasts or alerts must use translated strings.

**Checkpoint.** Settings page renders in Spanish. Profile and password forms have translated labels. Materials list shows translated UI chrome.

---

### Task 12 — TypeScript Type Safety for Translation Keys

**Goal.** Augment the i18next TypeScript module so that `t('key')` is type-checked — invalid keys produce a compile error.

**Files.**
- `frontend/src/types/i18next.d.ts` — new file
- `frontend/src/lib/i18n.ts` — add resource type export

**Pattern — i18next module augmentation.**

i18next supports TypeScript module augmentation via the `CustomTypeOptions` interface. The approach requires importing the default language's JSON files as TypeScript types.

**Implementation — `frontend/src/types/i18next.d.ts`.**

```typescript
import type commonEs from '../../public/locales/es/common.json';
import type navEs from '../../public/locales/es/nav.json';
import type authEs from '../../public/locales/es/auth.json';
import type dashboardEs from '../../public/locales/es/dashboard.json';
import type studentsEs from '../../public/locales/es/students.json';
import type teachersEs from '../../public/locales/es/teachers.json';
import type coursesEs from '../../public/locales/es/courses.json';
import type gradesEs from '../../public/locales/es/grades.json';
import type attendanceEs from '../../public/locales/es/attendance.json';
import type announcementsEs from '../../public/locales/es/announcements.json';
import type messagesEs from '../../public/locales/es/messages.json';
import type calendarEs from '../../public/locales/es/calendar.json';
import type settingsEs from '../../public/locales/es/settings.json';
import type materialsEs from '../../public/locales/es/materials.json';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: {
      common: typeof commonEs;
      nav: typeof navEs;
      auth: typeof authEs;
      dashboard: typeof dashboardEs;
      students: typeof studentsEs;
      teachers: typeof teachersEs;
      courses: typeof coursesEs;
      grades: typeof gradesEs;
      attendance: typeof attendanceEs;
      announcements: typeof announcementsEs;
      messages: typeof messagesEs;
      calendar: typeof calendarEs;
      settings: typeof settingsEs;
      materials: typeof materialsEs;
    };
  }
}
```

**How it works.**

Once this declaration file is in place:
- `t('save')` is valid (defaults to `common` namespace)
- `t('nav:dashboard')` is valid
- `t('nav:nonExistentKey')` is a TypeScript compile error
- `t('auth:login.signIn')` is valid (nested key using dot notation)

**`tsconfig.json` requirement.** The `types` path `frontend/src/types/` must be included in the TypeScript compilation. The default Next.js `tsconfig.json` includes `src/**/*`, so no change is needed unless the project has a custom `include` array.

**Risks.**
- Deeply nested JSON keys (e.g., `auth.login.validation.usernameRequired`) require dot-notation access: `t('auth:login.validation.usernameRequired')`. TypeScript will infer the type from the JSON structure automatically.
- If a JSON file is malformed (non-UTF-8, trailing comma), the TypeScript import will fail at build time. This is actually a feature — it catches JSON errors early.
- The augmentation references the Spanish (`es`) files as the type source of truth. If an `en` or `fr` file is missing a key, TypeScript won't catch it. A separate key parity check (see Task 13) handles this.

**Checkpoint.** `pnpm build` succeeds. In VS Code, hovering over `t('nav:dashboard')` shows the type `string`. Typing `t('nav:invalid')` shows a red underline.

---

### Task 13 — Verification and Testing

**Goal.** Confirm zero hardcoded UI strings remain, all three languages work end-to-end, and language persistence is correct.

**Files.**
- No code files created in this task — verification only.

---

#### Verification checklist

**Language switching**
- [ ] Selecting `Español` renders all translated strings in Spanish with no `[missing: ...]` keys
- [ ] Selecting `English` renders all translated strings in English with no `[missing: ...]` keys
- [ ] Selecting `Français` renders all translated strings in French with no `[missing: ...]` keys
- [ ] Language switch is instant — no page reload occurs
- [ ] The `<html lang="...">` attribute updates to match the active language

**Persistence**
- [ ] Set language to English, close the tab, reopen — the app loads in English
- [ ] `localStorage.getItem('i18n-language')` returns the raw string `"en"` (not JSON)
- [ ] Hard refresh (Cmd+Shift+R) preserves the selected language

**Auth flow**
- [ ] Login page renders in Spanish by default (no `localStorage` entry)
- [ ] Yup validation errors appear in the active language
- [ ] Login error from API appears in the active language (fallback message)

**No hardcoded strings**

Run the following grep from `frontend/src/` to find likely hardcoded strings (English words in JSX text nodes). Review each match — exclude attribute values and comments.

```bash
# Find JSX text content that looks like English prose (adjust pattern as needed)
grep -rn --include="*.tsx" \
  -E '>[A-Z][a-z]+ [A-Za-z]+<|>[A-Z][a-z]+\.\.\.<' \
  frontend/src/

# Find hardcoded English button labels
grep -rn --include="*.tsx" \
  -E '"(Save|Cancel|Delete|Edit|Create|Search|Loading|Submit|Logout|Sign in|Register|Students|Teachers|Courses|Attendance|Grades|Announcements|Settings|Dashboard|Messages|Calendar)"' \
  frontend/src/
```

Expected output: zero matches (excluding `aria-label` attributes that correctly use `t()`, and any intentional non-translated content such as `"SP"` logo initials or app name in metadata).

**Translation key parity check**

Ensure all 3 language files have identical keys for each namespace:

```bash
# Example: compare top-level keys between es and en for nav.json
node -e "
  const es = require('./frontend/public/locales/es/nav.json');
  const en = require('./frontend/public/locales/en/nav.json');
  const fr = require('./frontend/public/locales/fr/nav.json');
  const esKeys = Object.keys(es).sort().join(',');
  const enKeys = Object.keys(en).sort().join(',');
  const frKeys = Object.keys(fr).sort().join(',');
  console.log('es === en:', esKeys === enKeys);
  console.log('es === fr:', esKeys === frKeys);
"
```

Run this for all 14 namespaces. All comparisons should log `true`.

**Build verification**

```bash
pnpm --filter frontend build
```

Expected: zero TypeScript errors, zero missing translation key warnings.

**Risks.**
- French translations may contain characters that break JSON if not UTF-8 encoded. Validate all FR files with a JSON linter.
- `[missing: es>nav>someKey]` appearing in the browser indicates a key was used in code but not defined in the JSON. Check the browser console for i18next warnings in development mode — i18next logs missing keys by default.

**Checkpoint.** All checklist items are checked. `pnpm build` produces no errors. The grep commands return zero unintended hardcoded strings.

---

## Critical Path and Parallelization

```
Task 1 (packages + i18n config)
  └─> Task 2 (translation files)          [must follow Task 1 — files depend on namespace list]
       └─> Task 3 (I18n Provider)         [must follow Task 2 — provider needs files to exist]
            └─> Task 4 (store + selector) [must follow Task 3 — needs initialized i18next]
                 └─> Task 5 (layout)      [can start once Task 4 is done]
                      ├─> Task 6 (auth)           [parallel after Task 5]
                      ├─> Task 7 (dashboard)      [parallel after Task 5]
                      ├─> Task 8 (students/teachers)  [parallel after Task 5]
                      ├─> Task 9 (courses/grades/attendance)  [parallel after Task 5]
                      ├─> Task 10 (announcements/messages/calendar)  [parallel after Task 5]
                      └─> Task 11 (settings/materials)  [parallel after Task 5]
                           └─> Task 12 (TypeScript types)  [must follow Tasks 2, 6–11 — needs all JSON]
                                └─> Task 13 (verification)  [must be last]
```

**Minimum sequential chain (critical path):**
Task 1 → Task 2 → Task 3 → Task 4 → Task 5 → (any one of Tasks 6–11) → Task 12 → Task 13

**Tasks that can run in parallel after Task 5:**
Tasks 6, 7, 8, 9, 10, and 11 are fully independent of each other. A developer can work on auth pages while another works on dashboard components.

**Time estimate (single developer):**

| Task | Estimated effort |
|---|---|
| Task 1 — packages + config | 30 min |
| Task 2 — 42 JSON files | 3–4 hours |
| Task 3 — provider | 30 min |
| Task 4 — store + selector | 45 min |
| Task 5 — layout components | 1 hour |
| Task 6 — auth pages | 1 hour |
| Task 7 — dashboard | 1 hour |
| Task 8 — students/teachers | 2 hours |
| Task 9 — courses/grades/attendance | 3 hours |
| Task 10 — announcements/messages/calendar | 2 hours |
| Task 11 — settings/materials | 1.5 hours |
| Task 12 — TypeScript types | 30 min |
| Task 13 — verification | 1 hour |
| **Total (sequential)** | **~18 hours** |
| **Total (parallelized Tasks 6–11)** | **~11 hours** |

---

## Key Files Reference

| File | Task | Status |
|---|---|---|
| `frontend/src/lib/i18n.ts` | 1 | New |
| `frontend/public/locales/es/*.json` (14 files) | 2 | New |
| `frontend/public/locales/en/*.json` (14 files) | 2 | New |
| `frontend/public/locales/fr/*.json` (14 files) | 2 | New |
| `frontend/src/components/providers/I18nProvider.tsx` | 3 | New |
| `frontend/src/app/layout.tsx` | 3 | Modify |
| `frontend/src/store/languageStore.ts` | 4 | New |
| `frontend/src/components/layout/LanguageSelector.tsx` | 4 | New |
| `frontend/src/components/layout/Header.tsx` | 4, 5 | Modify |
| `frontend/src/components/layout/Sidebar.tsx` | 5 | Modify |
| `frontend/src/components/layout/Footer.tsx` | 5 | Modify |
| `frontend/src/components/notifications/NotificationBell.tsx` | 5 | Modify |
| `frontend/src/app/(auth)/login/page.tsx` | 6 | Modify |
| `frontend/src/app/(auth)/register/page.tsx` | 6 | Modify |
| `frontend/src/app/(dashboard)/page.tsx` | 7 | Modify |
| `frontend/src/components/dashboard/AdminDashboard.tsx` | 7 | Modify |
| `frontend/src/components/dashboard/TeacherDashboard.tsx` | 7 | Modify |
| `frontend/src/components/dashboard/StudentDashboard.tsx` | 7 | Modify |
| `frontend/src/app/(dashboard)/students/page.tsx` | 8 | Modify |
| `frontend/src/app/(dashboard)/students/[id]/page.tsx` | 8 | Modify |
| `frontend/src/components/students/StudentTable.tsx` | 8 | Modify |
| `frontend/src/components/students/ReportCardTable.tsx` | 8 | Modify |
| `frontend/src/app/(dashboard)/teachers/page.tsx` | 8 | Modify |
| `frontend/src/app/(dashboard)/teachers/[id]/page.tsx` | 8 | Modify |
| `frontend/src/components/teachers/TeacherCard.tsx` | 8 | Modify |
| `frontend/src/components/teachers/TeacherSchedule.tsx` | 8 | Modify |
| `frontend/src/app/(dashboard)/courses/page.tsx` | 9 | Modify |
| `frontend/src/app/(dashboard)/courses/[id]/page.tsx` | 9 | Modify |
| `frontend/src/components/courses/CourseCard.tsx` | 9 | Modify |
| `frontend/src/components/courses/CourseForm.tsx` | 9 | Modify |
| `frontend/src/components/courses/CourseFilters.tsx` | 9 | Modify |
| `frontend/src/app/(dashboard)/grades/page.tsx` | 9 | Modify |
| `frontend/src/components/grades/GradeTable.tsx` | 9 | Modify |
| `frontend/src/components/grades/GradeForm.tsx` | 9 | Modify |
| `frontend/src/app/(dashboard)/attendance/page.tsx` | 9 | Modify |
| `frontend/src/components/attendance/AttendanceMarker.tsx` | 9 | Modify |
| `frontend/src/components/attendance/AttendanceReport.tsx` | 9 | Modify |
| `frontend/src/components/enrollment/EnrollmentForm.tsx` | 9 | Modify |
| `frontend/src/components/enrollment/ClassRoster.tsx` | 9 | Modify |
| `frontend/src/components/enrollment/TranscriptView.tsx` | 9 | Modify |
| `frontend/src/components/assignments/AssignmentList.tsx` | 9 | Modify |
| `frontend/src/components/assignments/AssignmentForm.tsx` | 9 | Modify |
| `frontend/src/app/(dashboard)/announcements/page.tsx` | 10 | Modify |
| `frontend/src/app/(dashboard)/messages/page.tsx` | 10 | Modify |
| `frontend/src/app/(dashboard)/calendar/page.tsx` | 10 | Modify |
| `frontend/src/components/calendar/CalendarView.tsx` | 10 | Modify |
| `frontend/src/components/calendar/EventCard.tsx` | 10 | Modify |
| `frontend/src/app/(dashboard)/settings/page.tsx` | 11 | Modify |
| `frontend/src/components/profile/ProfileForm.tsx` | 11 | Modify |
| `frontend/src/components/profile/ChangePasswordForm.tsx` | 11 | Modify |
| `frontend/src/components/materials/MaterialCard.tsx` | 11 | Modify |
| `frontend/src/components/materials/MaterialForm.tsx` | 11 | Modify |
| `frontend/src/components/materials/MaterialList.tsx` | 11 | Modify |
| `frontend/src/types/i18next.d.ts` | 12 | New |

---

## Next Immediate Action

Run Task 1: install the four packages from the `frontend/` workspace:

```bash
cd frontend && pnpm add i18next react-i18next i18next-browser-languagedetector i18next-resources-to-backend
```

Then create `frontend/src/lib/i18n.ts` with the configuration shown in Task 1.
