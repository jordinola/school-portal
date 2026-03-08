/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import * as attendanceService from '../services/attendance.service';

export async function mark(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const markedBy = req.user!.userId;
    const record = await attendanceService.markAttendance({ ...req.body, markedBy });
    res.status(201).json({ data: record, message: 'Attendance marked' });
  } catch (error) {
    next(error);
  }
}

export async function bulkMark(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const markedBy = req.user!.userId;
    const records = (req.body.records as Array<Record<string, unknown>>).map((r) => ({
      ...r,
      markedBy,
    }));
    const result = await attendanceService.bulkMarkAttendance(
      records as Parameters<typeof attendanceService.bulkMarkAttendance>[0]
    );
    res.status(201).json({ data: result, message: `${result.length} attendance records saved` });
  } catch (error) {
    next(error);
  }
}

export async function getByClassAndDate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const classId = Number(req.params['classId']);
    const date = req.params['date'] as string;
    const data = await attendanceService.getClassAttendanceByDate(classId, date);
    res.json({ data });
  } catch (error) {
    next(error);
  }
}

export async function getStudentAttendance(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const studentId = Number(req.params['studentId']);
    const classId =
      req.query['classId'] !== undefined ? Number(req.query['classId'] as string) : undefined;
    const data = await attendanceService.getStudentAttendance(studentId, classId);
    res.json({ data });
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const attendanceId = Number(req.params['id']);
    const data = await attendanceService.updateAttendance(attendanceId, req.body);
    res.json({ data });
  } catch (error) {
    if (error instanceof Error && error.message === 'Attendance record not found') {
      res.status(404).json({ error: error.message });
    } else {
      next(error);
    }
  }
}

export async function getClassReport(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const classId = Number(req.params['classId']);
    const data = await attendanceService.getClassAttendanceReport(classId);
    res.json({ data });
  } catch (error) {
    next(error);
  }
}

export async function getStudentTermReport(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const studentId = Number(req.params['studentId']);
    const termId = Number(req.params['termId']);
    const data = await attendanceService.getStudentAttendanceReport(studentId, termId);
    res.json({ data });
  } catch (error) {
    next(error);
  }
}
