import { prisma } from '../lib/prisma';
import * as gradeLevelService from '../services/gradeLevel.service';

describe('GradeLevel Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findAll', () => {
    it('should return grade levels filtered by schoolLevelId when provided', async () => {
      const mockLevels = [
        { gradeLevelId: 1, schoolLevelId: 2, levelNumber: 1, levelName: '1st Grade' },
      ];
      (prisma.gradeLevel.findMany as jest.Mock).mockResolvedValue(mockLevels);

      const result = await gradeLevelService.findAll({ schoolLevelId: 2 });

      expect(result).toEqual(mockLevels);
      expect(prisma.gradeLevel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { schoolLevelId: 2 } })
      );
    });

    it('should return all grade levels when no filter is provided', async () => {
      (prisma.gradeLevel.findMany as jest.Mock).mockResolvedValue([]);
      await gradeLevelService.findAll();
      expect(prisma.gradeLevel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} })
      );
    });
  });

  describe('findById', () => {
    it('should return grade level with sections when found', async () => {
      const mock = { gradeLevelId: 1, schoolLevelId: 2, levelNumber: 1, levelName: '1st Grade', sections: [] };
      (prisma.gradeLevel.findUnique as jest.Mock).mockResolvedValue(mock);

      const result = await gradeLevelService.findById(1);
      expect(result).toEqual(mock);
    });

    it('should return null when not found', async () => {
      (prisma.gradeLevel.findUnique as jest.Mock).mockResolvedValue(null);
      const result = await gradeLevelService.findById(99);
      expect(result).toBeNull();
    });
  });
});
