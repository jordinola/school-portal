import { prisma } from '../lib/prisma';
import * as historyService from '../services/studentGradeHistory.service';

describe('StudentGradeLevelHistory Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findByStudent', () => {
    it('should return all history records for a student', async () => {
      const mock = [
        { historyId: 2, studentId: 1, academicYearId: 2, status: 'InProgress' },
        { historyId: 1, studentId: 1, academicYearId: 1, status: 'Promoted' },
      ];
      (prisma.studentGradeLevelHistory.findMany as jest.Mock).mockResolvedValue(mock);

      const result = await historyService.findByStudent(1);

      expect(result).toEqual(mock);
      expect(prisma.studentGradeLevelHistory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { studentId: 1 } })
      );
    });
  });

  describe('findCurrent', () => {
    it('should return the InProgress record for a student', async () => {
      const mock = { historyId: 1, studentId: 1, status: 'InProgress' };
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(mock);

      const result = await historyService.findCurrent(1);

      expect(result).toEqual(mock);
      expect(prisma.studentGradeLevelHistory.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ studentId: 1, status: 'InProgress' }),
        })
      );
    });
  });

  describe('create', () => {
    it('should create a history record with InProgress status', async () => {
      const mock = { historyId: 1, studentId: 1, sectionId: 1, academicYearId: 1, status: 'InProgress' };
      (prisma.studentGradeLevelHistory.create as jest.Mock).mockResolvedValue(mock);

      const result = await historyService.create({ studentId: 1, sectionId: 1, academicYearId: 1 });

      expect(result.status).toBe('InProgress');
      expect(prisma.studentGradeLevelHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ studentId: 1, sectionId: 1, status: 'InProgress' }),
        })
      );
    });

    it('should persist paymentProofUrl when provided', async () => {
      const mockRecord = {
        historyId: 1, studentId: 1, sectionId: 2, academicYearId: 3,
        paymentProofUrl: 'http://localhost:4000/uploads/receipt.jpg',
        status: 'InProgress',
        section: { gradeLevel: { schoolLevel: {} }, academicYear: {}, tutor: null },
        academicYear: {},
      };
      (prisma.studentGradeLevelHistory.create as jest.Mock).mockResolvedValue(mockRecord);

      const result = await historyService.create({
        studentId: 1, sectionId: 2, academicYearId: 3,
        paymentProofUrl: 'http://localhost:4000/uploads/receipt.jpg',
      });

      expect(prisma.studentGradeLevelHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ paymentProofUrl: 'http://localhost:4000/uploads/receipt.jpg' }),
        })
      );
      expect(result.paymentProofUrl).toBe('http://localhost:4000/uploads/receipt.jpg');
    });
  });

  describe('updateStatus', () => {
    it('should set promotionDate when status is Promoted', async () => {
      const updated = { historyId: 1, studentId: 1, status: 'Promoted', promotionDate: new Date() };
      (prisma.studentGradeLevelHistory.update as jest.Mock).mockResolvedValue(updated);

      const result = await historyService.updateStatus(1, 'Promoted');

      expect(result.status).toBe('Promoted');
      expect(prisma.studentGradeLevelHistory.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { historyId: 1 },
          data: expect.objectContaining({ status: 'Promoted', promotionDate: expect.any(Date) }),
        })
      );
    });

    it('should set promotionDate to null when status is InProgress', async () => {
      const updated = { historyId: 1, studentId: 1, status: 'InProgress', promotionDate: null };
      (prisma.studentGradeLevelHistory.update as jest.Mock).mockResolvedValue(updated);

      await historyService.updateStatus(1, 'InProgress');

      expect(prisma.studentGradeLevelHistory.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'InProgress', promotionDate: null }),
        })
      );
    });
  });
});
