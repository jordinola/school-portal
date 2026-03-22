import { Request, Response, NextFunction } from 'express';
import * as slotService from '../services/scheduleSlot.service';

export async function getSectionSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sectionId = parseInt(req.params['id'] as string, 10);
    const termId = parseInt(req.query['termId'] as string, 10);
    if (!termId) { res.status(400).json({ message: 'termId query param required' }); return; }
    const data = await slotService.findBySection(sectionId, termId);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function createSlot(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const data = await slotService.createSlot(classId, req.body as slotService.CreateSlotInput);
    res.status(201).json({ data });
  } catch (err: unknown) {
    const e = err as { statusCode?: number; conflictError?: string; detail?: Record<string, unknown>; message?: string };
    if (e.statusCode === 422 && e.conflictError) {
      res.status(422).json({ error: e.conflictError, message: e.message, detail: e.detail ?? {} });
      return;
    }
    next(err);
  }
}

export async function updateSlot(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const slotId = parseInt(req.params['slotId'] as string, 10);
    const data = await slotService.updateSlot(classId, slotId, req.body as slotService.UpdateSlotInput);
    res.json({ data });
  } catch (err: unknown) {
    const e = err as { statusCode?: number; conflictError?: string; detail?: Record<string, unknown>; message?: string };
    if (e.statusCode === 422 && e.conflictError) {
      res.status(422).json({ error: e.conflictError, message: e.message, detail: e.detail ?? {} });
      return;
    }
    next(err);
  }
}

export async function deleteSlot(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const slotId = parseInt(req.params['slotId'] as string, 10);
    await slotService.deleteSlot(classId, slotId);
    res.status(204).send();
  } catch (err) { next(err); }
}
