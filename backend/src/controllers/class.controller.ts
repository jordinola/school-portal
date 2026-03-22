import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import * as classService from '../services/class.service';

export async function getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filters: classService.ClassFilters = {
      academicYearId: req.query['academicYearId'] ? parseInt(req.query['academicYearId'] as string, 10) : undefined,
      teacherId: req.query['teacherId'] ? parseInt(req.query['teacherId'] as string, 10) : undefined,
      courseId: req.query['courseId'] ? parseInt(req.query['courseId'] as string, 10) : undefined,
      sectionId: req.query['sectionId'] ? parseInt(req.query['sectionId'] as string, 10) : undefined,
    };
    const classes = await classService.findAll(filters);
    res.json({ data: classes });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const cls = await classService.findById(id);
    if (!cls) {
      res.status(404).json({ error: 'Class not found' });
      return;
    }
    res.json({ data: cls });
  } catch (error: unknown) {
    next(error);
  }
}

export async function createClass(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const cls = await classService.create(req.body as classService.CreateClassInput);
    res.status(201).json({ data: cls });
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      res.status(409).json({ error: 'A class for this course and section already exists in this academic year' });
      return;
    }
    next(error);
  }
}

export async function updateClass(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    const updated = await classService.update(id, req.body as classService.UpdateClassInput);
    res.json({ data: updated });
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      res.status(404).json({ error: 'Class not found' });
      return;
    }
    next(error);
  }
}

export async function deleteClass(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = parseInt(req.params['id'] as string, 10);
    await classService.remove(id);
    res.status(204).send();
  } catch (error: unknown) {
    next(error);
  }
}

export async function getStudents(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['id'] as string, 10);
    const students = await classService.getStudents(classId);
    res.json({ data: students });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getByTeacher(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const teacherId = parseInt(req.params['teacherId'] as string, 10);
    const classes = await classService.findByTeacher(teacherId);
    res.json({ data: classes });
  } catch (error: unknown) {
    next(error);
  }
}
