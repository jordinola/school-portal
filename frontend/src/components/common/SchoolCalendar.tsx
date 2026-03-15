'use client';
import { useState, useMemo, Fragment } from 'react';
import {
  startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays,
  addMonths, subMonths, format, isSameMonth, isToday,
} from 'date-fns';

export interface CalendarEvent {
  id: string | number;
  title: string;
  date: string;        // ISO YYYY-MM-DD
  startTime?: string;  // HH:MM
  endTime?: string;
  type: 'class' | 'event' | 'assignment';
}

type View = 'month' | 'week' | 'day';

interface Props {
  events: CalendarEvent[];
  defaultView?: View;
}

const TYPE_COLORS: Record<CalendarEvent['type'], { bg: string; text: string }> = {
  class:      { bg: 'bg-blue-100',  text: 'text-blue-800' },
  event:      { bg: 'bg-yellow-100', text: 'text-yellow-800' },
  assignment: { bg: 'bg-pink-100',  text: 'text-pink-800' },
};

function EventPill({ event }: { event: CalendarEvent }) {
  const c = TYPE_COLORS[event.type];
  return (
    <div className={`${c.bg} ${c.text} rounded px-1 py-0.5 text-[10px] leading-tight truncate`}
      title={event.title}>
      {event.startTime ? `${event.startTime} ` : ''}{event.title}
    </div>
  );
}

