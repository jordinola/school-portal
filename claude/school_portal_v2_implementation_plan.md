# School Portal - Implementation Plan v2
## Stack: PostgreSQL + Prisma + TailwindCSS (No Bootstrap)

---

## Current State (as of plan creation)

| Layer | Status | Notes |
|-------|--------|-------|
| Backend | Scaffolded | Express + TypeScript + Prisma packages installed; only `/health` route exists |
| Frontend | Scaffolded | Next.js 16 App Router + TailwindCSS v4; all page routes exist but are empty shells |
| Database | Schema defined | `database/init/01_schema.sql` has full PostgreSQL schema (raw SQL, not yet in Prisma) |
| Auth | Not started | JWT + bcrypt packages installed |
| Prisma schema | Not created | `prisma/schema.prisma` does not exist yet |

---

## Tech Stack (Locked)

- **Backend**: Node.js + Express 5 + TypeScript
- **ORM**: Prisma 7 (`@prisma/client`)
- **Database**: PostgreSQL 16+
- **Authentication**: JWT + bcrypt
- **Real-time**: Socket.io
- **Frontend**: Next.js 16 + TypeScript + TailwindCSS v4
- **State**: Zustand
- **Forms**: React Hook Form + Yup
- **HTTP client**: Axios
- **Charts**: Recharts
- **Package manager**: pnpm (monorepo)

---

## Task 1: Prisma Schema & Database Setup

**Goal**: Translate the existing PostgreSQL SQL schema into a Prisma schema and run initial migrations.

### Scope
- Create `backend/prisma/schema.prisma` with all models reflecting `database/init/01_schema.sql`
- Configure the Prisma PostgreSQL datasource using `DATABASE_URL` from `.env`
- Run `prisma migrate dev` to create the initial migration
- Run `prisma generate` to produce the Prisma client
- Create `backend/src/lib/prisma.ts` — singleton Prisma client instance
- Create seed script `backend/prisma/seed.ts` with: default roles, a sample academic year, sample terms, sample department, sample course

### Models to Define in schema.prisma
`User`, `Role`, `UserRole`, `Student`, `Teacher`, `Parent`, `StudentParent`,
`Department`, `Course`, `AcademicYear`, `Term`, `Class`, `Enrollment`,
`Assignment`, `Grade`, `Attendance`, `Announcement`, `Message`, `Notification`,
`Event`, `CourseMaterial`, `AssignmentMaterial`, `StudentSubmission`,
`ResourceCategory`, `MaterialCategory`, `MaterialPermission`, `MaterialAccessLog`

### Key Files
```
backend/prisma/schema.prisma
backend/prisma/seed.ts
backend/src/lib/prisma.ts
```

### Enums to Define
`UserStatus`, `GenderType`, `StudentStatus`, `TeacherStatus`, `EmploymentType`,
`EnrollmentStatus`, `AssignmentType`, `AttendanceStatus`, `AcademicYearStatus`,
`CourseStatus`, `AnnouncementTarget`, `AnnouncementPriority`, `NotificationType`,
`MaterialType`, `MaterialStatus`, `StorageProvider`, `RelationshipType`, `SubmissionStatus`

### Verification
- `pnpm prisma migrate dev` runs without errors
- `pnpm prisma studio` shows all tables populated from seed
- `pnpm prisma generate` completes and Prisma client types are available

---

## Task 2: Authentication System

**Goal**: Implement registration, login, logout, and JWT middleware. Role-based access control (RBAC).

### Backend

**Files to create:**
```
backend/src/controllers/auth.controller.ts
backend/src/services/auth.service.ts
backend/src/middleware/authenticate.ts       -- JWT verification
backend/src/middleware/authorize.ts          -- Role-based guard
backend/src/routes/auth.routes.ts
backend/src/utils/jwt.ts
backend/src/utils/hash.ts
```

**API Endpoints:**
```
POST   /api/auth/register          -- Admin-only: creates user + assigns role
POST   /api/auth/login             -- Returns JWT access token
POST   /api/auth/logout            -- Clears token (client-side)
POST   /api/auth/forgot-password   -- Sends reset email via nodemailer
POST   /api/auth/reset-password    -- Validates token + updates password_hash
GET    /api/auth/me                -- Returns current user from token
POST   /api/auth/refresh-token     -- Issues new access token
```

