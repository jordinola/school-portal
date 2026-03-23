/// <reference path="../types/express.d.ts" />
import { Request, Response, NextFunction } from 'express';
import * as sessionService from '../services/classSession.service';
import { prisma } from '../lib/prisma';

function getUser(req: Request) {
  if (!req.user) throw new Error('Unauthenticated');
  return req.user;
}

export async function listSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const { startDate, endDate } = req.query as Record<string, string | undefined>;
    const data = await sessionService.listSessions(classId, startDate, endDate);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function createSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const user = getUser(req);
    const data = await sessionService.createSession(classId, {
      ...(req.body as sessionService.CreateSessionInput),
      createdBy: user.userId,
    });
    res.status(201).json({ data });
  } catch (err) { next(err); }
}

export async function getSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const sessionId = parseInt(req.params['sessionId'] as string, 10);
    const data = await sessionService.getSession(classId, sessionId);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function updateSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const sessionId = parseInt(req.params['sessionId'] as string, 10);
    const user = getUser(req);
    const data = await sessionService.updateSession(
      classId, sessionId, user.userId,
      req.body as sessionService.UpdateSessionInput
    );
    res.json({ data });
  } catch (err) { next(err); }
}

export async function getSessionAttendance(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const sessionId = parseInt(req.params['sessionId'] as string, 10);

    const session = await sessionService.getSession(classId, sessionId);
    const date = session.date;

    const enrollments = await prisma.enrollment.findMany({
      where: { classId, status: 'Enrolled' },
      include: {
        student: { include: { user: { select: { firstName: true, lastName: true } } } },
      },
      orderBy: { student: { user: { lastName: 'asc' } } },
    });

    const records = await prisma.attendance.findMany({
      where: {
        enrollmentId: { in: enrollments.map((e) => e.enrollmentId) },
        attendanceDate: date,
      },
    });

    const attendanceMap = new Map<number, string>();
    for (const r of records) attendanceMap.set(r.enrollmentId, r.status);

    const roster = enrollments.map((e) => ({
      enrollmentId: e.enrollmentId,
      studentId: e.studentId,
      studentName: `${e.student.user.firstName} ${e.student.user.lastName}`,
      status: attendanceMap.get(e.enrollmentId) ?? null,
    }));

    res.json({ data: { date, roster } });
  } catch (err) { next(err); }
}

export async function bulkUpsertAttendance(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = parseInt(req.params['classId'] as string, 10);
    const sessionId = parseInt(req.params['sessionId'] as string, 10);
    const user = getUser(req);
    const records = (req.body as { records: Array<{ enrollmentId: number; status: string }> }).records;

    const session = await sessionService.getSession(classId, sessionId);
    const date = session.date;

    await prisma.$transaction(
      records.map((r) =>
        prisma.attendance.upsert({
          where: { enrollmentId_attendanceDate: { enrollmentId: r.enrollmentId, attendanceDate: date } },
          create: {
            enrollmentId: r.enrollmentId,
            attendanceDate: date,
            status: r.status as 'Present' | 'Absent' | 'Late' | 'Excused',
            markedBy: user.userId,
          },
          update: {
            status: r.status as 'Present' | 'Absent' | 'Late' | 'Excused',
            markedBy: user.userId,
          },
        })
      )
    );

    res.json({ data: { updated: records.length } });
  } catch (err) { next(err); }
}
