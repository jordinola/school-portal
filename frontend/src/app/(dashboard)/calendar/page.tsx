'use client';

import { useCallback, useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useTranslation } from 'react-i18next';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { CalendarView } from '@/components/calendar/CalendarView';
import { EventCard } from '@/components/calendar/EventCard';
import { Alert } from '@/components/ui/Alert';
import { EmptyState } from '@/components/common/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import type {
  CalendarEvent,
  CalendarEventListResponse,
  UpcomingEventsResponse,
  CreateEventFormValues,
  EventType,
} from '@/types/calendar';

// ---------------------------------------------------------------------------
// Validation schema
// ---------------------------------------------------------------------------

const EVENT_TYPES: EventType[] = ['Holiday', 'Exam', 'Assignment', 'Meeting', 'Other'];

const eventSchema = yup.object({
  title: yup.string().required('Title is required').max(200, 'Max 200 characters'),
  description: yup.string().optional(),
  startDate: yup.string().required('Start date is required'),
  endDate: yup.string().optional(),
  type: yup
    .mixed<EventType>()
    .oneOf(EVENT_TYPES, 'Invalid type')
    .required('Type is required'),
  location: yup.string().optional(),
  allDay: yup.boolean().optional(),
});

// ---------------------------------------------------------------------------
// New Event Modal
// ---------------------------------------------------------------------------

interface NewEventModalProps {
  onClose: () => void;
  onCreated: () => void;
}

