import { Request, Response, NextFunction } from 'express';
import * as schoolLevelService from '../services/schoolLevel.service';

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await schoolLevelService.findAll();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await schoolLevelService.findById(id);
    if (!data) { res.status(404).json({ message: 'School level not found' }); return; }
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateSchoolLevel(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await schoolLevelService.update(id, req.body as schoolLevelService.UpdateSchoolLevelInput);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
