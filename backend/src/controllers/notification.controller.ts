/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import * as notificationService from '../services/notification.service';

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.userId;
    const page = req.query['page'] ? parseInt(req.query['page'] as string, 10) : undefined;
    const limit = req.query['limit'] ? parseInt(req.query['limit'] as string, 10) : undefined;

    const result = await notificationService.getForUser(userId, page, limit);
    res.json(result);
  } catch (error: unknown) {
    next(error);
  }
}

export async function getUnreadCount(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const result = await notificationService.getUnreadCount(userId);
    res.json(result);
  } catch (error: unknown) {
    next(error);
  }
}

export async function markRead(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.userId;
    const notificationId = parseInt(req.params['id'] as string, 10);

    const notification = await notificationService.markRead(notificationId, userId);
    res.json({ data: notification });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Notification not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof Error && error.message === 'Forbidden') {
      res.status(403).json({ error: 'You can only mark your own notifications as read' });
      return;
    }
    next(error);
  }
}

export async function markAllRead(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.userId;
    await notificationService.markAllRead(userId);
    res.json({ message: 'All notifications marked as read' });
  } catch (error: unknown) {
    next(error);
  }
}