**Auth logic:**
- `auth.service.ts` uses Prisma to find users: `prisma.user.findUnique({ where: { username }, include: { roles: { include: { role: true } } } })`
- Passwords hashed with `bcrypt` (salt rounds: 12)
- JWT payload: `{ userId, roles: string[] }`, signed with `JWT_SECRET`, expires in `24h`
- `authenticate.ts` middleware extracts Bearer token, verifies, attaches `req.user`
- `authorize(...roles)` middleware checks `req.user.roles` intersection

### Frontend

**Files to modify:**
```
frontend/src/app/(auth)/login/page.tsx      -- Login form
frontend/src/app/(auth)/register/page.tsx   -- Registration form (admin only)
frontend/src/store/authStore.ts             -- Already exists; ensure login/logout actions
frontend/src/lib/axios.ts                   -- Already exists; ensure interceptor
```

**UI requirements (TailwindCSS only):**
- Centered card layout (already set up in `(auth)/layout.tsx`)
- Form validation via React Hook Form + Yup
- Error messages displayed inline
- Loading spinner on submit
- Redirect to `/` on success

### Verification
- `POST /api/auth/login` with valid credentials returns `{ token, user }`
- Invalid credentials return `401`
- Protected route with no token returns `401`
- Protected route with wrong role returns `403`
- Frontend login redirects to dashboard; logout clears state and redirects to `/login`

---

## Task 3: User Profile Management

**Goal**: Allow users to view and edit their own profile, change password, upload profile picture.

### Backend

**Files to create:**
```
backend/src/controllers/user.controller.ts
backend/src/services/user.service.ts
backend/src/routes/user.routes.ts
```

**API Endpoints:**
```
GET    /api/users/profile           -- Current user's profile
PUT    /api/users/profile           -- Update name, phone, address, etc.
POST   /api/users/profile/picture   -- Upload avatar (multer → local or S3)
PUT    /api/users/change-password   -- Validates old password, sets new hash
```

### Frontend

**Files to modify:**
```
frontend/src/app/(dashboard)/settings/page.tsx   -- Profile edit + password change
```

**UI components to create:**
```
frontend/src/components/profile/ProfileForm.tsx
frontend/src/components/profile/ChangePasswordForm.tsx
frontend/src/components/profile/AvatarUpload.tsx
```

### Verification
- User can update their name and see changes reflected in the header
- Password change rejects wrong current password
- Avatar upload stores URL and displays in header

---

## Task 4: Academic Structure

**Goal**: Implement departments, courses, academic years, terms, and class sections — the structural backbone all other features depend on.

### Backend

**Files to create:**
```
backend/src/controllers/department.controller.ts
backend/src/controllers/course.controller.ts
backend/src/controllers/academicYear.controller.ts
backend/src/controllers/term.controller.ts
backend/src/controllers/class.controller.ts
backend/src/services/department.service.ts
backend/src/services/course.service.ts
backend/src/services/academicYear.service.ts
backend/src/services/class.service.ts
backend/src/routes/department.routes.ts
backend/src/routes/course.routes.ts
backend/src/routes/academicYear.routes.ts
backend/src/routes/class.routes.ts
```

**API Endpoints:**
```
-- Departments
GET    /api/departments
POST   /api/departments
GET    /api/departments/:id
PUT    /api/departments/:id
DELETE /api/departments/:id

-- Courses
GET    /api/courses
POST   /api/courses
GET    /api/courses/:id
PUT    /api/courses/:id
DELETE /api/courses/:id
GET    /api/courses/department/:dept

-- Academic Years
GET    /api/academic-years
POST   /api/academic-years
GET    /api/academic-years/current
PUT    /api/academic-years/:id

-- Terms
GET    /api/terms
POST   /api/terms
PUT    /api/terms/:id/set-current

-- Classes
GET    /api/classes
POST   /api/classes
GET    /api/classes/:id
PUT    /api/classes/:id
DELETE /api/classes/:id
GET    /api/classes/:id/students
GET    /api/classes/teacher/:teacherId
```

**Prisma patterns:**
- `prisma.course.findMany({ where: { status: 'Active' }, include: { department: true } })`
- `prisma.class.create({ data: { ...body, currentEnrollment: 0 } })`

### Frontend

**Files to modify:**
```
frontend/src/app/(dashboard)/courses/page.tsx          -- List + filters
frontend/src/app/(dashboard)/courses/[id]/page.tsx     -- Detail + class sections
```

