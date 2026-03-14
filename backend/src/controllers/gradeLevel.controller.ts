import { Request, Response, NextFunction } from 'express';
import * as gradeLevelService from '../services/gradeLevel.service';

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const schoolLevelId = req.query['schoolLevelId'] ? parseInt(req.query['schoolLevelId'] as string, 10) : undefined;
    const data = await gradeLevelService.findAll({ schoolLevelId });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await gradeLevelService.findById(id);
    if (!data) { res.status(404).json({ message: 'Grade level not found' }); return; }
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
