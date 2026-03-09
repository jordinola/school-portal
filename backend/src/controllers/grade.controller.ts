import { Request, Response, NextFunction } from 'express';
import * as gradeService from '../services/grade.service';

export async function gradeAssignment(req: Request, res: Response, next: NextFunction) {
  try {
    const { enrollmentId, assignmentId, pointsEarned, feedback, gradedBy } =
      req.body as {
        enrollmentId: number;
        assignmentId: number;
        pointsEarned: number;
        feedback?: string;
        gradedBy?: number;
      };

    if (enrollmentId === undefined || assignmentId === undefined || pointsEarned === undefined) {
      res.status(400).json({ error: 'enrollmentId, assignmentId, and pointsEarned are required' });
      return;
    }

    const data = await gradeService.createOrUpdateGrade({
      enrollmentId: Number(enrollmentId),
      assignmentId: Number(assignmentId),
      pointsEarned: Number(pointsEarned),
      feedback,
      gradedBy: gradedBy !== undefined ? Number(gradedBy) : undefined,
    });
    res.status(201).json({ data, message: 'Grade saved successfully' });
  } catch (error) { next(error); }
}

export async function bulkGrade(req: Request, res: Response, next: NextFunction) {
  try {
    const { grades } = req.body as {
      grades: Array<{
        enrollmentId: number;
        assignmentId: number;
        pointsEarned: number;
        feedback?: string;
        gradedBy?: number;
      }>;
    };

    if (!Array.isArray(grades) || grades.length === 0) {
      res.status(400).json({ error: 'grades must be a non-empty array' });
      return;
    }

    const data = await gradeService.bulkGrade(grades);
    res.status(201).json({ data, message: `${data.length} grade(s) saved successfully` });
  } catch (error) { next(error); }
}

export async function getEnrollmentGrades(req: Request, res: Response, next: NextFunction) {
  try {
    const enrollmentId = Number(req.params['enrollmentId']);
    const data = await gradeService.getEnrollmentGrades(enrollmentId);
    res.json({ data });
  } catch (error) { next(error); }
}

export async function getClassGrades(req: Request, res: Response, next: NextFunction) {
  try {
    const classId = Number(req.params['classId']);
    const data = await gradeService.getClassGrades(classId);
    res.json({ data });
  } catch (error) { next(error); }
}

export async function getFinalGrade(req: Request, res: Response, next: NextFunction) {
  try {
    const enrollmentId = Number(req.params['enrollmentId']);
    const data = await gradeService.calculateFinalGrade(enrollmentId);
    res.json({ data });
  } catch (error) { next(error); }
}
