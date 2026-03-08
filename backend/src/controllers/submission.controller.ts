import { Request, Response, NextFunction } from 'express';
import * as submissionService from '../services/submission.service';

export async function submit(req: Request, res: Response, next: NextFunction) {
  try {
    const { enrollmentId, assignmentId, submissionUrl, fileType, fileSizeMb, storageProvider } =
      req.body as {
        enrollmentId: number;
        assignmentId: number;
        submissionUrl: string;
        fileType?: string;
        fileSizeMb?: number;
        storageProvider?: string;
      };

    if (!enrollmentId || !assignmentId || !submissionUrl) {
      res.status(400).json({ error: 'enrollmentId, assignmentId, and submissionUrl are required' });
      return;
    }

    const data = await submissionService.submit(
      Number(enrollmentId),
      Number(assignmentId),
      { submissionUrl, fileType, fileSizeMb, storageProvider },
    );
    res.status(201).json({ data, message: 'Submission created successfully' });
  } catch (error: unknown) {
    const err = error as Error;
    if (err.message === 'Assignment not found') {
      res.status(404).json({ error: err.message });
    } else {
      next(error);
    }
  }
}

export async function getStudentSubmissions(req: Request, res: Response, next: NextFunction) {
  try {
    const enrollmentId = Number(req.params['enrollmentId']);
    const data = await submissionService.getStudentSubmissions(enrollmentId);
    res.json({ data });
  } catch (error) { next(error); }
}

export async function getAssignmentSubmissions(req: Request, res: Response, next: NextFunction) {
  try {
    const assignmentId = Number(req.params['assignmentId']);
    const data = await submissionService.getAssignmentSubmissions(assignmentId);
    res.json({ data });
  } catch (error) { next(error); }
}
