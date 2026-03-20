import { Request, Response, NextFunction } from 'express';
import * as cglService from '../services/courseGradeLevel.service';

export async function listGradeLevels(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const courseId = parseInt(req.params['id'] as string, 10);
    const records = await cglService.listByCourse(courseId);
    res.json({ data: records.map((r) => r.gradeLevel) });
  } catch (err: unknown) {
    next(err);
  }
}

export async function assignGradeLevel(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const courseId = parseInt(req.params['id'] as string, 10);
    const { gradeLevelId } = req.body as { gradeLevelId: number };
    if (!gradeLevelId) {
      res.status(400).json({ error: 'gradeLevelId is required' });
      return;
    }
    const record = await cglService.assign(courseId, gradeLevelId);
    res.status(201).json({ data: record.gradeLevel });
  } catch (err: unknown) {
    next(err);
  }
}

export async function unassignGradeLevel(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const courseId = parseInt(req.params['id'] as string, 10);
    const gradeLevelId = parseInt(req.params['gradeLevelId'] as string, 10);
    await cglService.unassign(courseId, gradeLevelId);
    res.json({ message: 'Grade level removed from course' });
  } catch (err: unknown) {
    next(err);
  }
}
