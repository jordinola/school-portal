import { prisma } from '../lib/prisma';

const userSelect = {
  userId: true,
  firstName: true,
  lastName: true,
  email: true,
  profilePictureUrl: true,
};

export async function getConversation(
  userId1: number,
  userId2: number,
  page = 1,
  limit = 30,
) {
  const skip = (page - 1) * limit;

  const [data, total] = await Promise.all([
    prisma.message.findMany({
      where: {
        OR: [
          { senderId: userId1, recipientId: userId2 },
          { senderId: userId2, recipientId: userId1 },
        ],
      },
      skip,
      take: limit,
      orderBy: { sentAt: 'asc' },
      include: {
        sender: { select: userSelect },
        recipient: { select: userSelect },
      },
    }),
    prisma.message.count({
      where: {
        OR: [
          { senderId: userId1, recipientId: userId2 },
          { senderId: userId2, recipientId: userId1 },
        ],
      },
    }),
  ]);

  return { data, total, page, limit, hasMore: skip + data.length < total };
}

export async function getInbox(userId: number) {
  // Find the most recent message for each unique conversation partner
  const messages = await prisma.message.findMany({
    where: {
      OR: [{ senderId: userId }, { recipientId: userId }],
    },
    orderBy: { sentAt: 'desc' },
    include: {
      sender: { select: userSelect },
      recipient: { select: userSelect },
    },
  });

  // Deduplicate: keep only the latest message per conversation partner
  const seen = new Set<number>();
  const inbox: typeof messages = [];

  for (const msg of messages) {
    const partnerId = msg.senderId === userId ? msg.recipientId : msg.senderId;
    if (!seen.has(partnerId)) {
      seen.add(partnerId);
      inbox.push(msg);
    }
  }

  return inbox;
}

export async function send(
  senderId: number,
  recipientId: number,
  content: string,
  subject?: string,
  parentMessageId?: number,
) {
  return prisma.message.create({
    data: {
      senderId,
      recipientId,
      content,
      subject,
      parentMessageId,
    },
    include: {
      sender: { select: userSelect },
      recipient: { select: userSelect },
    },
  });
}

export async function markRead(messageId: number, userId: number) {
  const message = await prisma.message.findUnique({ where: { messageId } });
  if (!message) throw new Error('Message not found');
  if (message.recipientId !== userId) throw new Error('Forbidden');

  return prisma.message.update({
    where: { messageId },
    data: { isRead: true },
  });
}

export async function getUnreadCount(userId: number) {
  const count = await prisma.message.count({
    where: { recipientId: userId, isRead: false },
  });
  return { count };
}
