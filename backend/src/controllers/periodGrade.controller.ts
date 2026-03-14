import { Request, Response, NextFunction } from 'express';
import * as periodGradeService from '../services/periodGrade.service';

export async function getByEnrollment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const enrollmentId = parseInt(req.params['enrollmentId'] as string, 10);
    const data = await periodGradeService.findByEnrollment(enrollmentId);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function upsertPeriodGrade(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const enrollmentId = parseInt(req.params['enrollmentId'] as string, 10);
    const body = req.body as Omit<periodGradeService.UpsertPeriodGradeInput, 'enrollmentId'>;
    const data = await periodGradeService.upsert({ ...body, enrollmentId });
    res.status(200).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function deletePeriodGrade(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    await periodGradeService.remove(id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
