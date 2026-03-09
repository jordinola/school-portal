'use client';

import { useEffect, useState } from 'react';
import { getSocket } from '@/lib/socket';

export interface AttendanceUpdate {
  classId: number;
  enrollmentId: number;
  status: string;
}

/**
 * Subscribes to real-time attendance updates for a specific class room.
 *
 * Emits `join:class` when the classId is available and `leave:class` on
 * cleanup so the server can manage room membership accurately.
 *
 * Returns `lastUpdate` which callers can watch via useEffect to merge
 * incoming changes into their local attendance state map.
 */
export function useAttendanceSocket(classId: number | null): {
  lastUpdate: AttendanceUpdate | null;
} {
  const [lastUpdate, setLastUpdate] = useState<AttendanceUpdate | null>(null);

  useEffect(() => {
    if (!classId) return;

    const socket = getSocket();
    // Guard: socket may not be connected yet (e.g. server component render path).
    if (!socket) return;

    socket.emit('join:class', classId);

    const handler = (data: AttendanceUpdate) => {
      setLastUpdate(data);
    };

    socket.on('attendance:updated', handler);

    return () => {
      socket.off('attendance:updated', handler);
      socket.emit('leave:class', classId);
    };
  }, [classId]);

  return { lastUpdate };
}
