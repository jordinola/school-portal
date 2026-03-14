import { prisma } from '../lib/prisma';
import * as sectionService from '../services/section.service';

describe('Section Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findAll', () => {
    it('should filter by academicYearId when provided', async () => {
      (prisma.section.findMany as jest.Mock).mockResolvedValue([]);
      await sectionService.findAll({ academicYearId: 1 });
      expect(prisma.section.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ academicYearId: 1 }) })
      );
    });

    it('should filter by gradeLevelId when provided', async () => {
      (prisma.section.findMany as jest.Mock).mockResolvedValue([]);
      await sectionService.findAll({ gradeLevelId: 2 });
      expect(prisma.section.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ gradeLevelId: 2 }) })
      );
    });

    it('should return all sections when no filters provided', async () => {
      (prisma.section.findMany as jest.Mock).mockResolvedValue([]);
      await sectionService.findAll();
      expect(prisma.section.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} })
      );
    });
  });

  describe('create', () => {
    it('should create a section with required fields', async () => {
      const mockSection = { sectionId: 1, gradeLevelId: 1, academicYearId: 1, sectionName: 'A', tutorId: null };
      (prisma.section.create as jest.Mock).mockResolvedValue(mockSection);

      const result = await sectionService.create({ gradeLevelId: 1, academicYearId: 1, sectionName: 'A' });

      expect(result).toEqual(mockSection);
      expect(prisma.section.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ gradeLevelId: 1, academicYearId: 1, sectionName: 'A' }),
        })
      );
    });
  });

  describe('update', () => {
    it('should assign a tutor by updating tutorId', async () => {
      const updated = { sectionId: 1, gradeLevelId: 1, academicYearId: 1, sectionName: 'A', tutorId: 5 };
      (prisma.section.update as jest.Mock).mockResolvedValue(updated);

      const result = await sectionService.update(1, { tutorId: 5 });
      expect(result.tutorId).toBe(5);
    });
  });

  describe('remove', () => {
    it('should delete the section by id', async () => {
      (prisma.section.delete as jest.Mock).mockResolvedValue({ sectionId: 1 });
      await sectionService.remove(1);
      expect(prisma.section.delete).toHaveBeenCalledWith({ where: { sectionId: 1 } });
    });
  });
});
