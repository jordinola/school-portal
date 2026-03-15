import { Request, Response, NextFunction } from 'express';
import { GradeLevelHistoryStatus } from '@prisma/client';
import * as historyService from '../services/studentGradeHistory.service';

export async function getByStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = parseInt(req.params['studentId'] as string, 10);
    const data = await historyService.findByStudent(studentId);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getCurrentForStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = parseInt(req.params['studentId'] as string, 10);
    const data = await historyService.findCurrent(studentId);
    if (!data) { res.status(404).json({ message: 'No active grade level record found' }); return; }
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function createHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { studentId, sectionId, academicYearId, paymentProofUrl } = req.body as historyService.CreateHistoryInput;
    const data = await historyService.create({ studentId, sectionId, academicYearId, paymentProofUrl });
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateHistoryStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const historyId = parseInt(req.params['id'] as string, 10);
    const { status } = req.body as { status: GradeLevelHistoryStatus };
    const data = await historyService.updateStatus(historyId, status);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
