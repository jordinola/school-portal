export interface Announcement {
  announcementId: number;
  title: string;
  content: string;
  targetRole?: string;
  classId?: number;
  expiresAt?: string;
  createdAt: string;
  author?: { userId: number; firstName: string; lastName: string };
  class?: { classId: number; className: string };
}
