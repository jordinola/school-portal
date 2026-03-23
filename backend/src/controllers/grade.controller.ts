import { Request, Response, NextFunction } from 'express';
import * as gradeService from '../services/grade.service';

export async function gradeAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { enrollmentId, assignmentId, score, feedback, gradedBy } =
      req.body as {
        enrollmentId: number;
        assignmentId: number;
        score: string;
        feedback?: string;
        gradedBy?: number;
      };

    if (enrollmentId === undefined || assignmentId === undefined || score === undefined) {
      res.status(400).json({ error: 'enrollmentId, assignmentId, and score are required' });
      return;
    }

    const data = await gradeService.createOrUpdateGrade({
      enrollmentId: Number(enrollmentId),
      assignmentId: Number(assignmentId),
      score: String(score),
      feedback,
      gradedBy: gradedBy !== undefined ? Number(gradedBy) : undefined,
    });
    res.status(201).json({ data, message: 'Grade saved successfully' });
  } catch (error) { next(error); }
}

export async function updateGrade(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const gradeId = Number(req.params['gradeId']);
    const { score, feedback, gradedBy } = req.body as {
      score?: string;
      feedback?: string;
      gradedBy?: number;
    };

    const data = await gradeService.updateGrade(gradeId, {
      score,
      feedback,
      gradedBy: gradedBy !== undefined ? Number(gradedBy) : undefined,
    });
    res.json({ data, message: 'Grade updated successfully' });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    if (err.statusCode === 404) {
      res.status(404).json({ error: err.message });
    } else {
      next(error);
    }
  }
}

export async function bulkGrade(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { grades } = req.body as {
      grades: Array<{
        enrollmentId: number;
        assignmentId: number;
        score: string;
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

export async function getEnrollmentGrades(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const enrollmentId = Number(req.params['enrollmentId']);
    const data = await gradeService.getEnrollmentGrades(enrollmentId);
    res.json({ data });
  } catch (error) { next(error); }
}

export async function getClassGrades(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = Number(req.params['classId']);
    const data = await gradeService.getClassGrades(classId);
    res.json({ data });
  } catch (error) { next(error); }
}

export async function getFinalGrade(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // TODO: Final grade aggregation is deferred to a future plan.
    // calculateFinalGrade has been removed as it relied on the deprecated pointsEarned Decimal field.
    res.json({ data: null, message: 'Final grade aggregation is not yet implemented' });
  } catch (error) { next(error); }
}
