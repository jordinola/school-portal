import { prisma } from '../lib/prisma';
import { AnnouncementTarget, AnnouncementPriority } from '@prisma/client';

export interface AnnouncementFilters {
  page?: number;
  limit?: number;
  targetRole?: string;
  classId?: number;
  authorId?: number;
}

export interface CreateAnnouncementInput {
  title: string;
  content: string;
  targetAudience?: AnnouncementTarget;
  targetClassId?: number;
  authorId: number;
  priority?: AnnouncementPriority;
  isPublished?: boolean;
  publishDate?: string;
  expiresAt?: string;
}

export type UpdateAnnouncementInput = Partial<CreateAnnouncementInput>;

const authorSelect = {
  userId: true,
  firstName: true,
  lastName: true,
  email: true,
  profilePictureUrl: true,
};

export async function findAll(filters: AnnouncementFilters = {}) {
  const { page = 1, limit = 20, targetRole, classId, authorId } = filters;
  const skip = (page - 1) * limit;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {};

  if (authorId) where.authorId = authorId;

  if (targetRole) {
    where.targetAudience = targetRole as AnnouncementTarget;
  }

  if (classId) {
    where.targetClassId = classId;
  }

  const [data, total] = await Promise.all([
    prisma.announcement.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        author: { select: authorSelect },
        targetClass: { select: { classId: true, className: true, section: true } },
      },
    }),
    prisma.announcement.count({ where }),
  ]);

  return { data, total, page, limit, hasMore: skip + data.length < total };
}

export async function findById(id: number) {
  const announcement = await prisma.announcement.findUnique({
    where: { announcementId: id },
    include: {
      author: { select: authorSelect },
      targetClass: { select: { classId: true, className: true, section: true } },
    },
  });

  if (!announcement) throw new Error('Announcement not found');
  return announcement;
}

export async function create(data: CreateAnnouncementInput) {
  return prisma.announcement.create({
    data: {
      title: data.title,
      content: data.content,
      authorId: data.authorId,
      targetAudience: data.targetAudience ?? 'All',
      targetClassId: data.targetClassId,
      priority: data.priority ?? 'Medium',
      isPublished: data.isPublished ?? false,
      publishDate: data.publishDate ? new Date(data.publishDate) : undefined,
      expiryDate: data.expiresAt ? new Date(data.expiresAt) : undefined,
    },
    include: {
      author: { select: authorSelect },
      targetClass: { select: { classId: true, className: true, section: true } },
    },
  });
}

export async function update(id: number, data: UpdateAnnouncementInput) {
  const existing = await prisma.announcement.findUnique({ where: { announcementId: id } });
  if (!existing) throw new Error('Announcement not found');

  return prisma.announcement.update({
    where: { announcementId: id },
    data: {
      title: data.title,
      content: data.content,
      targetAudience: data.targetAudience,
      targetClassId: data.targetClassId,
      priority: data.priority,
      isPublished: data.isPublished,
      publishDate: data.publishDate ? new Date(data.publishDate) : undefined,
      expiryDate: data.expiresAt ? new Date(data.expiresAt) : undefined,
    },
    include: {
      author: { select: authorSelect },
      targetClass: { select: { classId: true, className: true, section: true } },
    },
  });
}

// Soft delete: unpublish the announcement
export async function remove(id: number) {
  const existing = await prisma.announcement.findUnique({ where: { announcementId: id } });
  if (!existing) throw new Error('Announcement not found');

  await prisma.announcement.update({
    where: { announcementId: id },
    data: { isPublished: false },
  });
}

// Get active announcements relevant to a specific user based on their roles and enrolled class IDs
export async function getActiveForUser(
  userId: number,
  roles: string[],
  classIds: number[],
) {
  const now = new Date();

  const targetAudiences: AnnouncementTarget[] = ['All'];

  // Map role names to audience targets
  const roleToAudience: Record<string, AnnouncementTarget> = {
    Student: 'Students',
    Teacher: 'Teachers',
    Parent: 'Parents',
    Staff: 'Staff',
  };

  for (const role of roles) {
    const audience = roleToAudience[role];
    if (audience) targetAudiences.push(audience);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {
    isPublished: true,
    OR: [
      // Global or role-targeted announcements
      {
        targetAudience: { in: targetAudiences },
        targetClassId: null,
        OR: [{ expiryDate: null }, { expiryDate: { gt: now } }],
      },
      // Class-targeted announcements for classes the user belongs to
      ...(classIds.length > 0
        ? [
            {
              targetAudience: 'Class' as AnnouncementTarget,
              targetClassId: { in: classIds },
              OR: [{ expiryDate: null }, { expiryDate: { gt: now } }],
            },
          ]
        : []),
    ],
  };

  // Suppress unused variable warning — userId may be used for future personalization
  void userId;

  return prisma.announcement.findMany({
    where,
    orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
    include: {
      author: { select: authorSelect },
      targetClass: { select: { classId: true, className: true, section: true } },
    },
  });
}
