/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import * as calendarEventService from '../services/calendarEvent.service';

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = req.query['page'] ? parseInt(req.query['page'] as string, 10) : undefined;
    const limit = req.query['limit'] ? parseInt(req.query['limit'] as string, 10) : undefined;
    const startDate = req.query['startDate'] as string | undefined;
    const endDate = req.query['endDate'] as string | undefined;
    const type = req.query['type'] as string | undefined;

    const result = await calendarEventService.findAll({ page, limit, startDate, endDate, type });
    res.json(result);
  } catch (error: unknown) {
    next(error);
  }
}

export async function getUpcoming(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const limit = req.query['limit'] ? parseInt(req.query['limit'] as string, 10) : undefined;
    const events = await calendarEventService.getUpcoming(limit);
    res.json({ data: events });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const event = await calendarEventService.findById(id);
    res.json({ data: event });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Event not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const createdByUserId = req.user!.userId;
    const event = await calendarEventService.create({
      ...(req.body as Omit<calendarEventService.CreateEventInput, 'createdByUserId'>),
      createdByUserId,
    });
    res.status(201).json({ data: event });
  } catch (error: unknown) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const event = await calendarEventService.update(
      id,
      req.body as calendarEventService.UpdateEventInput,
    );
    res.json({ data: event });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Event not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    await calendarEventService.remove(id);
    res.json({ message: 'Event deleted' });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Event not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}