**UI components to create:**
```
frontend/src/components/courses/CourseCard.tsx
frontend/src/components/courses/CourseForm.tsx
frontend/src/components/courses/CourseFilters.tsx
frontend/src/components/classes/ClassCard.tsx
frontend/src/components/classes/ClassForm.tsx
```

### Verification
- Admin can create a department, a course linked to it, an academic year, terms, and class sections
- Courses list filters by department and status
- Class detail shows teacher name, capacity, schedule

---

## Task 5: Student Management

**Goal**: Student directory, student profiles (with medical/emergency info), bulk CSV import, search.

### Backend

**Files to create:**
```
backend/src/controllers/student.controller.ts
backend/src/services/student.service.ts
backend/src/routes/student.routes.ts
```

**API Endpoints:**
```
GET    /api/students                       -- Paginated list with search
POST   /api/students                       -- Create student + user account
GET    /api/students/:id                   -- Full profile including parents
PUT    /api/students/:id                   -- Update student info
DELETE /api/students/:id                   -- Soft delete (set status = Dropped)
POST   /api/students/bulk-import           -- CSV upload via multer
GET    /api/students/search?q=             -- Search by name, number, email
GET    /api/students/:id/enrollments       -- Student's class enrollments
GET    /api/students/:id/report-card       -- Grades summary across all classes
```

**Prisma query pattern:**
```typescript
prisma.student.findMany({
  where: { status: 'Active', user: { OR: [
    { firstName: { contains: q, mode: 'insensitive' } },
    { lastName: { contains: q, mode: 'insensitive' } }
  ]}},
  include: { user: true },
  skip: (page - 1) * limit,
  take: limit,
  orderBy: { user: { lastName: 'asc' } }
})
```

### Frontend

**Files to modify:**
```
frontend/src/app/(dashboard)/students/page.tsx        -- List + search + filters
frontend/src/app/(dashboard)/students/[id]/page.tsx   -- Student profile detail
```

**UI components to create:**
```
frontend/src/components/students/StudentTable.tsx
frontend/src/components/students/StudentForm.tsx
frontend/src/components/students/StudentProfile.tsx
frontend/src/components/students/BulkImportModal.tsx
frontend/src/components/common/SearchBar.tsx
frontend/src/components/common/Pagination.tsx
```

### Verification
- Students list loads with pagination
- Search by name filters results
- Student profile shows medical info (admin/teacher only)
- Bulk CSV import creates multiple student records
- Report card shows grades per class

---

## Task 6: Teacher Management

**Goal**: Teacher directory, teacher profiles, class assignments view.

### Backend

**Files to create:**
```
backend/src/controllers/teacher.controller.ts
backend/src/services/teacher.service.ts
backend/src/routes/teacher.routes.ts
```

**API Endpoints:**
```
GET    /api/teachers
POST   /api/teachers
GET    /api/teachers/:id
PUT    /api/teachers/:id
DELETE /api/teachers/:id
GET    /api/teachers/:id/classes           -- Classes assigned to teacher
GET    /api/teachers/:id/schedule          -- Teacher's weekly schedule
```

### Frontend

**Files to modify:**
```
frontend/src/app/(dashboard)/teachers/page.tsx        -- Directory
frontend/src/app/(dashboard)/teachers/[id]/page.tsx   -- Profile + classes
```

**UI components to create:**
```
frontend/src/components/teachers/TeacherCard.tsx
frontend/src/components/teachers/TeacherForm.tsx
frontend/src/components/teachers/TeacherSchedule.tsx
```

### Verification
- Admin can create a teacher account
- Teacher profile shows their assigned classes
- Teacher can view their own schedule

---

## Task 7: Enrollment System

**Goal**: Enroll students in classes, drop/withdraw, view history, capacity enforcement.

### Backend

**Files to create:**
```
backend/src/controllers/enrollment.controller.ts
backend/src/services/enrollment.service.ts
backend/src/routes/enrollment.routes.ts
```

**API Endpoints:**
```
POST   /api/enrollments                           -- Enroll student in class
GET    /api/enrollments/student/:studentId        -- Student's enrollments
GET    /api/enrollments/class/:classId            -- Class roster
PUT    /api/enrollments/:id/drop                  -- Withdraw student
GET    /api/enrollments/:id/transcript            -- Student transcript
```

