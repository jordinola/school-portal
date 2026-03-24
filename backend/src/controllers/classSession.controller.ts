/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import * as sessionService from '../services/classSession.service';

function getUser(req: Request) {
  if (!req.user) throw new Error('Unauthenticated');
  return req.user;
}

export async function listSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const { startDate, endDate } = req.query as Record<string, string | undefined>;
    const data = await sessionService.listSessions(classId, startDate, endDate, req.user?.userId);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function createSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const user = getUser(req);
    const data = await sessionService.createSession(classId, {
      ...(req.body as sessionService.CreateSessionInput),
      createdBy: user.userId,
    });
    res.status(201).json({ data });
  } catch (err) { next(err); }
}

export async function getSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const sessionId = parseInt(req.params['sessionId'] as string, 10);
    const data = await sessionService.getSession(classId, sessionId);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function updateSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const sessionId = parseInt(req.params['sessionId'] as string, 10);
    const user = getUser(req);
    const data = await sessionService.updateSession(
      classId, sessionId, user.userId,
      req.body as sessionService.UpdateSessionInput
    );
    res.json({ data });
  } catch (err) { next(err); }
}

export async function getSessionAttendance(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const sessionId = parseInt(req.params['sessionId'] as string, 10);
    const data = await sessionService.getSessionAttendance(classId, sessionId);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function bulkUpsertAttendance(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const sessionId = parseInt(req.params['sessionId'] as string, 10);
    const user = getUser(req);
    const { records } = req.body as { records: Array<{ enrollmentId: number; status: string }> };
    const data = await sessionService.bulkUpsertAttendance(classId, sessionId, user.userId, records);
    res.json({ data });
  } catch (err) { next(err); }
}
