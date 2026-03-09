'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/store/authStore';
import { connectSocket } from '@/lib/socket';

/**
 * Establishes the Socket.io connection when the authenticated user is present.
 * Intentionally does NOT disconnect on unmount — the connection is kept alive
 * across client-side navigations within the dashboard. Cleanup on logout is
 * handled by the authStore logout action calling disconnectSocket().
 */
export function useSocket(): void {
  const token = useAuthStore((state) => state.token);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  useEffect(() => {
    if (isAuthenticated && token) {
      connectSocket(token);
    }
    // No cleanup: connection intentionally persists across page navigations.
  }, [isAuthenticated, token]);
}
