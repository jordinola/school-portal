/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import * as service from '../services/classMaterial.service';

function getUser(req: Request) {
  if (!req.user) throw new Error('Unauthenticated');
  return req.user;
}

export async function listMaterials(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    if (isNaN(classId)) { res.status(400).json({ message: 'Invalid classId' }); return; }
    const data = await service.listMaterials(classId);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function createMaterial(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    if (isNaN(classId)) { res.status(400).json({ message: 'Invalid classId' }); return; }
    const { name } = req.body as { name: unknown };
    const data = await service.createMaterial(classId, typeof name === 'string' ? name : '');
    res.status(201).json({ data });
  } catch (err) { next(err); }
}

export async function deleteMaterial(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    if (isNaN(classId)) { res.status(400).json({ message: 'Invalid classId' }); return; }
    const materialId = parseInt(req.params['materialId'] as string, 10);
    if (isNaN(materialId)) { res.status(400).json({ message: 'Invalid materialId' }); return; }
    await service.deleteMaterial(materialId, classId);
    res.json({ message: 'Deleted' });
  } catch (err) { next(err); }
}

export async function getDeliveryGrid(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    if (isNaN(classId)) { res.status(400).json({ message: 'Invalid classId' }); return; }
    const data = await service.getDeliveryGrid(classId);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function bulkUpsertDeliveries(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    if (isNaN(classId)) { res.status(400).json({ message: 'Invalid classId' }); return; }
    const user = getUser(req);
    const { updates } = req.body as {
      updates: Array<{ classMaterialId: number; enrollmentId: number; status: string }>;
    };
    const VALID_STATUSES = new Set(['Pending', 'PartiallyDelivered', 'Delivered']);
    const validUpdates = (updates ?? []).filter(
      (u) => typeof u.classMaterialId === 'number' && typeof u.enrollmentId === 'number' && VALID_STATUSES.has(u.status)
    );
    const data = await service.bulkUpsertDeliveries(classId, validUpdates, user.userId);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function getMyStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    if (isNaN(classId)) { res.status(400).json({ message: 'Invalid classId' }); return; }
    const user = getUser(req);
    const data = await service.getMyStatus(classId, user.userId);
    res.json({ data });
  } catch (err) { next(err); }
}