**Prisma transaction pattern (capacity check):**
```typescript
await prisma.$transaction(async (tx) => {
  const cls = await tx.class.findUnique({ where: { id: classId } });
  if (cls.currentEnrollment >= cls.maxCapacity) throw new Error('Class is full');
  const enrollment = await tx.enrollment.create({ data: { studentId, classId, enrollmentDate: new Date() } });
  await tx.class.update({ where: { id: classId }, data: { currentEnrollment: { increment: 1 } } });
  return enrollment;
});
```

### Frontend

**UI components to create:**
```
frontend/src/components/enrollment/EnrollmentForm.tsx
frontend/src/components/enrollment/ClassRoster.tsx
frontend/src/components/enrollment/TranscriptView.tsx
```

### Verification
- Enrolling a student updates class `currentEnrollment`
- Enrolling in a full class returns 400 error
- Dropping enrollment updates count back
- Transcript shows final grades per term

---

## Task 8: Assignments & Grading

**Goal**: Teachers create assignments; students submit work; teachers grade submissions; weighted final grade calculation.

### Backend

**Files to create:**
```
backend/src/controllers/assignment.controller.ts
backend/src/controllers/grade.controller.ts
backend/src/controllers/submission.controller.ts
backend/src/services/assignment.service.ts
backend/src/services/grade.service.ts
backend/src/routes/assignment.routes.ts
backend/src/routes/grade.routes.ts
```

**API Endpoints:**
```
-- Assignments
GET    /api/classes/:classId/assignments
POST   /api/classes/:classId/assignments
GET    /api/assignments/:id
PUT    /api/assignments/:id
DELETE /api/assignments/:id
POST   /api/assignments/:id/materials       -- Link course material to assignment

-- Submissions
POST   /api/assignments/:id/submit          -- Student submits (URL-based)
GET    /api/submissions/student/:studentId
GET    /api/submissions/assignment/:assignmentId
PUT    /api/submissions/:id/resubmit

-- Grades
POST   /api/grades                          -- Grade a submission
PUT    /api/grades/:id
GET    /api/grades/enrollment/:enrollmentId
POST   /api/grades/bulk                     -- Bulk grade entry
GET    /api/classes/:classId/grades/export  -- CSV export
```

**Grade calculation service:**
```typescript
// grade.service.ts
async calculateFinalGrade(enrollmentId: number) {
  const grades = await prisma.grade.findMany({
    where: { enrollmentId },
    include: { assignment: { select: { totalPoints: true, weightPercentage: true } } }
  });
  let totalWeighted = 0, totalWeight = 0;
  for (const g of grades) {
    const w = g.assignment.weightPercentage ?? 0;
    const pct = (g.pointsEarned / g.assignment.totalPoints) * 100;
    totalWeighted += pct * w;
    totalWeight += w;
  }
  const finalPct = totalWeight > 0 ? totalWeighted / totalWeight : 0;
  const letter = finalPct >= 90 ? 'A' : finalPct >= 80 ? 'B' : finalPct >= 70 ? 'C' : finalPct >= 60 ? 'D' : 'F';
  return { finalPct, letter };
}
```

### Frontend

**Files to modify:**
```
frontend/src/app/(dashboard)/grades/page.tsx      -- Grade overview
```

**UI components to create:**
```
frontend/src/components/assignments/AssignmentList.tsx
frontend/src/components/assignments/AssignmentForm.tsx
frontend/src/components/assignments/SubmissionForm.tsx
frontend/src/components/grades/GradeTable.tsx
frontend/src/components/grades/GradeForm.tsx
frontend/src/components/grades/BulkGradeEntry.tsx
frontend/src/components/grades/GradeDistributionChart.tsx   -- Recharts
```

### Verification
- Teacher creates assignment with weight percentage
- Student submits URL
- Teacher grades; grade appears in student's grade view
- Final grade calculation matches expected weighted average
- CSV export downloads correctly

---

## Task 9: Attendance Tracking

**Goal**: Teachers mark daily attendance per class; reports by student and by class.

### Backend

**Files to create:**
```
backend/src/controllers/attendance.controller.ts
backend/src/services/attendance.service.ts
backend/src/routes/attendance.routes.ts
```

**API Endpoints:**
```
POST   /api/attendance                                    -- Mark single record
POST   /api/attendance/bulk                               -- Mark all students for a class/date
GET    /api/attendance/class/:classId/date/:date          -- Get attendance for class on date
GET    /api/attendance/student/:studentId                  -- Student attendance history
PUT    /api/attendance/:id                                 -- Update a record
GET    /api/attendance/reports/class/:classId              -- Class attendance report
GET    /api/attendance/reports/student/:studentId/term/:termId
```

