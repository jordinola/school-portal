/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import * as announcementService from '../services/announcement.service';

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = req.query['page'] ? parseInt(req.query['page'] as string, 10) : undefined;
    const limit = req.query['limit'] ? parseInt(req.query['limit'] as string, 10) : undefined;
    const targetRole = req.query['targetRole'] as string | undefined;
    const classId = req.query['classId']
      ? parseInt(req.query['classId'] as string, 10)
      : undefined;
    const authorId = req.query['authorId']
      ? parseInt(req.query['authorId'] as string, 10)
      : undefined;

    const result = await announcementService.findAll({ page, limit, targetRole, classId, authorId });
    res.json(result);
  } catch (error: unknown) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const announcement = await announcementService.findById(id);
    res.json({ data: announcement });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Announcement not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authorId = req.user!.userId;
    const announcement = await announcementService.create({
      ...(req.body as Omit<announcementService.CreateAnnouncementInput, 'authorId'>),
      authorId,
    });
    res.status(201).json({ data: announcement });
  } catch (error: unknown) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const announcement = await announcementService.update(
      id,
      req.body as announcementService.UpdateAnnouncementInput,
    );
    res.json({ data: announcement });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Announcement not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    await announcementService.remove(id);
    res.json({ message: 'Announcement unpublished' });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Announcement not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function getMyAnnouncements(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = req.user!;

    // Gather classIds for this user if they are a student or teacher
    // We look up enrollments (students) or classes (teachers) from the DB
    let classIds: number[] = [];

    if (user.roles.includes('Student')) {
      const student = await import('../lib/prisma').then(({ prisma }) =>
        prisma.student.findUnique({
          where: { userId: user.userId },
          select: {
            enrollments: {
              where: { status: 'Enrolled' },
              select: { classId: true },
            },
          },
        }),
      );
      classIds = student?.enrollments.map((e) => e.classId) ?? [];
    } else if (user.roles.includes('Teacher')) {
      const teacher = await import('../lib/prisma').then(({ prisma }) =>
        prisma.teacher.findUnique({
          where: { userId: user.userId },
          select: {
            classes: { select: { classId: true } },
          },
        }),
      );
      classIds = teacher?.classes.map((c) => c.classId) ?? [];
    }

    const announcements = await announcementService.getActiveForUser(
      user.userId,
      user.roles,
      classIds,
    );
    res.json({ data: announcements });
  } catch (error: unknown) {
    next(error);
  }
}
