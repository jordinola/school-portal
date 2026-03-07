import express, { Express } from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { applyMiddleware } from './middleware';
import healthRouter from './routes/health';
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

// Socket.io connection
io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

export { app, httpServer, io };