**Prisma upsert pattern:**
```typescript
prisma.attendance.upsert({
  where: { enrollmentId_classId_attendanceDate: { enrollmentId, classId, attendanceDate } },
  update: { status, notes },
  create: { enrollmentId, classId, attendanceDate, status, markedBy: userId }
})
```

### Frontend

**Files to modify:**
```
frontend/src/app/(dashboard)/attendance/page.tsx   -- Attendance marking UI
```

**UI components to create:**
```
frontend/src/components/attendance/AttendanceMarker.tsx    -- Class + date selector → student list
frontend/src/components/attendance/AttendanceStatus.tsx    -- Present/Absent/Late/Excused toggle
frontend/src/components/attendance/AttendanceReport.tsx    -- Summary table + chart
frontend/src/components/attendance/AttendanceCalendar.tsx  -- Monthly view per student
```

### Verification
- Teacher selects class + date → sees all enrolled students
- Bulk submit marks all in one request
- Attendance percentage calculated correctly (Present + Late / Total)
- Reports show correct absent/present counts

---

## Task 10: Course Materials & Resources

**Goal**: Upload/link materials to classes and assignments; organize by category; access logging.

### Backend

**Files to create:**
```
backend/src/controllers/material.controller.ts
backend/src/services/material.service.ts
backend/src/routes/material.routes.ts
```

**API Endpoints:**
```
GET    /api/classes/:classId/materials
POST   /api/materials                       -- Create material (URL-based cloud storage link)
GET    /api/materials/:id
PUT    /api/materials/:id
DELETE /api/materials/:id                   -- Soft delete (status = Archived)
GET    /api/materials/categories
POST   /api/materials/:id/access-log        -- Log view/download event
```

**Storage approach:**
- Materials are URL-based (Google Drive, Dropbox, OneDrive, AWS S3 links)
- No direct file upload to server for materials (use `multer` only for profile pictures)
- `storageProvider` enum stored in Prisma

### Frontend

**UI components to create:**
```
frontend/src/components/materials/MaterialList.tsx
frontend/src/components/materials/MaterialCard.tsx
frontend/src/components/materials/MaterialForm.tsx
frontend/src/components/materials/MaterialViewer.tsx
```

### Verification
- Teacher adds material URL; students in the class can view it
- Access log records each view event
- Categories filter the material list

---

## Task 11: Communication System

**Goal**: School-wide and class-targeted announcements; direct messaging between users; in-app and email notifications.

### Backend

**Files to create:**
```
backend/src/controllers/announcement.controller.ts
backend/src/controllers/message.controller.ts
backend/src/controllers/notification.controller.ts
backend/src/services/announcement.service.ts
backend/src/services/message.service.ts
backend/src/services/notification.service.ts
backend/src/routes/announcement.routes.ts
backend/src/routes/message.routes.ts
backend/src/routes/notification.routes.ts
```

**API Endpoints:**
```
-- Announcements
GET    /api/announcements                          -- Filtered by user's roles/classes
POST   /api/announcements
GET    /api/announcements/:id
PUT    /api/announcements/:id
DELETE /api/announcements/:id

-- Messages
GET    /api/messages                               -- Inbox
POST   /api/messages
GET    /api/messages/conversation/:userId
PUT    /api/messages/:id/read
GET    /api/messages/unread-count

-- Notifications
GET    /api/notifications                          -- User's notifications
PUT    /api/notifications/:id/read
PUT    /api/notifications/read-all
GET    /api/notifications/unread-count
```

**Notification service:**
- Creates `Notification` record via Prisma
- Sends email via `nodemailer` if user has email notifications enabled
- Emits Socket.io event to `user_${userId}` room

**Announcement targeting:**
- `targetAudience: 'All' | 'Students' | 'Teachers' | 'Parents' | 'Staff' | 'Class'`
- Query filters announcements by user's roles and enrolled class IDs

### Frontend

**Files to modify:**
```
frontend/src/app/(dashboard)/announcements/page.tsx   -- Announcement feed
```

**UI components to create:**
```
frontend/src/components/announcements/AnnouncementCard.tsx
frontend/src/components/announcements/AnnouncementForm.tsx
frontend/src/components/announcements/AnnouncementFeed.tsx
frontend/src/components/messages/MessageInbox.tsx
frontend/src/components/messages/MessageComposer.tsx
frontend/src/components/messages/ConversationView.tsx
frontend/src/components/notifications/NotificationBell.tsx   -- Header badge
frontend/src/components/notifications/NotificationDropdown.tsx
```

