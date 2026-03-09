import { prisma } from '../lib/prisma';
import { NotificationType } from '@prisma/client';
import { getIO } from '../socket';

export interface CreateNotificationInput {
  userId: number;
  title: string;
  message: string;
  type?: NotificationType;
  link?: string;
}

export async function getForUser(userId: number, page = 1, limit = 20) {
  const skip = (page - 1) * limit;

  const [data, total] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.notification.count({ where: { userId } }),
  ]);

  return { data, total, page, limit, hasMore: skip + data.length < total };
}

export async function getUnreadCount(userId: number) {
  const count = await prisma.notification.count({
    where: { userId, isRead: false },
  });
  return { count };
}

export async function create(data: CreateNotificationInput) {
  const saved = await prisma.notification.create({
    data: {
      userId: data.userId,
      title: data.title,
      message: data.message,
      notificationType: data.type ?? 'System',
      link: data.link,
    },
  });

  try {
    const io = getIO();
    io.to(`user:${data.userId}`).emit('notification:new', saved);
  } catch {
    // Socket not initialized in test environment, ignore
  }

  return saved;
}

export async function markRead(notificationId: number, userId: number) {
  const notification = await prisma.notification.findUnique({ where: { notificationId } });
  if (!notification) throw new Error('Notification not found');
  if (notification.userId !== userId) throw new Error('Forbidden');

  return prisma.notification.update({
    where: { notificationId },
    data: { isRead: true },
  });
}

export async function markAllRead(userId: number) {
  await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });
}

export async function createBulk(
  userIds: number[],
  data: Omit<CreateNotificationInput, 'userId'>,
) {
  await prisma.notification.createMany({
    data: userIds.map((userId) => ({
      userId,
      title: data.title,
      message: data.message,
      notificationType: data.type ?? 'System',
      link: data.link,
    })),
  });

  // Emit real-time notification to each user's personal room
  try {
    const io = getIO();
    for (const userId of userIds) {
      io.to(`user:${userId}`).emit('notification:new', {
        userId,
        title: data.title,
        message: data.message,
        notificationType: data.type ?? 'System',
        link: data.link,
      });
    }
  } catch {
    // Socket not initialized in test environment, ignore
  }
}