function MonthView({ current, events }: { current: Date; events: CalendarEvent[] }) {
  const monthStart = startOfMonth(current);
  const monthEnd = endOfMonth(current);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days: Date[] = [];
  let d = calStart;
  while (d <= calEnd) { days.push(d); d = addDays(d, 1); }

  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    events.forEach((e) => {
      if (!map[e.date]) map[e.date] = [];
      map[e.date].push(e);
    });
    return map;
  }, [events]);

  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <div className="border border-border-subtle rounded-lg overflow-hidden">
      {/* Day headers */}
      <div className="grid grid-cols-7 bg-bg-subtle border-b border-border-subtle">
        {weekDays.map((d) => (
          <div key={d} className="px-2 py-2 text-center text-xs font-semibold text-text-muted">{d}</div>
        ))}
      </div>
      {/* Day cells */}
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const key = format(day, 'yyyy-MM-dd');
          const dayEvents = eventsByDate[key] ?? [];
          const overflow = dayEvents.length > 2;
          const inMonth = isSameMonth(day, current);
          const today = isToday(day);
          return (
            <div key={key}
              className={`min-h-[72px] p-1 border border-border-subtle/50 ${!inMonth ? 'bg-bg-subtle/60' : ''} ${today ? 'bg-primary-subtle/20' : ''}`}>
              <div className="flex justify-start mb-0.5">
                <span className={`text-xs w-5 h-5 flex items-center justify-center rounded-full font-medium
                  ${today ? 'bg-primary text-white' : inMonth ? 'text-text-primary' : 'text-text-muted'}`}>
                  {format(day, 'd')}
                </span>
              </div>
              <div className="space-y-0.5">
                {dayEvents.slice(0, 2).map((e) => <EventPill key={e.id} event={e} />)}
                {overflow && (
                  <p className="text-[10px] text-text-muted pl-1">+{dayEvents.length - 2} more</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const HOURS = Array.from({ length: 11 }, (_, i) => i + 8); // 08:00–18:00

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m ?? 0);
}

function WeekView({ current, events }: { current: Date; events: CalendarEvent[] }) {
  const weekStart = startOfWeek(current, { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <div className="border border-border-subtle rounded-lg overflow-auto">
      <div className="grid" style={{ gridTemplateColumns: '48px repeat(7, 1fr)' }}>
        {/* Header row */}
        <div className="bg-bg-subtle border-b border-border-subtle" />
        {days.map((d) => (
          <div key={d.toISOString()} className={`bg-bg-subtle border-b border-l border-border-subtle px-1 py-2 text-center text-xs font-medium ${isToday(d) ? 'text-primary-text font-bold' : 'text-text-muted'}`}>
            <div>{format(d, 'EEE')}</div>
            <div className={`text-sm mt-0.5 ${isToday(d) ? 'bg-primary text-white rounded-full w-6 h-6 flex items-center justify-center mx-auto' : ''}`}>
              {format(d, 'd')}
            </div>
          </div>
        ))}
        {/* Hour rows */}
        {HOURS.map((hour) => (
          <Fragment key={`row-${hour}`}>
            <div className="border-b border-border-subtle/50 px-1 py-1 text-right text-[10px] text-text-muted leading-none pt-1">
              {hour}:00
            </div>
            {days.map((d) => {
              const dayKey = format(d, 'yyyy-MM-dd');
              const slotEvents = events.filter((e) => {
                if (e.date !== dayKey || !e.startTime) return false;
                const start = timeToMinutes(e.startTime);
                return start >= hour * 60 && start < (hour + 1) * 60;
              });
              return (
                <div key={`${d.toISOString()}-${hour}`}
                  className="border-b border-l border-border-subtle/50 min-h-[40px] relative p-0.5">
                  {slotEvents.map((e, i) => {
                    const c = TYPE_COLORS[e.type];
                    const width = slotEvents.length > 1 ? `${100 / slotEvents.length}%` : '100%';
                    const left = slotEvents.length > 1 ? `${(i / slotEvents.length) * 100}%` : '0';
                    return (
                      <div key={e.id} className={`absolute top-0.5 bottom-0.5 ${c.bg} ${c.text} rounded text-[10px] px-0.5 truncate`}
                        style={{ left, width }} title={e.title}>
                        {e.startTime} {e.title}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

function DayView({ current, events }: { current: Date; events: CalendarEvent[] }) {
  const dayKey = format(current, 'yyyy-MM-dd');
  const dayEvents = events.filter((e) => e.date === dayKey);

  return (
    <div className="border border-border-subtle rounded-lg overflow-auto">
      <div className="grid" style={{ gridTemplateColumns: '48px 1fr' }}>
        <div className="bg-bg-subtle border-b border-border-subtle" />
        <div className={`bg-bg-subtle border-b border-l border-border-subtle px-2 py-2 text-center text-sm font-medium ${isToday(current) ? 'text-primary-text font-bold' : 'text-text-muted'}`}>
          {format(current, 'EEEE, MMMM d')}
        </div>
        {HOURS.map((hour) => {
          const slotEvents = dayEvents.filter((e) => {
            if (!e.startTime) return false;
            return timeToMinutes(e.startTime) >= hour * 60 && timeToMinutes(e.startTime) < (hour + 1) * 60;
          });
          return (
            <Fragment key={`row-${hour}`}>
              <div className="border-b border-border-subtle/50 px-1 text-right text-[10px] text-text-muted pt-1">{hour}:00</div>
              <div className="border-b border-l border-border-subtle/50 min-h-[48px] relative p-1 space-y-0.5">
                {slotEvents.map((e) => {
                  const c = TYPE_COLORS[e.type];
                  return (
                    <div key={e.id} className={`${c.bg} ${c.text} rounded px-2 py-1 text-xs`}>
                      <span className="font-medium">{e.startTime}{e.endTime ? `–${e.endTime}` : ''}</span> {e.title}
                    </div>
                  );
                })}
              </div>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

export function SchoolCalendar({ events, defaultView = 'month' }: Props) {
  const [view, setView] = useState<View>(defaultView);
  const [current, setCurrent] = useState(new Date());

  const navigate = (dir: 1 | -1) => {
    if (view === 'month') setCurrent((c) => (dir === 1 ? addMonths(c, 1) : subMonths(c, 1)));
    else if (view === 'week') setCurrent((c) => addDays(c, dir * 7));
    else setCurrent((c) => addDays(c, dir));
  };

  const title = view === 'month'
    ? format(current, 'MMMM yyyy')
    : view === 'week'
    ? `${format(startOfWeek(current, { weekStartsOn: 1 }), 'MMM d')} – ${format(endOfWeek(current, { weekStartsOn: 1 }), 'MMM d, yyyy')}`
    : format(current, 'EEEE, MMMM d, yyyy');

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex items-center justify-between">
        <div className="flex gap-0.5 bg-bg-subtle p-0.5 rounded-lg border border-border-subtle">
          {(['month', 'week', 'day'] as View[]).map((v) => (
            <button key={v} type="button" onClick={() => setView(v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors capitalize
                ${view === v ? 'bg-white shadow-sm text-text-primary' : 'text-text-muted hover:text-text-secondary'}`}>
              {v}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(-1)}
            className="border border-border-subtle rounded-lg p-1.5 hover:bg-bg-subtle text-sm">‹</button>
          <span className="text-sm font-semibold text-text-primary min-w-[160px] text-center">{title}</span>
          <button type="button" onClick={() => navigate(1)}
            className="border border-border-subtle rounded-lg p-1.5 hover:bg-bg-subtle text-sm">›</button>
        </div>
        <button type="button" onClick={() => setCurrent(new Date())}
          className="bg-primary text-white rounded-lg px-3 py-1.5 text-xs font-medium hover:bg-primary-hover">
          Today
        </button>
      </div>

      {view === 'month' && <MonthView current={current} events={events} />}
      {view === 'week' && <WeekView current={current} events={events} />}
      {view === 'day' && <DayView current={current} events={events} />}

      {/* Legend */}
      <div className="flex gap-4 flex-wrap">
        <span className="flex items-center gap-1.5 text-xs text-text-muted">
          <span className="w-3 h-3 rounded bg-blue-100 inline-block" />Class
        </span>
        <span className="flex items-center gap-1.5 text-xs text-text-muted">
          <span className="w-3 h-3 rounded bg-yellow-100 inline-block" />Event
        </span>
        <span className="flex items-center gap-1.5 text-xs text-text-muted opacity-50">
          <span className="w-3 h-3 rounded bg-pink-100 inline-block" />Assignment (future)
        </span>
      </div>
    </div>
  );
}