function NewEventModal({ onClose, onCreated }: NewEventModalProps) {
  const { t } = useTranslation('calendar');
  const { t: tCommon } = useTranslation('common');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateEventFormValues>({
    resolver: yupResolver(eventSchema) as unknown as Resolver<CreateEventFormValues>,
    defaultValues: { type: 'Other', allDay: false },
  });

  const onSubmit = async (values: CreateEventFormValues) => {
    setSubmitError(null);
    try {
      await apiClient.post('/api/calendar', {
        title: values.title,
        description: values.description || undefined,
        startDate: values.startDate,
        endDate: values.endDate || undefined,
        type: values.type,
        location: values.location || undefined,
        allDay: values.allDay ?? false,
      });
      onCreated();
    } catch {
      setSubmitError(t('createError'));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <div className="w-full max-w-lg bg-bg-surface rounded-2xl shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 id="event-modal-title" className="text-lg font-semibold text-text-primary">
            {t('addNewEvent')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-text-muted hover:bg-bg-subtle hover:text-text-secondary transition-colors"
            aria-label="Close modal"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="px-6 py-5 space-y-4">
          {submitError && <Alert variant="error" message={submitError} />}

          {/* Title */}
          <div>
            <label htmlFor="evt-title" className="block text-sm font-medium text-text-secondary mb-1">
              {t('eventTitle')} <span className="text-red-500">*</span>
            </label>
            <input
              id="evt-title"
              type="text"
              {...register('title')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-text-primary placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="Event title"
            />
            {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>}
          </div>

          {/* Type */}
          <div>
            <label htmlFor="evt-type" className="block text-sm font-medium text-text-secondary mb-1">
              {t('eventType')} <span className="text-red-500">*</span>
            </label>
            <select
              id="evt-type"
              {...register('type')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-text-primary bg-bg-surface focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {EVENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`types.${type}`)}
                </option>
              ))}
            </select>
            {errors.type && <p className="mt-1 text-xs text-red-600">{errors.type.message}</p>}
          </div>

          {/* Start Date */}
          <div>
            <label htmlFor="evt-startDate" className="block text-sm font-medium text-text-secondary mb-1">
              {t('startDate')} <span className="text-red-500">*</span>
            </label>
            <input
              id="evt-startDate"
              type="datetime-local"
              {...register('startDate')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-text-primary focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            {errors.startDate && (
              <p className="mt-1 text-xs text-red-600">{errors.startDate.message}</p>
            )}
          </div>

          {/* End Date */}
          <div>
            <label htmlFor="evt-endDate" className="block text-sm font-medium text-text-secondary mb-1">
              {t('endDateOptional')}{' '}
              <span className="text-xs font-normal text-text-muted">({tCommon('optional')})</span>
            </label>
            <input
              id="evt-endDate"
              type="datetime-local"
              {...register('endDate')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-text-primary focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* All Day toggle */}
          <div className="flex items-center gap-2">
            <input
              id="evt-allDay"
              type="checkbox"
              {...register('allDay')}
              className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="evt-allDay" className="text-sm text-text-secondary">
              {t('allDay')}
            </label>
          </div>

          {/* Location */}
          <div>
            <label htmlFor="evt-location" className="block text-sm font-medium text-text-secondary mb-1">
              {t('locationOptional')}{' '}
              <span className="text-xs font-normal text-text-muted">({tCommon('optional')})</span>
            </label>
            <input
              id="evt-location"
              type="text"
              {...register('location')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-text-primary placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="Room 101, Online, etc."
            />
          </div>

          {/* Description */}
          <div>
            <label htmlFor="evt-description" className="block text-sm font-medium text-text-secondary mb-1">
              {t('descriptionOptional')}{' '}
              <span className="text-xs font-normal text-text-muted">({tCommon('optional')})</span>
            </label>
            <textarea
              id="evt-description"
              rows={3}
              {...register('description')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-text-primary placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
              placeholder="Additional details…"
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors"
            >
              {tCommon('cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            >
              {isSubmitting ? t('saving') : t('addEvent2')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function CalendarPage() {
  const { t } = useTranslation('calendar');
  const { user } = useAuthStore();
  const canCreate =
    user?.roles?.some((r) => ['Administrator', 'Teacher'].includes(r)) ?? false;

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<CalendarEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  // Current view month for the calendar — fetch events for that month
  const [viewMonth] = useState<Date>(new Date());

  const fetchEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const start = format(startOfMonth(viewMonth), "yyyy-MM-dd'T'00:00:00");
      const end = format(endOfMonth(viewMonth), "yyyy-MM-dd'T'23:59:59");

      const [eventsRes, upcomingRes] = await Promise.all([
        apiClient.get<CalendarEventListResponse>('/api/calendar', {
          params: { startDate: start, endDate: end, limit: 100 },
        }),
        apiClient.get<UpcomingEventsResponse>('/api/calendar/upcoming', {
          params: { limit: 5 },
        }),
      ]);

      // Normalize API response to CalendarEvent shape
      // Backend returns eventType/isAllDay fields — map to type/allDay
      const normalize = (raw: unknown): CalendarEvent => {
        const r = raw as Record<string, unknown>;
        return {
          eventId: r['eventId'] as number,
          title: r['title'] as string,
          description: r['description'] as string | undefined,
          startDate: r['startDate'] as string,
          endDate: r['endDate'] as string | undefined,
          allDay: (r['isAllDay'] ?? r['allDay']) as boolean | undefined,
          type: (r['eventType'] ?? r['type']) as EventType | undefined,
          location: r['location'] as string | undefined,
          createdBy: r['creator'] as CalendarEvent['createdBy'] | undefined,
        };
      };

      setEvents((eventsRes.data.data ?? []).map(normalize));
      setUpcomingEvents((upcomingRes.data.data ?? []).map(normalize));
    } catch {
      setError(t('loadError'));
    } finally {
      setIsLoading(false);
    }
  }, [viewMonth, t]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleCreated = () => {
    setShowModal(false);
    fetchEvents();
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
          >
            {t('addEvent')}
          </button>
        )}
      </div>

      {/* Error */}
      {error && <Alert variant="error" message={error} />}

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-16">
          <Spinner />
        </div>
      )}

      {/* Content */}
      {!isLoading && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
          {/* Calendar grid */}
          <CalendarView events={events} />

          {/* Sidebar: Upcoming Events */}
          <aside className="space-y-4">
            <h2 className="text-base font-semibold text-text-primary">{t('upcomingEvents')}</h2>

            {upcomingEvents.length > 0 ? (
              <div className="space-y-3">
                {upcomingEvents.map((event) => (
                  <EventCard key={event.eventId} event={event} />
                ))}
              </div>
            ) : (
              <EmptyState
                title={t('noUpcomingEvents')}
                description={t('noUpcomingDesc')}
              />
            )}
          </aside>
        </div>
      )}

      {/* New Event Modal */}
      {showModal && (
        <NewEventModal onClose={() => setShowModal(false)} onCreated={handleCreated} />
      )}
    </div>
  );
}
