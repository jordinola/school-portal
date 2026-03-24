import { Request, Response, NextFunction } from 'express';
import * as studentService from '../services/student.service';
import { createStudentSchema } from '../validators/student.validator';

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
  // Validate input with Zod
  const parsed = createStudentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
    return;
  }

  try {
    const createdByUserId = req.user!.userId; // guaranteed by authenticate middleware
    const result = await studentService.create(parsed.data, createdByUserId);
    res.status(201).json({ data: result });
  } catch (error: unknown) {
    if (error instanceof Error && error.message.includes('already exists')) {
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
      req.body as studentService.UpdateStudentInput,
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

export async function resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = parseInt(req.params['id'] as string, 10);
    const result = await studentService.resetPassword(studentId);
    res.json(result);
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Student not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function enrollmentStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = parseInt(req.params['id'] as string, 10);
    const academicYearId = req.query['academicYearId']
      ? parseInt(req.query['academicYearId'] as string, 10)
      : undefined;
    if (!academicYearId || isNaN(academicYearId)) {
      res.status(400).json({ error: 'academicYearId query param is required' });
      return;
    }
    const result = await studentService.getEnrollmentStatus(studentId, academicYearId);
    res.json({ data: result });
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

export async function getMeAssignments(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.userId;
    const status = (req.query['status'] as string) === 'past' ? 'past' : 'pending';
    const result = await studentService.getStudentAssignments(userId, status);
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
}

export async function getMeSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.userId;
    const result = await studentService.getStudentSchedule(userId);
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
}

export async function getMeCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.userId;
    const result = await studentService.getStudentCourses(userId);
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
}

export async function getMyClasses(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const classes = await studentService.getStudentClasses(userId);
    res.json({ data: classes });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Student not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}

export async function getMySessionAttendance(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const sessionId = parseInt(req.params['sessionId'] as string, 10);
    if (isNaN(sessionId)) {
      res.status(400).json({ error: 'Invalid sessionId' });
      return;
    }
    const result = await studentService.getStudentSessionAttendance(userId, sessionId);
    res.json({ data: result });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'Student not found') {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
}
