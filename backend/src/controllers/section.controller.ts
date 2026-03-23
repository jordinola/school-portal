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
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid section id' }); return; }
    const data = await sectionService.findById(id);
    if (!data) { res.status(404).json({ message: 'Section not found' }); return; }
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function createSection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { gradeLevelId, academicYearId, sectionName } = req.body as sectionService.CreateSectionInput;
    if (!gradeLevelId || !academicYearId || !sectionName?.trim()) {
      res.status(400).json({ error: 'gradeLevelId, academicYearId, and sectionName are required' });
      return;
    }
    const data = await sectionService.create(req.body as sectionService.CreateSectionInput);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateSection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid section id' }); return; }
    const data = await sectionService.update(id, req.body as sectionService.UpdateSectionInput);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function deleteSection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid section id' }); return; }
    await sectionService.remove(id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function getStudents(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid section id' }); return; }
    const data = await sectionService.findStudents(id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function assignStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sectionId = parseInt(req.params['id'] as string, 10);
    if (isNaN(sectionId)) { res.status(400).json({ error: 'Invalid section id' }); return; }
    const { studentId } = req.body as { studentId: number };
    if (studentId == null) { res.status(400).json({ error: 'studentId is required' }); return; }
    const data = await sectionService.assignStudent(sectionId, studentId);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function reassignStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sectionId = parseInt(req.params['id'] as string, 10);
    const studentId = parseInt(req.params['studentId'] as string, 10);
    if (isNaN(sectionId) || isNaN(studentId)) { res.status(400).json({ error: 'Invalid id' }); return; }
    const { newSectionId } = req.body as { newSectionId: number };
    if (newSectionId == null) { res.status(400).json({ error: 'newSectionId is required' }); return; }
    const data = await sectionService.reassignStudent(sectionId, studentId, newSectionId);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function unassignStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sectionId = parseInt(req.params['id'] as string, 10);
    const studentId = parseInt(req.params['studentId'] as string, 10);
    if (isNaN(sectionId) || isNaN(studentId)) { res.status(400).json({ error: 'Invalid id' }); return; }
    await sectionService.unassignStudent(sectionId, studentId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function syncEnrollments(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid section id' }); return; }
    const data = await sectionService.syncEnrollments(id);
    res.json({ data });
  } catch (error: unknown) { next(error); }
}
