import { Request, Response, NextFunction } from 'express';
import * as gradeLevelService from '../services/gradeLevel.service';
import * as cglService from '../services/courseGradeLevel.service';

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const schoolLevelId = req.query['schoolLevelId'] ? parseInt(req.query['schoolLevelId'] as string, 10) : undefined;
    const academicYearId = req.query['academicYearId'] ? parseInt(req.query['academicYearId'] as string, 10) : undefined;
    const data = await gradeLevelService.findAll({ schoolLevelId, academicYearId });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid grade level id' }); return; }
    const data = await gradeLevelService.findById(id);
    if (!data) { res.status(404).json({ message: 'Grade level not found' }); return; }
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { schoolLevelId, levelNumber, levelName } = req.body as gradeLevelService.CreateGradeLevelInput;
    if (!schoolLevelId || !levelNumber || !levelName?.trim()) {
      res.status(400).json({ error: 'schoolLevelId, levelNumber, and levelName are required' });
      return;
    }
    const data = await gradeLevelService.create({ schoolLevelId, levelNumber, levelName: levelName.trim() });
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid grade level id' }); return; }
    const data = await gradeLevelService.update(id, req.body as gradeLevelService.UpdateGradeLevelInput);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid grade level id' }); return; }
    await gradeLevelService.remove(id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function getCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid grade level id' }); return; }
    const records = await cglService.listByGradeLevel(id);
    res.json({ data: records.map((r) => r.course) });
  } catch (err: unknown) {
    next(err);
  }
}

export async function assignCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const gradeLevelId = parseInt(req.params['id'] as string, 10);
    if (isNaN(gradeLevelId)) { res.status(400).json({ error: 'Invalid grade level id' }); return; }
    const { courseId } = req.body as { courseId?: number };
    if (!courseId || !Number.isInteger(courseId) || courseId <= 0) { res.status(400).json({ error: 'courseId is required' }); return; }
    const data = await cglService.assign(courseId, gradeLevelId);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getEligibleStudents(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    if (isNaN(id)) { res.status(400).json({ error: 'Invalid grade level id' }); return; }
    const academicYearId = req.query['academicYearId'] ? parseInt(req.query['academicYearId'] as string, 10) : undefined;
    if (!academicYearId) { res.status(400).json({ error: 'academicYearId is required' }); return; }
    const data = await gradeLevelService.findEligibleStudents(id, academicYearId);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
