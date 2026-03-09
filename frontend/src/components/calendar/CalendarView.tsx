'use client';

import { useState, useMemo } from 'react';
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameMonth,
  isSameDay,
  parseISO,
  addMonths,
  subMonths,
  isToday,
} from 'date-fns';
import type { CalendarEvent, EventType } from '@/types/calendar';
import { EventCard } from './EventCard';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const EVENT_TYPE_DOT: Record<EventType | 'default', string> = {
  Holiday: 'bg-red-500',
  Exam: 'bg-purple-500',
  Assignment: 'bg-blue-500',
  Meeting: 'bg-green-500',
  Other: 'bg-gray-400',
  default: 'bg-gray-400',
};

function getDotColor(type?: string): string {
  if (!type) return EVENT_TYPE_DOT.default;
  return EVENT_TYPE_DOT[type as EventType] ?? EVENT_TYPE_DOT.default;
}

function isoDateToDay(iso: string): string {
  // Returns 'yyyy-MM-dd' string matching format(date, 'yyyy-MM-dd')
  return iso.slice(0, 10);
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface CalendarViewProps {
  events: CalendarEvent[];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CalendarView({ events }: CalendarViewProps) {
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);

  // Build a map: 'yyyy-MM-dd' -> CalendarEvent[]
  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of events) {
      const dayKey = isoDateToDay(event.startDate);
      if (!map.has(dayKey)) map.set(dayKey, []);
      map.get(dayKey)!.push(event);
    }
    return map;
  }, [events]);

  // Build the full 6-row grid: days from prev/next months fill the grid
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 }); // Sunday
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
    return eachDayOfInterval({ start: gridStart, end: gridEnd });
  }, [currentMonth]);

  const selectedDayEvents = useMemo(() => {
    if (!selectedDay) return [];
    const dayKey = format(selectedDay, 'yyyy-MM-dd');
    return eventsByDay.get(dayKey) ?? [];
  }, [selectedDay, eventsByDay]);

  const handlePrevMonth = () => setCurrentMonth((d) => subMonths(d, 1));
  const handleNextMonth = () => setCurrentMonth((d) => addMonths(d, 1));
  const handleToday = () => {
    setCurrentMonth(new Date());
    setSelectedDay(new Date());
  };

  const handleDayClick = (day: Date) => {
    if (isSameDay(day, selectedDay ?? new Date('invalid'))) {
      setSelectedDay(null); // deselect
    } else {
      setSelectedDay(day);
    }
  };

  return (
    <div className="space-y-4">
      {/* ------------------------------------------------------------------ */}
      {/* Month navigation header                                             */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex items-center justify-between bg-white rounded-xl border border-gray-100 shadow-sm px-5 py-3">
        <button
          type="button"
          onClick={handlePrevMonth}
          className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition-colors"
          aria-label="Previous month"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold text-gray-900">
            {format(currentMonth, 'MMMM yyyy')}
          </h2>
          <button
            type="button"
            onClick={handleToday}
            className="text-xs font-medium px-2.5 py-1 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
          >
            Today
          </button>
        </div>

        <button
          type="button"
          onClick={handleNextMonth}
          className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition-colors"
          aria-label="Next month"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Calendar grid                                                       */}
      {/* ------------------------------------------------------------------ */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {/* Day of week headers */}
        <div className="grid grid-cols-7 border-b border-gray-100">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div
              key={day}
              className="py-2 text-center text-xs font-semibold text-gray-500 uppercase tracking-wide"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7">
          {calendarDays.map((day) => {
            const dayKey = format(day, 'yyyy-MM-dd');
            const dayEvents = eventsByDay.get(dayKey) ?? [];
            const isCurrentMonth = isSameMonth(day, currentMonth);
            const isTodayDate = isToday(day);
            const isSelected = selectedDay ? isSameDay(day, selectedDay) : false;

            return (
              <button
                key={dayKey}
                type="button"
                onClick={() => handleDayClick(day)}
                className={[
                  'relative min-h-[72px] p-2 text-left border-b border-r border-gray-50 transition-colors',
                  isCurrentMonth ? 'hover:bg-blue-50' : 'bg-gray-50/40 hover:bg-gray-100/60',
                  isSelected ? 'bg-blue-50 ring-2 ring-inset ring-blue-400' : '',
                ].join(' ')}
              >
                {/* Day number */}
                <span
                  className={[
                    'inline-flex h-6 w-6 items-center justify-center rounded-full text-sm font-medium',
                    isTodayDate
                      ? 'bg-blue-600 text-white'
                      : isCurrentMonth
                        ? 'text-gray-900'
                        : 'text-gray-300',
                  ].join(' ')}
                >
                  {format(day, 'd')}
                </span>

                {/* Event dots (max 3 shown) */}
                {dayEvents.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-0.5">
                    {dayEvents.slice(0, 3).map((evt) => (
                      <span
                        key={evt.eventId}
                        className={`h-1.5 w-1.5 rounded-full shrink-0 ${getDotColor(evt.type)}`}
                        title={evt.title}
                      />
                    ))}
                    {dayEvents.length > 3 && (
                      <span className="text-[10px] text-gray-400 leading-none">
                        +{dayEvents.length - 3}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Selected day events panel                                           */}
      {/* ------------------------------------------------------------------ */}
      {selectedDay && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-gray-900">
              Events on {format(selectedDay, 'EEEE, MMMM d, yyyy')}
            </h3>
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="text-gray-400 hover:text-gray-600 transition-colors"
              aria-label="Close day panel"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {selectedDayEvents.length > 0 ? (
            <div className="space-y-3">
              {selectedDayEvents.map((event) => (
                <EventCard key={event.eventId} event={event} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400 py-4 text-center">
              No events on this day.
            </p>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Legend                                                              */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
        {(
          [
            ['Holiday', 'bg-red-500'],
            ['Exam', 'bg-purple-500'],
            ['Assignment', 'bg-blue-500'],
            ['Meeting', 'bg-green-500'],
            ['Other', 'bg-gray-400'],
          ] as [string, string][]
        ).map(([label, dot]) => (
          <span key={label} className="flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
