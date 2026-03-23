import { prisma } from '../lib/prisma';
import * as sessionService from '../services/classSession.service';

const mockClass = {
  classId: 1,
  academicYearId: 2,
  teacherId: 5,
  sectionId: 3,
  academicYear: { startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31') },
};

const mockSlot = {
  scheduleSlotId: 1,
  classId: 1,
  class: mockClass,
};

describe('ClassSession Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('createSession', () => {
    it('should create a session for a valid date within the academic year', async () => {
      (prisma.scheduleSlot.findFirst as jest.Mock).mockResolvedValue(mockSlot);
      (prisma.classSession.create as jest.Mock).mockResolvedValue({ classSessionId: 1, date: new Date('2026-03-10') });

      const result = await sessionService.createSession(1, {
        date: '2026-03-10',
        createdBy: 99,
      });

      expect(result).toMatchObject({ classSessionId: 1 });
    });

    it('should reject with 422 when date is outside academic year bounds', async () => {
      (prisma.scheduleSlot.findFirst as jest.Mock).mockResolvedValue(mockSlot);

      await expect(
        sessionService.createSession(1, { date: '2025-12-01', createdBy: 99 })
      ).rejects.toMatchObject({ statusCode: 422 });
    });

    it('should reject with 404 when class has no schedule slots', async () => {
      (prisma.scheduleSlot.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        sessionService.createSession(1, { date: '2026-03-10', createdBy: 99 })
      ).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('updateSession', () => {
    it('should update topic and notes (admin user bypasses ownership check)', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue({
        classSessionId: 1,
        scheduleSlot: mockSlot,
      });
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        userId: 99,
        roles: [{ role: { roleName: 'Administrator' } }],
      });
      (prisma.classSession.update as jest.Mock).mockResolvedValue({ classSessionId: 1, topic: 'Fractions' });

      const result = await sessionService.updateSession(1, 1, 99, { topic: 'Fractions' });

      expect(result).toMatchObject({ topic: 'Fractions' });
    });

    it('should update topic and notes (teacher who owns the class)', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue({
        classSessionId: 1,
        scheduleSlot: mockSlot,
      });
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        userId: 5,
        roles: [{ role: { roleName: 'Teacher' } }],
      });
      (prisma.teacher.findUnique as jest.Mock).mockResolvedValue({ teacherId: 5 });
      (prisma.classSession.update as jest.Mock).mockResolvedValue({ classSessionId: 1, topic: 'Fractions' });

      const result = await sessionService.updateSession(1, 1, 5, { topic: 'Fractions' });

      expect(result).toMatchObject({ topic: 'Fractions' });
    });

    it('should reject with 403 when teacher does not own the class', async () => {
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue({
        classSessionId: 1,
        scheduleSlot: { ...mockSlot, class: { ...mockClass, teacherId: 999 } },
      });
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        userId: 5,
        roles: [{ role: { roleName: 'Teacher' } }],
      });
      (prisma.teacher.findUnique as jest.Mock).mockResolvedValue({ teacherId: 5 });

      await expect(
        sessionService.updateSession(1, 1, 5, { topic: 'Fractions' })
      ).rejects.toMatchObject({ statusCode: 403 });
    });
  });

  describe('listSessions', () => {
    it('should return sessions sorted by date desc', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.classSession.findMany as jest.Mock).mockResolvedValue([
        { classSessionId: 2, date: new Date('2026-03-22') },
        { classSessionId: 1, date: new Date('2026-03-10') },
      ]);

      const result = await sessionService.listSessions(1);

      expect(result).toHaveLength(2);
      expect(prisma.classSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { date: 'desc' } })
      );
    });
  });

  describe('getSessionAttendance', () => {
    it('should return roster with attendance status for enrolled students', async () => {
      const mockSession = {
        classSessionId: 1,
        date: new Date('2026-03-10'),
        scheduleSlot: { classId: 1 },
        assignments: [],
        materials: [],
      };
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue(mockSession);
      (prisma.enrollment.findMany as jest.Mock).mockResolvedValue([
        {
          enrollmentId: 10,
          studentId: 100,
          student: { user: { firstName: 'Ana', lastName: 'García' } },
        },
      ]);
      (prisma.attendance.findMany as jest.Mock).mockResolvedValue([
        { enrollmentId: 10, status: 'Present' },
      ]);

      const result = await sessionService.getSessionAttendance(1, 1);

      expect(result.roster).toHaveLength(1);
      expect(result.roster[0]).toMatchObject({ enrollmentId: 10, studentName: 'Ana García', status: 'Present' });
    });
  });

  describe('bulkUpsertAttendance', () => {
    it('should only upsert records for enrollments belonging to the class', async () => {
      const mockSession = {
        classSessionId: 1,
        date: new Date('2026-03-10'),
        scheduleSlot: { classId: 1 },
        assignments: [],
        materials: [],
      };
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue(mockSession);
      // Only enrollmentId 10 is valid for classId 1; 999 is not
      (prisma.enrollment.findMany as jest.Mock).mockResolvedValue([{ enrollmentId: 10 }]);
      (prisma.$transaction as jest.Mock).mockResolvedValue([{}]);

      const result = await sessionService.bulkUpsertAttendance(1, 1, 99, [
        { enrollmentId: 10, status: 'Present' },
        { enrollmentId: 999, status: 'Absent' },
      ]);

      expect(result.updated).toBe(1); // only 1 valid record
    });
  });
});
