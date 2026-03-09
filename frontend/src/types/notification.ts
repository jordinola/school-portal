export interface Notification {
  notificationId: number;
  userId: number;
  title: string;
  message: string;
  type?: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}
