import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

/**
 * Returns the current socket instance, or null if not yet connected.
 * Callers must handle the null case gracefully.
 */
export function getSocket(): Socket | null {
  return socket;
}

/**
 * Creates and connects a singleton Socket.io client authenticated with the
 * given JWT token. If a connected socket already exists it is returned as-is,
 * preventing duplicate connections across page navigations.
 */
export function connectSocket(token: string): Socket {
  if (socket?.connected) return socket;

  socket = io(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000', {
    auth: { token },
    transports: ['websocket', 'polling'],
    autoConnect: true,
  });

  socket.on('connect', () => {
    console.log('Socket connected:', socket?.id);
  });

  socket.on('connect_error', (err: Error) => {
    console.error('Socket connection error:', err.message);
  });

  socket.on('disconnect', (reason) => {
    console.log('Socket disconnected:', reason);
  });

  return socket;
}

/**
 * Disconnects the active socket and clears the singleton reference.
 * Should be called from the auth store logout action so the connection
 * is torn down whenever the user signs out.
 */
export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
