import express, { Express, Request, Response, NextFunction } from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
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
import { config } from './config/env';

const app: Express = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: config.cors.origin,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

applyMiddleware(app);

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

// Global error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err.stack);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

// Socket.io connection
io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

export { app, httpServer, io };
