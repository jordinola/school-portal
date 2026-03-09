import { Server } from 'socket.io';
import type { Server as HttpServer } from 'http';
import { verifyToken } from '../utils/jwt';
import type { JwtPayload } from '../utils/jwt';
import { config } from '../config/env';

interface AuthenticatedSocket {
  user: JwtPayload;
}

export function initSocket(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || config.cors.origin,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // Auth middleware — verify JWT before allowing connection
  io.use((socket, next) => {
    const token = socket.handshake.auth['token'] as string | undefined;
    if (!token) return next(new Error('Authentication required'));
    try {
      const payload = verifyToken(token);
      (socket as unknown as AuthenticatedSocket).user = payload;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const user = (socket as unknown as AuthenticatedSocket).user;
    console.log(`Socket connected: userId=${user?.userId}`);

    // Join user's personal room for targeted notifications
    if (user?.userId) {
      socket.join(`user:${user.userId}`);
    }

    // Join class rooms
    socket.on('join:class', (classId: number) => {
      socket.join(`class:${classId}`);
    });

    socket.on('leave:class', (classId: number) => {
      socket.leave(`class:${classId}`);
    });

    // Real-time attendance event (teacher marks attendance)
    socket.on(
      'attendance:update',
      (data: { classId: number; enrollmentId: number; status: string }) => {
        // Broadcast to everyone in the class room
        io.to(`class:${data.classId}`).emit('attendance:updated', data);
      },
    );

    // Real-time notification (server can push to user room)
    // Usage: io.to(`user:${userId}`).emit('notification:new', notificationData)

    socket.on('disconnect', () => {
      console.log(`Socket disconnected: userId=${user?.userId}`);
    });
  });

  setIO(io);
  return io;
}

// Singleton io instance for use in services (e.g., to push notifications)
let _io: Server | null = null;

export function getIO(): Server {
  if (!_io) throw new Error('Socket.io not initialized');
  return _io;
}

export function setIO(io: Server): void {
  _io = io;
}
