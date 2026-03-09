export type EventType = 'Holiday' | 'Exam' | 'Assignment' | 'Meeting' | 'Other';

export interface CalendarEvent {
  eventId: number;
  title: string;
  description?: string;
  startDate: string; // ISO
  endDate?: string;
  allDay?: boolean;
  type?: EventType;
  location?: string;
  createdBy?: { userId: number; firstName: string; lastName: string };
}

export interface CalendarEventListResponse {
  data: CalendarEvent[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface CalendarEventSingleResponse {
  data: CalendarEvent;
}

export interface UpcomingEventsResponse {
  data: CalendarEvent[];
}

export interface CreateEventFormValues {
  title: string;
  description?: string;
  startDate: string;
  endDate?: string;
  type: EventType;
  location?: string;
  allDay?: boolean;
}