### Verification
- Admin creates announcement targeting 'Students' only; teachers cannot see it
- Class-targeted announcement visible only to students enrolled in that class
- Unread notification count updates in header badge
- Direct message appears in recipient's inbox

---

## Task 12: Dashboards & Analytics

**Goal**: Role-specific dashboards surfacing relevant data; charts via Recharts; analytics reports.

### Backend

**Files to create:**
```
backend/src/controllers/dashboard.controller.ts
backend/src/controllers/analytics.controller.ts
backend/src/services/dashboard.service.ts
backend/src/services/analytics.service.ts
backend/src/routes/dashboard.routes.ts
backend/src/routes/analytics.routes.ts
```

**API Endpoints:**
```
GET    /api/dashboard/student/:id        -- Upcoming assignments, recent grades, attendance summary, schedule
GET    /api/dashboard/teacher/:id        -- My classes, pending grading, attendance overview
GET    /api/dashboard/parent/:id         -- Children's overview, attendance, recent grades
GET    /api/dashboard/admin              -- Enrollment counts, school-wide stats, system health

GET    /api/reports/transcript/:studentId
GET    /api/reports/class/:classId/performance
GET    /api/analytics/enrollment-trends
GET    /api/analytics/grade-distribution
GET    /api/analytics/attendance-patterns
```

**Prisma aggregation pattern:**
```typescript
prisma.grade.groupBy({
  by: ['assignmentId'],
  _avg: { pointsEarned: true },
  where: { enrollment: { classId } }
})
```

### Frontend

**Files to modify:**
```
frontend/src/app/(dashboard)/page.tsx   -- Role-aware dashboard home
```

**UI components to create:**
```
frontend/src/components/dashboard/StudentDashboard.tsx
frontend/src/components/dashboard/TeacherDashboard.tsx
frontend/src/components/dashboard/ParentDashboard.tsx
frontend/src/components/dashboard/AdminDashboard.tsx
frontend/src/components/dashboard/StatCard.tsx
frontend/src/components/dashboard/UpcomingAssignments.tsx
frontend/src/components/dashboard/RecentGrades.tsx
frontend/src/components/dashboard/AttendanceSummaryWidget.tsx
frontend/src/components/charts/GradeDistributionChart.tsx    -- Recharts BarChart
frontend/src/components/charts/AttendanceTrendChart.tsx      -- Recharts LineChart
frontend/src/components/charts/EnrollmentPieChart.tsx        -- Recharts PieChart
```

**Dashboard renders based on role from authStore:**
```typescript
const role = useAuthStore(s => s.user?.roles[0]);
if (role === 'Student') return <StudentDashboard />;
if (role === 'Teacher') return <TeacherDashboard />;
// etc.
```

### Verification
- Student dashboard shows only their own data
- Teacher dashboard shows pending submissions count
- Admin dashboard shows real enrollment numbers
- Charts render correctly with Recharts (no Bootstrap grid — use Tailwind `grid` classes)

---

## Task 13: Real-Time Features

**Goal**: WebSocket integration for live notifications, real-time attendance updates, and online status.

### Backend

**Files to create:**
```
backend/src/socket/index.ts             -- Socket.io server setup + auth middleware
backend/src/socket/handlers/attendance.ts
backend/src/socket/handlers/notification.ts
backend/src/socket/handlers/message.ts
```

**Socket implementation:**
```typescript
// socket/index.ts
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  const decoded = jwt.verify(token, process.env.JWT_SECRET!);
  socket.data.userId = decoded.userId;
  socket.data.roles = decoded.roles;
  next();
});

io.on('connection', (socket) => {
  socket.join(`user_${socket.data.userId}`);
  socket.data.roles.forEach(role => socket.join(`role_${role}`));
  socket.on('join_class', (classId) => socket.join(`class_${classId}`));
  socket.on('mark_attendance', async (data) => {
    // persist via Prisma, then broadcast
    io.to(`class_${data.classId}`).emit('attendance_updated', data);
  });
});
```

**Integration points:**
- `notification.service.ts` calls `io.to(`user_${userId}`).emit('notification', data)`
- Attendance controller emits after bulk save
- Message controller emits after message creation

### Frontend

