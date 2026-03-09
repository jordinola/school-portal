/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import * as messageService from '../services/message.service';

export async function getInbox(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.userId;
    const inbox = await messageService.getInbox(userId);
    res.json({ data: inbox });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getConversation(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const partnerId = parseInt(req.params['userId'] as string, 10);
    const page = req.query['page'] ? parseInt(req.query['page'] as string, 10) : undefined;
    const limit = req.query['limit'] ? parseInt(req.query['limit'] as string, 10) : undefined;

    const result = await messageService.getConversation(userId, partnerId, page, limit);
    res.json(result);
  } catch (error: unknown) {
    next(error);
  }
}

export async function send(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const senderId = req.user!.userId;
    const { recipientId, content, subject, parentMessageId } = req.body as {
      recipientId: number;
      content: string;
      subject?: string;
      parentMessageId?: number;
    };

    const message = await messageService.send(senderId, recipientId, content, subject, parentMessageId);
    res.status(201).json({ data: message });
  } catch (error: unknown) {
    next(error);
  }
}

export async function markRead(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.userId;
    const messageId = parseInt(req.params['messageId'] as string, 10);

    const message = await messageService.markRead(messageId, userId);
    res.json({ data: message });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Message not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof Error && error.message === 'Forbidden') {
      res.status(403).json({ error: 'You can only mark your own received messages as read' });
      return;
    }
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
    const result = await messageService.getUnreadCount(userId);
    res.json(result);
  } catch (error: unknown) {
    next(error);
  }
}
