import { Request, Response, NextFunction } from 'express';
import * as academicYearService from '../services/academicYear.service';

export async function getAll(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const years = await academicYearService.findAll();
    res.json({ data: years });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getCurrent(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const year = await academicYearService.findCurrent();
    if (!year) {
      res.status(404).json({ error: 'No current academic year found' });
      return;
    }
    res.json({ data: year });
  } catch (error: unknown) {
    next(error);
  }
}

export async function createAcademicYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const year = await academicYearService.create(
      req.body as academicYearService.CreateAcademicYearInput,
    );
    res.status(201).json({ data: year });
  } catch (error: unknown) {
    next(error);
  }
}

export async function updateAcademicYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const year = await academicYearService.update(
      id,
      req.body as academicYearService.UpdateAcademicYearInput,
    );
    res.json({ data: year });
  } catch (error: unknown) {
    next(error);
  }
}
