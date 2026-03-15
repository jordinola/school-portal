import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import * as teacherService from '../services/teacher.service';

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const search = req.query['search'] as string | undefined;
    const schoolLevelId = req.query['schoolLevelId'] ? parseInt(req.query['schoolLevelId'] as string, 10) : undefined;
    const departmentId = req.query['departmentId'] ? parseInt(req.query['departmentId'] as string, 10) : undefined;
    const employmentType = req.query['employmentType'] as string | undefined;
    const status = req.query['status'] as string | undefined;
    const page = req.query['page'] ? parseInt(req.query['page'] as string, 10) : undefined;
    const limit = req.query['limit'] ? parseInt(req.query['limit'] as string, 10) : undefined;

    const result = await teacherService.findAll({ search, schoolLevelId, departmentId, employmentType, status, page, limit });
    res.json(result);
  } catch (error: unknown) {
    next(error);
  }
}

export async function detail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const teacherId = parseInt(req.params['id'] as string, 10);
    const teacher = await teacherService.findById(teacherId);
    res.json({ data: teacher });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Teacher not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const teacher = await teacherService.create(req.body as teacherService.CreateTeacherInput);
    res.status(201).json({ data: teacher });
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      res.status(409).json({ error: 'A record with a duplicate unique field already exists.' });
      return;
    }
    if (error instanceof Error && error.message.includes('already exists')) {
      res.status(409).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const teacherId = parseInt(req.params['id'] as string, 10);
    const teacher = await teacherService.update(
      teacherId,
      req.body as Partial<teacherService.CreateTeacherInput>,
    );
    res.json({ data: teacher });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Teacher not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const teacherId = parseInt(req.params['id'] as string, 10);
    await teacherService.remove(teacherId);
    res.json({ message: 'Teacher deactivated' });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Teacher not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function getClasses(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const teacherId = parseInt(req.params['id'] as string, 10);
    const classes = await teacherService.getClasses(teacherId);
    res.json({ data: classes });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const teacherId = parseInt(req.params['id'] as string, 10);
    const schedule = await teacherService.getSchedule(teacherId);
    res.json({ data: schedule });
  } catch (error: unknown) {
    next(error);
  }
}
