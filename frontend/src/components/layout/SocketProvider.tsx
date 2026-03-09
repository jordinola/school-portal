'use client';

import { useSocket } from '@/hooks/useSocket';

interface SocketProviderProps {
  children: React.ReactNode;
}

/**
 * Thin client wrapper that calls useSocket() to establish the Socket.io
 * connection as soon as the dashboard layout mounts.
 *
 * This component exists because the dashboard layout.tsx is a Server Component
 * and hooks cannot be used directly in Server Components. Wrapping children
 * here lets the layout remain a Server Component while still bootstrapping
 * the real-time connection.
 */
export function SocketProvider({ children }: SocketProviderProps) {
  useSocket();
  return <>{children}</>;
}
