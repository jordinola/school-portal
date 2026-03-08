import { Request, Response, NextFunction } from 'express';
import * as studentService from '../services/student.service';

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const search = req.query['search'] as string | undefined;
    const status = req.query['status'] as studentService.StudentFilters['status'] | undefined;
    const gradeLevel = req.query['gradeLevel'] as string | undefined;
    const page = req.query['page'] ? parseInt(req.query['page'] as string, 10) : undefined;
    const limit = req.query['limit'] ? parseInt(req.query['limit'] as string, 10) : undefined;

    const result = await studentService.findAll({ search, status, gradeLevel, page, limit });
    res.json(result);
  } catch (error: unknown) {
    next(error);
  }
}

export async function detail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = parseInt(req.params['id'] as string, 10);
    const student = await studentService.findById(studentId);
    res.json({ data: student });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Student not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const student = await studentService.create(req.body as studentService.CreateStudentInput);
    res.status(201).json({ data: student });
  } catch (error: unknown) {
    if (
      error instanceof Error &&
      (error.message.includes('already exists') || error.message.includes('already exists'))
    ) {
      res.status(409).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = parseInt(req.params['id'] as string, 10);
    const student = await studentService.update(
      studentId,
      req.body as Partial<studentService.CreateStudentInput>,
    );
    res.json({ data: student });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Student not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = parseInt(req.params['id'] as string, 10);
    await studentService.remove(studentId);
    res.json({ message: 'Student deactivated' });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Student not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function search(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const q = (req.query['q'] as string | undefined) ?? '';
    const results = await studentService.search(q);
    res.json({ data: results });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getEnrollments(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const studentId = parseInt(req.params['id'] as string, 10);
    const enrollments = await studentService.getEnrollments(studentId);
    res.json({ data: enrollments });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getReportCard(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const studentId = parseInt(req.params['id'] as string, 10);
    const reportCard = await studentService.getReportCard(studentId);
    res.json({ data: reportCard });
  } catch (error: unknown) {
    next(error);
  }
}
