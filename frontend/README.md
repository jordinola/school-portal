# Frontend — School Portal Web App

Server-side rendered web application for the School Portal platform, built with Next.js 16 (App Router) and TypeScript. Serves role-specific dashboards for Admins, Teachers, Students, and Parents, with full internationalization support in Spanish, English, and French.

---

## Table of Contents

- [Technologies & Versions](#technologies--versions)
- [Architecture](#architecture)
  - [Component Architecture Diagram](#component-architecture-diagram)
  - [Data Flow Diagram](#data-flow-diagram)
  - [Directory Structure](#directory-structure)
- [Key Modules](#key-modules)
- [Internationalization](#internationalization)
- [Real-time Integration](#real-time-integration)
- [Running Locally](#running-locally)

---

## Technologies & Versions

### Core Framework

| Technology | Version | Role |
|---|---|---|
| **Next.js** | 16.1.6 | React meta-framework (App Router, SSR, SSG, standalone Docker output) |
| **React** | 19.2.3 | UI component library |
| **TypeScript** | 5.x | Type safety across the entire frontend |

### Styling

| Technology | Version | Role |
|---|---|---|
| **Tailwind CSS** | 4.x | Utility-first CSS framework |
| **PostCSS** | latest | CSS processing pipeline |

### State Management & Data Fetching

| Technology | Version | Role |
|---|---|---|
| **Zustand** | 5.0.11 | Lightweight global state (auth, language) |
| **Axios** | 1.13.6 | HTTP client with JWT interceptors and 401 handling |
| **React Hook Form** | 7.71.2 | Performant form state management with minimal re-renders |
| **Yup** | 1.7.1 | Form schema validation (paired with React Hook Form) |

### Real-time & Communication

| Technology | Version | Role |
|---|---|---|
| **Socket.io-client** | 4.8.3 | WebSocket real-time updates (attendance, notifications) |

### Internationalization

| Technology | Version | Role |
|---|---|---|
| **i18next** | 25.8.15 | i18n core engine |
| **react-i18next** | 16.5.6 | React bindings (`useTranslation`, `Trans`) |
| **i18next-browser-languagedetector** | latest | Detect language from localStorage / browser |
| **i18next-http-backend** | latest | Load translation JSON files on demand |

### Data Visualization

| Technology | Version | Role |
|---|---|---|
| **Recharts** | 3.8.0 | Chart library (attendance graphs, grade overviews) |
| **date-fns** | 4.1.0 | Date formatting and manipulation |

---

## Architecture

### Component Architecture Diagram

```mermaid
graph TB
    subgraph Browser
        direction TB

        subgraph APP["Next.js App Router"]
            LAY["Root Layout\nProviders · i18n init · Auth hydration"]

            subgraph AUTH_ROUTES["(auth) group"]
                LG["Login"]
                RG["Register"]
                RP["Reset Password"]
            end

            subgraph DASH_ROUTES["(dashboard) group\n— protected by middleware —"]
                DL["Dashboard Layout\nSidebar · Header · Nav"]
                PG["Role-specific Pages\nStudents · Teachers · Classes\nGrades · Attendance · Materials\nAnnouncements · Messages · Calendar"]
            end
        end

        subgraph STORES["Zustand Stores"]
            AS["authStore\ntoken · user · login · logout"]
            LS["languageStore\ncurrent language"]
        end

        subgraph LIBS["Client Libraries"]
            AX["axios.ts\nHTTP client + JWT interceptors"]
            SK["socket.ts\nSocket.io singleton client"]
            I18["i18n.ts\ni18next configuration"]
        end

        subgraph COMPONENTS["Shared Components"]
            UI["ui/\nButtons · Modals · Inputs · Tables"]
            CMN["common/\nLoaders · Alerts · Pagination"]
            FEAT["Feature components\nper domain (students, classes, ...)"]
        end
    end

    LAY --> AUTH_ROUTES
    LAY --> DASH_ROUTES
    DASH_ROUTES --> COMPONENTS
    COMPONENTS --> AX
    COMPONENTS --> SK
    STORES --> COMPONENTS
    I18 --> LAY
```

### Data Flow Diagram

```mermaid
sequenceDiagram
    participant U as User Action
    participant C as Component
    participant HK as Custom Hook
    participant AX as Axios Client
    participant ZU as Zustand Store
    participant SK as Socket.io Client
    participant API as Backend API

    U->>C: Interact (click, submit)
    C->>HK: Call hook (e.g. useStudents)
    HK->>AX: axios.get/post/put/delete
    AX->>AX: Attach JWT from authStore
    AX->>API: HTTP Request
    API-->>AX: JSON Response
    AX-->>HK: Typed data
    HK-->>C: Re-render with data

    Note over SK,API: Real-time path (attendance, notifications)
    API->>SK: Socket.io event (e.g. attendance:updated)
    SK-->>C: Event callback triggers state update
    C-->>ZU: Update store if global state affected
```

### Directory Structure

```
frontend/
├── src/
│   ├── app/
│   │   ├── layout.tsx                  # Root layout — providers, i18n init, font loading
│   │   ├── globals.css                 # Tailwind base + global CSS variables
│   │   ├── (auth)/                     # Public auth pages (no sidebar)
│   │   │   ├── login/
│   │   │   ├── register/
│   │   │   └── reset-password/
│   │   └── (dashboard)/               # Protected pages (require auth)
│   │       ├── layout.tsx             # Dashboard shell: sidebar + header
│   │       ├── page.tsx               # Home / overview dashboard
│   │       ├── students/
│   │       ├── teachers/
│   │       ├── classes/
│   │       ├── courses/
│   │       ├── departments/
│   │       ├── academic-years/
│   │       ├── grade-levels/
│   │       ├── attendance/
│   │       ├── grades/
│   │       ├── assignments/
│   │       ├── announcements/
│   │       ├── messages/
│   │       ├── calendar/
│   │       ├── schedule/
│   │       └── settings/
│   ├── components/
│   │   ├── ui/                         # Base design system (Button, Modal, Input, Table…)
│   │   ├── common/                     # Cross-cutting (Loader, Alert, Pagination…)
│   │   ├── layout/                     # Sidebar, Header, Navigation
│   │   ├── auth/                       # Auth form components
│   │   ├── dashboard/                  # Role-specific dashboard widgets
│   │   ├── students/                   # Student module components
│   │   ├── teachers/                   # Teacher module components
│   │   ├── classes/                    # Class management components
│   │   ├── courses/                    # Course components
│   │   ├── grades/                     # Grade / assignment components
│   │   ├── attendance/                 # Attendance tracking components
│   │   ├── materials/                  # Course material components
│   │   ├── assignments/                # Assignment components
│   │   ├── enrollment/                 # Enrollment components
│   │   ├── calendar/                   # Calendar components
│   │   ├── notifications/              # Notification center
│   │   ├── profile/                    # User profile
│   │   └── providers/                  # React context providers
│   ├── hooks/                          # Custom React hooks (per domain)
│   ├── store/
│   │   ├── authStore.ts                # Authentication state + persistence
│   │   └── languageStore.ts            # i18n language selection
│   ├── lib/
│   │   ├── axios.ts                    # Axios instance with interceptors
│   │   ├── socket.ts                   # Socket.io singleton
│   │   └── i18n.ts                     # i18next configuration
│   └── types/                          # TypeScript type definitions
├── public/
│   └── locales/
│       ├── en/                         # English translation JSONs
│       ├── es/                         # Spanish translation JSONs
│       └── fr/                         # French translation JSONs
├── Dockerfile                          # Multi-stage production image (Node 20 Alpine)
├── next.config.ts                      # Next.js configuration (standalone output, path aliases)
├── tailwind.config.ts                  # Tailwind configuration
├── tsconfig.json                       # TypeScript configuration (@/* path alias)
└── package.json
```

---

## Key Modules

### Authentication (`src/lib/axios.ts` + `src/store/authStore.ts`)

- Axios instance with a **request interceptor** that attaches the JWT `Authorization: Bearer <token>` header on every outgoing request.
- **Response interceptor** catches `401 Unauthorized` responses, clears the auth store, and redirects to `/login`.
- The auth store uses **Zustand persist** middleware (localStorage) with an SSR-safe hydration guard to prevent race conditions during Next.js server-side rendering.

### Route Protection (Next.js Middleware)

The App Router middleware checks for a valid session before rendering any `/dashboard/**` route. Unauthenticated requests are redirected to `/login`.

### HTTP Client (`src/lib/axios.ts`)

```
Base URL  →  NEXT_PUBLIC_API_URL (e.g. http://localhost:4000)
Headers   →  Authorization: Bearer <token>  (injected by interceptor)
401 flow  →  clear auth → redirect to /login
```

### State Management

| Store | State | Persistence |
|---|---|---|
| `authStore` | `token`, `user`, `isAuthenticated` | localStorage via Zustand persist |
| `languageStore` | `currentLanguage` | localStorage |

---

## Internationalization

Translations live in `public/locales/{lang}/{namespace}.json` and are loaded on demand by `i18next-http-backend`.

**Supported languages**

| Code | Language | Default |
|---|---|---|
| `es` | Spanish | Yes (fallback) |
| `en` | English | |
| `fr` | French | |

**Translation namespaces**

`common` · `nav` · `auth` · `dashboard` · `students` · `teachers` · `courses` · `grades` · `attendance` · `announcements` · `messages` · `calendar` · `settings` · `materials` · `gradeLevels` · `classes`

**Usage in components**

```tsx
import { useTranslation } from 'react-i18next'

function MyComponent() {
  const { t } = useTranslation('students')
  return <h1>{t('title')}</h1>
}
```

**Switching language at runtime**

```tsx
import { useLanguageStore } from '@/store/languageStore'
import { useTranslation } from 'react-i18next'

const { setLanguage } = useLanguageStore()
const { i18n } = useTranslation()

i18n.changeLanguage('en')
setLanguage('en')
```

---

## Real-time Integration

The Socket.io client (`src/lib/socket.ts`) is a **singleton** — calling `getSocket()` always returns the same connected instance, preventing duplicate WebSocket connections across React re-renders and hot module replacement.

```ts
// Connect (called once after login)
const socket = getSocket(token)

// Listen to class attendance updates
socket.emit('join:class', classId)
socket.on('attendance:updated', (data) => { /* update UI */ })

// Clean up on logout
socket.disconnect()
```

The socket authenticates using the JWT token in the Socket.io handshake `auth.token` field, mirroring the REST API authentication.

---

## Running Locally

**Prerequisites:** Node.js 20, pnpm 9, backend API running at `http://localhost:4000`.

```bash
# 1. Install dependencies (from repo root)
pnpm install

# 2. Configure environment
cp ../.env.example ../.env
# Ensure NEXT_PUBLIC_API_URL=http://localhost:4000

# 3. Start development server
pnpm dev
# App available at http://localhost:3000
```

**Available scripts**

```bash
pnpm dev      # Start Next.js dev server with hot-reload (port 3000)
pnpm build    # Production build (outputs standalone bundle)
pnpm start    # Serve the standalone production build
```

**Production build (standalone)**

The Next.js config uses `output: 'standalone'`, which bundles everything needed to run the app into a self-contained `/.next/standalone` directory — ideal for Docker deployment.

```bash
pnpm build
node .next/standalone/server.js
```
