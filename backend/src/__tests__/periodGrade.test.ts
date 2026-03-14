import { prisma } from '../lib/prisma';
import * as periodGradeService from '../services/periodGrade.service';

describe('PeriodGrade Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findByEnrollment', () => {
    it('should return all period grades for an enrollment', async () => {
      const mock = [
        { periodGradeId: 1, enrollmentId: 1, termId: 1, numericGrade: '16.00' },
        { periodGradeId: 2, enrollmentId: 1, termId: 2, numericGrade: '14.00' },
      ];
      (prisma.periodGrade.findMany as jest.Mock).mockResolvedValue(mock);

      const result = await periodGradeService.findByEnrollment(1);

      expect(result).toEqual(mock);
      expect(prisma.periodGrade.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { enrollmentId: 1 } })
      );
    });
  });

  describe('upsert', () => {
    it('should create or update a period grade', async () => {
      const mock = { periodGradeId: 1, enrollmentId: 1, termId: 1, numericGrade: '15.00' };
      (prisma.periodGrade.upsert as jest.Mock).mockResolvedValue(mock);

      const result = await periodGradeService.upsert({ enrollmentId: 1, termId: 1, numericGrade: 15 });

      expect(prisma.periodGrade.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { enrollmentId_termId: { enrollmentId: 1, termId: 1 } },
        })
      );
    });

    it('should reject numericGrade below 0', async () => {
      await expect(periodGradeService.upsert({ enrollmentId: 1, termId: 1, numericGrade: -1 }))
        .rejects.toThrow('numericGrade must be between 0 and 20');
    });

    it('should reject numericGrade above 20', async () => {
      await expect(periodGradeService.upsert({ enrollmentId: 1, termId: 1, numericGrade: 21 }))
        .rejects.toThrow('numericGrade must be between 0 and 20');
    });

    it('should accept numericGrade of 0', async () => {
      const mock = { periodGradeId: 1, enrollmentId: 1, termId: 1, numericGrade: '0.00' };
      (prisma.periodGrade.upsert as jest.Mock).mockResolvedValue(mock);
      await expect(periodGradeService.upsert({ enrollmentId: 1, termId: 1, numericGrade: 0 })).resolves.toBeDefined();
    });

    it('should accept numericGrade of 20', async () => {
      const mock = { periodGradeId: 1, enrollmentId: 1, termId: 1, numericGrade: '20.00' };
      (prisma.periodGrade.upsert as jest.Mock).mockResolvedValue(mock);
      await expect(periodGradeService.upsert({ enrollmentId: 1, termId: 1, numericGrade: 20 })).resolves.toBeDefined();
    });
  });
});
