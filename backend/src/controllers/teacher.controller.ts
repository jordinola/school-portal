import { Request, Response, NextFunction } from 'express';
import { Prisma, EmploymentType, TeacherStatus } from '@prisma/client';
import * as teacherService from '../services/teacher.service';

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const search = req.query['search'] as string | undefined;

    const schoolLevelIdRaw = req.query['schoolLevelId'] ? parseInt(req.query['schoolLevelId'] as string, 10) : undefined;
    if (schoolLevelIdRaw !== undefined && isNaN(schoolLevelIdRaw)) {
      res.status(400).json({ error: 'schoolLevelId must be a number' });
      return;
    }
    const schoolLevelId = schoolLevelIdRaw;

    const departmentIdRaw = req.query['departmentId'] ? parseInt(req.query['departmentId'] as string, 10) : undefined;
    if (departmentIdRaw !== undefined && isNaN(departmentIdRaw)) {
      res.status(400).json({ error: 'departmentId must be a number' });
      return;
    }
    const departmentId = departmentIdRaw;

    const employmentType = req.query['employmentType'] as EmploymentType | undefined;
    const status = req.query['status'] as TeacherStatus | undefined;

    const pageRaw = req.query['page'] ? parseInt(req.query['page'] as string, 10) : undefined;
    if (pageRaw !== undefined && isNaN(pageRaw)) {
      res.status(400).json({ error: 'page must be a number' });
      return;
    }
    const page = pageRaw;

    const limitRaw = req.query['limit'] ? parseInt(req.query['limit'] as string, 10) : undefined;
    if (limitRaw !== undefined && isNaN(limitRaw)) {
      res.status(400).json({ error: 'limit must be a number' });
      return;
    }
    const limit = limitRaw;

    const result = await teacherService.findAll({ search, schoolLevelId, departmentId, employmentType, status, page, limit });
    res.json(result);
  } catch (error: unknown) {
    next(error);
  }
}

export async function detail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const teacherId = parseInt(req.params['id'] as string, 10);
    if (isNaN(teacherId)) {
      res.status(400).json({ error: 'Invalid teacher ID' });
      return;
    }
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
    const { teacher, tempPassword } = await teacherService.create(req.body as teacherService.CreateTeacherInput);
    res.status(201).json({ data: teacher, tempPassword });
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
    if (isNaN(teacherId)) {
      res.status(400).json({ error: 'Invalid teacher ID' });
      return;
    }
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
    if (isNaN(teacherId)) {
      res.status(400).json({ error: 'Invalid teacher ID' });
      return;
    }
    await teacherService.remove(teacherId);
    res.status(204).send();
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Teacher not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const teacherId = parseInt(req.params['id'] as string, 10);
    const result = await teacherService.resetPassword(teacherId);
    res.json(result);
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
    if (isNaN(teacherId)) {
      res.status(400).json({ error: 'Invalid teacher ID' });
      return;
    }
    const classes = await teacherService.getClasses(teacherId);
    res.json({ data: classes });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const teacherId = parseInt(req.params['id'] as string, 10);
    if (isNaN(teacherId)) {
      res.status(400).json({ error: 'Invalid teacher ID' });
      return;
    }
    const schedule = await teacherService.getSchedule(teacherId);
    res.json({ data: schedule });
  } catch (error: unknown) {
    next(error);
  }
}
