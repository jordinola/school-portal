import { format, parseISO } from 'date-fns';
import type { CalendarEvent, EventType } from '@/types/calendar';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const typeStyles: Record<EventType | 'default', { border: string; badge: string; label: string }> =
  {
    Holiday: {
      border: 'border-l-red-500',
      badge: 'bg-red-100 text-red-700',
      label: 'Holiday',
    },
    Exam: {
      border: 'border-l-purple-500',
      badge: 'bg-purple-100 text-purple-700',
      label: 'Exam',
    },
    Assignment: {
      border: 'border-l-blue-500',
      badge: 'bg-blue-100 text-blue-700',
      label: 'Assignment',
    },
    Meeting: {
      border: 'border-l-green-500',
      badge: 'bg-green-100 text-green-700',
      label: 'Meeting',
    },
    Other: {
      border: 'border-l-gray-400',
      badge: 'bg-gray-100 text-gray-600',
      label: 'Other',
    },
    default: {
      border: 'border-l-gray-400',
      badge: 'bg-gray-100 text-gray-600',
      label: 'Event',
    },
  };

function getTypeStyle(type?: string) {
  if (!type) return typeStyles.default;
  return typeStyles[type as EventType] ?? typeStyles.default;
}

function formatEventDate(startDate: string, endDate?: string, allDay?: boolean): string {
  const start = parseISO(startDate);

  if (allDay) {
    if (!endDate) return format(start, 'MMMM d, yyyy');
    const end = parseISO(endDate);
    if (format(start, 'yyyy-MM-dd') === format(end, 'yyyy-MM-dd')) {
      return format(start, 'MMMM d, yyyy');
    }
    return `${format(start, 'MMM d')} – ${format(end, 'MMM d, yyyy')}`;
  }

  if (!endDate) return format(start, 'MMM d, yyyy, h:mm a');
  const end = parseISO(endDate);
  if (format(start, 'yyyy-MM-dd') === format(end, 'yyyy-MM-dd')) {
    return `${format(start, 'MMM d, yyyy')} · ${format(start, 'h:mm')}–${format(end, 'h:mm a')}`;
  }
  return `${format(start, 'MMM d')} – ${format(end, 'MMM d, yyyy')}`;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface EventCardProps {
  event: CalendarEvent;
}

export function EventCard({ event }: EventCardProps) {
  const style = getTypeStyle(event.type);
  const dateLabel = formatEventDate(event.startDate, event.endDate, event.allDay);
  const creatorName = event.createdBy
    ? `${event.createdBy.firstName} ${event.createdBy.lastName}`
    : null;

  return (
    <article
      className={`bg-bg-surface rounded-xl border border-border-subtle border-l-4 ${style.border} shadow-sm p-4 space-y-2 hover:shadow-md transition-shadow`}
    >
      {/* Header row */}
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-text-primary leading-snug flex-1">{event.title}</h3>
        {event.type && (
          <span className={`shrink-0 text-xs font-medium px-2 py-0.5 rounded-full ${style.badge}`}>
            {style.label}
          </span>
        )}
      </div>

      {/* Date */}
      <p className="text-xs text-text-muted flex items-center gap-1.5">
        <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
        {dateLabel}
      </p>

      {/* Location */}
      {event.location && (
        <p className="text-xs text-text-muted flex items-center gap-1.5">
          <svg
            className="h-3.5 w-3.5 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
            />
          </svg>
          {event.location}
        </p>
      )}

      {/* Description */}
      {event.description && (
        <p className="text-xs text-text-muted leading-relaxed line-clamp-2">{event.description}</p>
      )}

      {/* Creator */}
      {creatorName && (
        <p className="text-xs text-text-muted pt-1 border-t border-border-subtle">By {creatorName}</p>
      )}
    </article>
  );
}
