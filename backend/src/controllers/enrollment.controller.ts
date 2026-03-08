import { Request, Response, NextFunction } from 'express';
import * as enrollmentService from '../services/enrollment.service';

export async function enroll(req: Request, res: Response, next: NextFunction) {
  try {
    const { studentId, classId } = req.body as { studentId: number; classId: number };
    if (!studentId || !classId) {
      res.status(400).json({ error: 'studentId and classId are required' });
      return;
    }
    const enrollment = await enrollmentService.enrollStudent(Number(studentId), Number(classId));
    res.status(201).json({ data: enrollment, message: 'Student enrolled successfully' });
  } catch (error: unknown) {
    const err = error as Error;
    if (err.message?.includes('full') || err.message?.includes('already enrolled')) {
      res.status(400).json({ error: err.message });
    } else {
      next(error);
    }
  }
}

export async function getStudentEnrollments(req: Request, res: Response, next: NextFunction) {
  try {
    const studentId = Number(req.params['id']);
    const data = await enrollmentService.getStudentEnrollments(studentId);
    res.json({ data });
  } catch (error) { next(error); }
}

export async function getClassRoster(req: Request, res: Response, next: NextFunction) {
  try {
    const classId = Number(req.params['id']);
    const data = await enrollmentService.getClassRoster(classId);
    res.json({ data });
  } catch (error) { next(error); }
}

export async function drop(req: Request, res: Response, next: NextFunction) {
  try {
    const enrollmentId = Number(req.params['id']);
    await enrollmentService.dropEnrollment(enrollmentId);
    res.json({ message: 'Student dropped from class successfully' });
  } catch (error: unknown) {
    const err = error as Error;
    if (err.message === 'Enrollment not found') {
      res.status(404).json({ error: err.message });
    } else if (err.message?.includes('Cannot drop')) {
      res.status(400).json({ error: err.message });
    } else {
      next(error);
    }
  }
}

export async function getTranscript(req: Request, res: Response, next: NextFunction) {
  try {
    const studentId = Number(req.params['studentId']);
    const data = await enrollmentService.getTranscript(studentId);
    res.json({ data });
  } catch (error) { next(error); }
}
