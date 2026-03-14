import { Request, Response, NextFunction } from 'express';
import * as sectionService from '../services/section.service';

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const gradeLevelId = req.query['gradeLevelId'] ? parseInt(req.query['gradeLevelId'] as string, 10) : undefined;
    const academicYearId = req.query['academicYearId'] ? parseInt(req.query['academicYearId'] as string, 10) : undefined;
    const data = await sectionService.findAll({ gradeLevelId, academicYearId });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await sectionService.findById(id);
    if (!data) { res.status(404).json({ message: 'Section not found' }); return; }
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function createSection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await sectionService.create(req.body as sectionService.CreateSectionInput);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateSection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const data = await sectionService.update(id, req.body as sectionService.UpdateSectionInput);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function deleteSection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    await sectionService.remove(id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
