import { prisma } from '../lib/prisma';
import * as schoolLevelService from '../services/schoolLevel.service';

describe('SchoolLevel Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findAll', () => {
    it('should return all school levels ordered by id', async () => {
      const mockLevels = [
        { schoolLevelId: 1, type: 'Initial', name: 'Initial Education', description: null },
        { schoolLevelId: 2, type: 'Primary', name: 'Primary Education', description: null },
      ];
      (prisma.schoolLevel.findMany as jest.Mock).mockResolvedValue(mockLevels);

      const result = await schoolLevelService.findAll();

      expect(result).toEqual(mockLevels);
      expect(prisma.schoolLevel.findMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('findById', () => {
    it('should return the school level when found', async () => {
      const mockLevel = { schoolLevelId: 1, type: 'Initial', name: 'Initial Education', description: null };
      (prisma.schoolLevel.findUnique as jest.Mock).mockResolvedValue(mockLevel);

      const result = await schoolLevelService.findById(1);

      expect(result).toEqual(mockLevel);
      expect(prisma.schoolLevel.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { schoolLevelId: 1 } })
      );
    });

    it('should return null when not found', async () => {
      (prisma.schoolLevel.findUnique as jest.Mock).mockResolvedValue(null);
      const result = await schoolLevelService.findById(99);
      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('should update name and description', async () => {
      const updated = { schoolLevelId: 1, type: 'Initial', name: 'Updated', description: 'Updated desc' };
      (prisma.schoolLevel.update as jest.Mock).mockResolvedValue(updated);

      const result = await schoolLevelService.update(1, { name: 'Updated', description: 'Updated desc' });

      expect(result).toEqual(updated);
      expect(prisma.schoolLevel.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { schoolLevelId: 1 } })
      );
    });

    it('should update recessStartTime and recessEndTime', async () => {
      const updated = {
        schoolLevelId: 1,
        type: 'Primary',
        name: 'Primary',
        description: null,
        recessStartTime: '10:00',
        recessEndTime: '10:30',
      };
      (prisma.schoolLevel.update as jest.Mock).mockResolvedValue(updated);

      const result = await schoolLevelService.update(1, {
        recessStartTime: '10:00',
        recessEndTime: '10:30',
      });

      expect(result).toEqual(updated);
      expect(prisma.schoolLevel.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ recessStartTime: '10:00', recessEndTime: '10:30' }),
        })
      );
    });

    it('should pass recess2StartTime and recess2EndTime to Prisma update', async () => {
      (prisma.schoolLevel.update as jest.Mock).mockResolvedValue({});

      await schoolLevelService.update(1, {
        recess2StartTime: '14:00',
        recess2EndTime: '14:20',
      });

      expect(prisma.schoolLevel.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            recess2StartTime: '14:00',
            recess2EndTime: '14:20',
          }),
        })
      );
    });
  });
});
