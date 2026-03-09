'use client';

import { useEffect, useState, useCallback } from 'react';
import { getSocket } from '@/lib/socket';
import type { Notification } from '@/types/notification';

interface UseNotificationSocketReturn {
  newNotification: Notification | null;
  unreadCount: number;
  setUnreadCount: React.Dispatch<React.SetStateAction<number>>;
}

/**
 * Subscribes to real-time in-app notifications via the `notification:new`
 * socket event. Maintains an unread count that increments with each incoming
 * notification and can be reset externally (e.g. when the user opens a
 * notification panel and marks items as read).
 */
export function useNotificationSocket(): UseNotificationSocketReturn {
  const [newNotification, setNewNotification] = useState<Notification | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const incrementUnread = useCallback(() => {
    setUnreadCount((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const socket = getSocket();
    // Guard: socket may not be connected yet (e.g. server component render path).
    if (!socket) return;

    const handler = (notification: Notification) => {
      setNewNotification(notification);
      incrementUnread();
    };

    socket.on('notification:new', handler);

    return () => {
      socket.off('notification:new', handler);
    };
  }, [incrementUnread]);

  return { newNotification, unreadCount, setUnreadCount };
}
