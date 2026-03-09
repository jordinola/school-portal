export interface Message {
  messageId: number;
  senderId: number;
  receiverId: number;
  content: string;
  sentAt: string;
  readAt?: string;
  sender?: { userId: number; firstName: string; lastName: string };
  receiver?: { userId: number; firstName: string; lastName: string };
}

export interface InboxThread {
  partnerId: number;
  partnerName: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}