**Files to create:**
```
frontend/src/lib/socket.ts              -- Socket.io client singleton
frontend/src/hooks/useSocket.ts         -- React hook for socket events
frontend/src/hooks/useNotifications.ts  -- Listens for notification events
```

### Verification
- Marking attendance in one browser reflects live in another (same class room)
- Sending a message triggers notification badge update without page refresh
- Socket disconnects gracefully on logout

---

## Task 14: Advanced Features (Calendar, Parent Portal, Settings)

**Goal**: School calendar, parent-student linking, system settings, timetable.

### Backend

**Files to create:**
```
backend/src/controllers/event.controller.ts
backend/src/controllers/parent.controller.ts
backend/src/routes/event.routes.ts
backend/src/routes/parent.routes.ts
```

**API Endpoints:**
```
-- Calendar Events
GET    /api/events
POST   /api/events
PUT    /api/events/:id
DELETE /api/events/:id

-- Parents
GET    /api/parents/:parentId/students
POST   /api/student-parents              -- Link parent to student
GET    /api/students/:studentId/parents
```

### Frontend

**Files to modify:**
```
frontend/src/app/(dashboard)/settings/page.tsx   -- User preferences, notification settings
```

**UI components to create:**
```
frontend/src/components/calendar/SchoolCalendar.tsx
frontend/src/components/calendar/EventForm.tsx
frontend/src/components/settings/NotificationPreferences.tsx
frontend/src/components/settings/ThemeSettings.tsx
```

### Verification
- Admin creates event; appears on all users' calendars
- Parent account can view linked student's grades and attendance
- Settings page saves notification preferences

---

## Task 15: Testing & Quality Assurance

**Goal**: Unit, integration, and E2E tests covering core flows.

### Backend Testing (Jest + Supertest)

**Files to create:**
```
backend/src/tests/auth.test.ts
backend/src/tests/enrollment.test.ts
backend/src/tests/grades.test.ts
backend/src/tests/attendance.test.ts
```

**Test database strategy:**
- Separate `DATABASE_URL_TEST` in `.env.test`
- `beforeAll`: `prisma.$executeRaw` or `prisma.migrate.deploy` on test DB
- `afterEach`: clean tables with `prisma.deleteMany` in reverse dependency order
- `afterAll`: `prisma.$disconnect()`

**Key test cases:**
- Login with valid/invalid credentials
- Enroll student → capacity enforced
- Grade calculation weighted average
- Attendance percentage calculation
- RBAC: student cannot access admin routes

### Frontend Testing (Jest + React Testing Library)

**Files to create:**
```
frontend/src/tests/LoginForm.test.tsx
frontend/src/tests/StudentTable.test.tsx
frontend/src/tests/AttendanceMarker.test.tsx
```

### E2E Testing (Playwright)

**Files to create:**
```
e2e/auth.spec.ts         -- Login → dashboard redirect
e2e/enrollment.spec.ts   -- Admin enrolls student in class
e2e/attendance.spec.ts   -- Teacher marks attendance
e2e/grades.spec.ts       -- Teacher grades submission
```

### Verification
- `pnpm test` in backend passes all unit + integration tests
- `pnpm test` in frontend passes component tests
- Playwright E2E tests pass against a running dev server

---

## Task 16: Deployment & DevOps

**Goal**: Dockerize all services; CI/CD with GitHub Actions; environment configuration.

### Docker Configuration

**Files to create:**
```
docker-compose.yml        -- postgres, redis (optional), backend, frontend
backend/Dockerfile
frontend/Dockerfile
```

**docker-compose.yml key services:**
```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: school_portal
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  backend:
    build: ./backend
    ports:
      - "5000:5000"
    environment:
      DATABASE_URL: postgresql://postgres:${POSTGRES_PASSWORD}@postgres:5432/school_portal
      JWT_SECRET: ${JWT_SECRET}
    depends_on:
      - postgres
    command: sh -c "npx prisma migrate deploy && node dist/index.js"

  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
    environment:
      NEXT_PUBLIC_API_URL: http://backend:5000
```

**Note on Prisma in Docker:** Run `prisma migrate deploy` (not `dev`) in production containers.

### CI/CD (GitHub Actions)

**Files to create:**
```
.github/workflows/ci.yml         -- Run tests on PR
.github/workflows/deploy.yml     -- Deploy on push to main
```

**CI pipeline steps:**
1. Checkout code
2. Setup pnpm
3. Install dependencies
4. Run `prisma migrate deploy` against test DB
5. Run `pnpm test` (backend + frontend)
6. Build Docker images
7. Push to registry

