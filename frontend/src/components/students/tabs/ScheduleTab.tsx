'use client';
import { useEffect, useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import apiClient from '@/lib/axios';
import { SchoolCalendar, CalendarEvent } from '@/components/common/SchoolCalendar';
import { Spinner } from '@/components/ui/Spinner';

interface ClassEntry {
  classId: number;
  className: string;
  scheduleDays: string | null;
  startTime: string | null;
  endTime: string | null;
  academicYear: { startDate: string; endDate: string };
  course: { courseName: string };
}

interface SchoolEvent {
  eventId: number;
  title: string;
  startDate: string;
  endDate: string;
  isAllDay: boolean;
}

const DAY_MAP: Record<string, number> = {
  Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 0,
};

function expandClassToEvents(cls: ClassEntry): CalendarEvent[] {
  if (!cls.scheduleDays || !cls.startTime) return [];
  const days = cls.scheduleDays.split(',').map((d) => d.trim());
  const termStart = parseISO(cls.academicYear.startDate);
  const termEnd = parseISO(cls.academicYear.endDate);
  const events: CalendarEvent[] = [];
  let d = termStart;
  while (d <= termEnd) {
    const dow = d.getDay(); // 0=Sun
    if (days.some((label) => DAY_MAP[label] === dow)) {
      events.push({
        id: `class-${cls.classId}-${format(d, 'yyyy-MM-dd')}`,
        title: cls.course.courseName,
        date: format(d, 'yyyy-MM-dd'),
        startTime: cls.startTime,
        endTime: cls.endTime ?? undefined,
        type: 'class',
      });
    }
    d = addDays(d, 1);
  }
  return events;
}

export function StudentScheduleTab({ studentId }: { studentId: number }) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiClient.get<{ data: ClassEntry[] }>(`/api/students/${studentId}/enrollments`),
      apiClient.get<{ data: SchoolEvent[] }>('/api/calendar'),
    ])
      .then(([enrollRes, eventsRes]) => {
        const classEvents: CalendarEvent[] = (enrollRes.data.data as unknown as { class: ClassEntry }[])
          .flatMap((e) => expandClassToEvents(e.class));

        const schoolEvents: CalendarEvent[] = eventsRes.data.data.map((ev) => ({
          id: `event-${ev.eventId}`,
          title: ev.title,
          date: format(parseISO(ev.startDate), 'yyyy-MM-dd'),
          type: 'event' as const,
        }));

        setEvents([...classEvents, ...schoolEvents]);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [studentId]);

  if (loading) return <div className="flex justify-center py-8"><Spinner size="md" /></div>;

  return <SchoolCalendar events={events} defaultView="month" />;
}
