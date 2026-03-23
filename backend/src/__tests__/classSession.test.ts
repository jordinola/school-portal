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
});