### Hosting Recommendation

| Service | Recommendation |
|---------|---------------|
| App server | Railway, Render, or AWS EC2 |
| Database | Supabase (PostgreSQL managed) or AWS RDS |
| File storage | AWS S3 + CloudFront |
| Email | SendGrid or AWS SES |
| Monitoring | Sentry (errors) + Vercel Analytics (frontend) |

### Verification
- `docker compose up` starts all services cleanly
- `prisma migrate deploy` runs migrations automatically on container start
- GitHub Actions CI passes on every PR
- Production app accessible at configured domain

---

## Task 17: Documentation

**Goal**: API docs, developer setup guide, and user guides for each role.

### Technical Documentation

**Files to create:**
```
docs/api/openapi.yaml           -- Swagger/OpenAPI 3.0 spec
docs/setup/developer-guide.md   -- Local dev setup instructions
docs/setup/deployment-guide.md  -- Production deployment steps
docs/architecture/overview.md   -- System architecture diagram
```

**Swagger setup (backend):**
```
backend/src/swagger.ts          -- swagger-jsdoc + swagger-ui-express setup
```

### User Guides

```
docs/users/admin-guide.md
docs/users/teacher-guide.md
docs/users/student-guide.md
docs/users/parent-guide.md
```

### Verification
- `GET /api/docs` renders Swagger UI with all endpoints documented
- Developer guide enables a new developer to run the project locally in < 30 min

---

## Dependency Map (Build Order)

Tasks must be implemented in this order to avoid unresolved dependencies:

```
Task 1 (Prisma Schema)
  └── Task 2 (Auth)
        ├── Task 3 (User Profile)
        └── Task 4 (Academic Structure)
              ├── Task 5 (Students)
              ├── Task 6 (Teachers)
              └── Task 7 (Enrollment)
                    ├── Task 8 (Assignments & Grades)
                    ├── Task 9 (Attendance)
                    └── Task 10 (Materials)
                          └── Task 11 (Communication)
                                └── Task 12 (Dashboards)
                                      └── Task 13 (Real-time)
                                            └── Task 14 (Advanced)
                                                  └── Task 15 (Testing)
                                                        └── Task 16 (Deployment)
                                                              └── Task 17 (Docs)
```

---

## Global Conventions

### Backend Patterns
- All controllers are thin — logic lives in service files
- All DB access goes through Prisma (no raw SQL except for complex analytics)
- Route files register controllers and apply `authenticate` + `authorize` middleware
- All responses follow `{ data, message, error }` shape
- Pagination: `{ data, total, page, limit, hasMore }`

### Frontend Patterns
- All API calls go through `src/lib/axios.ts` (Bearer token auto-injected)
- Server state: fetched via axios in `useEffect` or custom hooks
- Client state: Zustand stores only for auth and UI state
- Styling: TailwindCSS utility classes only — no inline styles, no Bootstrap, no external CSS frameworks
- Forms: React Hook Form + Yup schema validation
- Loading states: skeleton loaders using Tailwind `animate-pulse`
- Error states: inline error messages below form fields

### Prisma Conventions
- Use `prisma.$transaction()` for any operation that modifies multiple tables
- Always `select` only needed fields in list queries to avoid over-fetching
- Use `include` for relations needed by the response
- Soft-delete pattern: `status = 'Inactive'` or `status = 'Dropped'` — never hard delete user data
- Use `upsert` for attendance records (idempotent marking)

---

## Pre-Launch Checklist

- [ ] All Prisma migrations applied cleanly on production DB
- [ ] `prisma generate` run after schema changes
- [ ] JWT_SECRET set to a strong random value (not default)
- [ ] Database backups configured (daily `pg_dump` → S3)
- [ ] SSL/TLS configured on all endpoints
- [ ] Email service (SMTP/SendGrid) configured and tested
- [ ] CORS origins restricted to production domain
- [ ] Rate limiting enabled on auth routes
- [ ] Sentry error tracking configured
- [ ] All environment variables in `.env.example` documented
- [ ] Admin seed account created with secure password
- [ ] Swagger docs deployed and accessible

---

## Success Metrics

| Metric | Target |
|--------|--------|
| API response time (p95) | < 200ms |
| Page load time | < 3s |
| System uptime | > 99.5% |
| Test coverage (backend) | > 80% |
| User adoption (3 months) | > 80% of staff |
