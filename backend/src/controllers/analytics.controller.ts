/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import * as analyticsService from '../services/analytics.service';

export async function adminOverview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await analyticsService.getAdminOverview();
    res.json({ data });
  } catch (error) {
    next(error);
  }
}

export async function enrollmentTrend(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await analyticsService.getEnrollmentTrend();
    res.json({ data });
  } catch (error) {
    next(error);
  }
}

export async function attendanceSummary(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await analyticsService.getAttendanceSummary();
    res.json({ data });
  } catch (error) {
    next(error);
  }
}

export async function gradeDistribution(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await analyticsService.getGradeDistribution();
    res.json({ data });
  } catch (error) {
    next(error);
  }
}

export async function topClasses(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const limitParam = req.query['limit'] as string | undefined;
    const limit = limitParam !== undefined ? Number(limitParam) : undefined;

    if (limit !== undefined && (isNaN(limit) || limit < 1)) {
      res.status(400).json({ error: 'limit must be a positive integer' });
      return;
    }

    const data = await analyticsService.getTopClasses(limit);
    res.json({ data });
  } catch (error) {
    next(error);
  }
}

export async function teacherDashboard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;

    const teacher = await prisma.teacher.findUnique({
      where: { userId },
      select: { teacherId: true },
    });

    if (!teacher) {
      res.status(404).json({ error: 'Teacher profile not found for this user' });
      return;
    }

    const data = await analyticsService.getTeacherDashboard(teacher.teacherId);
    res.json({ data });
  } catch (error) {
    next(error);
  }
}

export async function studentDashboard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;

    const student = await prisma.student.findUnique({
      where: { userId },
      select: { studentId: true },
    });

    if (!student) {
      res.status(404).json({ error: 'Student profile not found for this user' });
      return;
    }

    const data = await analyticsService.getStudentDashboard(student.studentId);
    res.json({ data });
  } catch (error) {
    next(error);
  }
}
