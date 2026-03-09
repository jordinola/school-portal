import { prisma } from '../lib/prisma';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface EventFilters {
  startDate?: string;
  endDate?: string;
  type?: string;
  page?: number;
  limit?: number;
}

export interface CreateEventInput {
  title: string;
  description?: string;
  startDate: string;
  endDate?: string;
  allDay?: boolean;
  type?: string;
  location?: string;
  createdByUserId: number;
}

export type UpdateEventInput = Partial<CreateEventInput>;

const creatorSelect = {
  userId: true,
  firstName: true,
  lastName: true,
};

// ---------------------------------------------------------------------------
// Service functions
// ---------------------------------------------------------------------------

export async function findAll(filters: EventFilters = {}) {
  const { page = 1, limit = 20, startDate, endDate, type } = filters;
  const skip = (page - 1) * limit;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {};

  if (type) {
    where.eventType = type;
  }

  if (startDate || endDate) {
    where.startDate = {};
    if (startDate) where.startDate.gte = new Date(startDate);
    if (endDate) where.startDate.lte = new Date(endDate);
  }

  const [data, total] = await Promise.all([
    prisma.event.findMany({
      where,
      skip,
      take: limit,
      orderBy: { startDate: 'asc' },
      include: {
        creator: { select: creatorSelect },
      },
    }),
    prisma.event.count({ where }),
  ]);

  return { data, total, page, limit, hasMore: skip + data.length < total };
}

export async function findById(id: number) {
  const event = await prisma.event.findUnique({
    where: { eventId: id },
    include: {
      creator: { select: creatorSelect },
    },
  });

  if (!event) throw new Error('Event not found');
  return event;
}

export async function create(data: CreateEventInput) {
  return prisma.event.create({
    data: {
      title: data.title,
      description: data.description,
      eventType: data.type,
      startDate: new Date(data.startDate),
      endDate: data.endDate ? new Date(data.endDate) : new Date(data.startDate),
      location: data.location,
      isAllDay: data.allDay ?? false,
      createdBy: data.createdByUserId,
    },
    include: {
      creator: { select: creatorSelect },
    },
  });
}

export async function update(id: number, data: UpdateEventInput) {
  const existing = await prisma.event.findUnique({ where: { eventId: id } });
  if (!existing) throw new Error('Event not found');

  return prisma.event.update({
    where: { eventId: id },
    data: {
      title: data.title,
      description: data.description,
      eventType: data.type,
      startDate: data.startDate ? new Date(data.startDate) : undefined,
      endDate: data.endDate ? new Date(data.endDate) : undefined,
      location: data.location,
      isAllDay: data.allDay,
    },
    include: {
      creator: { select: creatorSelect },
    },
  });
}

export async function remove(id: number) {
  const existing = await prisma.event.findUnique({ where: { eventId: id } });
  if (!existing) throw new Error('Event not found');

  await prisma.event.delete({ where: { eventId: id } });
}

export async function getUpcoming(limit = 5) {
  const now = new Date();

  return prisma.event.findMany({
    where: {
      startDate: { gte: now },
    },
    take: limit,
    orderBy: { startDate: 'asc' },
    include: {
      creator: { select: creatorSelect },
    },
  });
}
