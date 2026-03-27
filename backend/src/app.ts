import express, { Express, Request, Response, NextFunction } from 'express';
import path from 'path';
import { createServer } from 'http';
import { applyMiddleware } from './middleware';
import healthRouter from './routes/health';
import authRouter from './routes/auth.routes';
import userRouter from './routes/user.routes';
import departmentRouter from './routes/department.routes';
import courseRouter from './routes/course.routes';
import academicYearRouter from './routes/academicYear.routes';
import termRouter from './routes/term.routes';
import classRouter from './routes/class.routes';
import studentRouter from './routes/student.routes';
import teacherRouter from './routes/teacher.routes';
import enrollmentRouter from './routes/enrollment.routes';
import attendanceRouter from './routes/attendance.routes';
import materialRouter from './routes/material.routes';
import assignmentRouter from './routes/assignment.routes';
import submissionRouter from './routes/submission.routes';
import gradeRouter from './routes/grade.routes';
import announcementRouter from './routes/announcement.routes';
import messageRouter from './routes/message.routes';
import notificationRouter from './routes/notification.routes';
import analyticsRouter from './routes/analytics.routes';
import calendarEventRouter from './routes/calendarEvent.routes';
import schoolLevelRouter from './routes/schoolLevel.routes';
import gradeLevelRouter from './routes/gradeLevel.routes';
import sectionRouter from './routes/section.routes';
import studentGradeHistoryRouter from './routes/studentGradeHistory.routes';
import periodGradeRouter from './routes/periodGrade.routes';
import uploadRouter from './routes/upload.routes';
import { initSocket } from './socket';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger';

const app: Express = express();
const httpServer = createServer(app);

// Initialize Socket.io with auth middleware and event handlers
const io = initSocket(httpServer);

applyMiddleware(app);

// API Documentation
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/api/docs.json', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

// Routes
app.use('/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/users', userRouter);
app.use('/api/departments', departmentRouter);
app.use('/api/courses', courseRouter);
app.use('/api/academic-years', academicYearRouter);
app.use('/api/terms', termRouter);
app.use('/api/classes', classRouter);
app.use('/api/students', studentRouter);
app.use('/api/teachers', teacherRouter);
app.use('/api/enrollments', enrollmentRouter);
app.use('/api/attendance', attendanceRouter);
app.use('/api/materials', materialRouter);
app.use('/api/assignments', assignmentRouter);
app.use('/api/submissions', submissionRouter);
app.use('/api/grades', gradeRouter);
app.use('/api/announcements', announcementRouter);
app.use('/api/messages', messageRouter);
app.use('/api/notifications', notificationRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/calendar', calendarEventRouter);
app.use('/api/school-levels', schoolLevelRouter);
app.use('/api/grade-levels', gradeLevelRouter);
app.use('/api/sections', sectionRouter);
app.use('/api', studentGradeHistoryRouter);
app.use('/api', periodGradeRouter);
app.use('/api', uploadRouter);
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Serve locally-uploaded materials (dev only — cloud provider serves directly in prod)
if (!process.env['STORAGE_PROVIDER']) {
  app.use('/files/materials', express.static(path.join(process.cwd(), 'materials')));
}

// Global error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err.stack);
  const e = err as Error & { statusCode?: number; conflictError?: string; detail?: Record<string, unknown> };
  const status = e.statusCode ?? 500;
  if (e.conflictError) {
    res.status(status).json({ error: e.conflictError, message: e.message, detail: e.detail ?? {} });
  } else {
    res.status(status).json({ error: err.message || 'Internal server error' });
  }
});

export { app, httpServer, io };
