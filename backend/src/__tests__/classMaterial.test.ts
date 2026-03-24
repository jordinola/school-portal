import { prisma } from '../lib/prisma';
import * as service from '../services/classMaterial.service';

const mockClass = { classId: 1, teacherId: 5 };
const mockMaterial = { classMaterialId: 1, classId: 1, name: '2 books', sortOrder: 0, createdAt: new Date() };
const mockEnrollment = { enrollmentId: 10, classId: 1, status: 'Enrolled', studentId: 100 };

describe('ClassMaterial Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('listMaterials', () => {
    it('returns materials ordered by sortOrder ASC, createdAt ASC', async () => {
      (prisma.classMaterial.findMany as jest.Mock).mockResolvedValue([mockMaterial]);
      const result = await service.listMaterials(1);
      expect(prisma.classMaterial.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { classId: 1 },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        })
      );
      expect(result).toHaveLength(1);
    });
  });

  describe('createMaterial', () => {
    it('creates a supply item', async () => {
      (prisma.classMaterial.create as jest.Mock).mockResolvedValue(mockMaterial);
      const result = await service.createMaterial(1, '2 books');
      expect(result).toMatchObject({ name: '2 books' });
    });

    it('rejects empty name with 400', async () => {
      await expect(service.createMaterial(1, '  ')).rejects.toMatchObject({ statusCode: 400 });
    });

    it('rejects name exceeding 300 chars with 400', async () => {
      await expect(service.createMaterial(1, 'x'.repeat(301))).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  describe('deleteMaterial', () => {
    it('deletes a material that belongs to the class', async () => {
      (prisma.classMaterial.findUnique as jest.Mock).mockResolvedValue(mockMaterial);
      (prisma.classMaterial.delete as jest.Mock).mockResolvedValue(mockMaterial);
      await service.deleteMaterial(1, 1);
      expect(prisma.classMaterial.delete).toHaveBeenCalledWith({ where: { classMaterialId: 1 } });
    });

    it('rejects with 404 when material not found', async () => {
      (prisma.classMaterial.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(service.deleteMaterial(1, 99)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('rejects with 403 when material belongs to different class', async () => {
      (prisma.classMaterial.findUnique as jest.Mock).mockResolvedValue({ ...mockMaterial, classId: 99 });
      await expect(service.deleteMaterial(1, 1)).rejects.toMatchObject({ statusCode: 403 });
    });
  });

  describe('getDeliveryGrid', () => {
    it('returns rows with Pending status when no delivery record exists', async () => {
      (prisma.classMaterial.findMany as jest.Mock).mockResolvedValue([mockMaterial]);
      (prisma.enrollment.findMany as jest.Mock).mockResolvedValue([{
        ...mockEnrollment,
        student: { user: { firstName: 'Ana', lastName: 'García' } },
      }]);
      (prisma.studentMaterialDelivery.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.getDeliveryGrid(1);

      expect(result.materials).toHaveLength(1);
      expect(result.rows).toHaveLength(1);
      expect(result.rows[0].statuses[1]).toBe('Pending');
    });
  });

  describe('bulkUpsertDeliveries', () => {
    it('upserts only records whose materialId and enrollmentId belong to the class', async () => {
      (prisma.classMaterial.findMany as jest.Mock).mockResolvedValue([mockMaterial]);
      (prisma.enrollment.findMany as jest.Mock).mockResolvedValue([mockEnrollment]);
      (prisma.$transaction as jest.Mock).mockResolvedValue([{}]);

      const result = await service.bulkUpsertDeliveries(1, [
        { classMaterialId: 1, enrollmentId: 10, status: 'Delivered' },
        { classMaterialId: 1, enrollmentId: 999, status: 'Delivered' }, // invalid
      ], 42);

      expect(result.updated).toBe(1);
    });
  });

  describe('getMyStatus', () => {
    it('returns delivery statuses for the authenticated student', async () => {
      (prisma.enrollment.findFirst as jest.Mock).mockResolvedValue(mockEnrollment);
      (prisma.classMaterial.findMany as jest.Mock).mockResolvedValue([mockMaterial]);
      (prisma.studentMaterialDelivery.findMany as jest.Mock).mockResolvedValue([
        { classMaterialId: 1, status: 'Delivered' },
      ]);

      const result = await service.getMyStatus(1, 100);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({ classMaterialId: 1, materialName: '2 books', status: 'Delivered' });
    });

    it('returns Pending for items with no delivery record', async () => {
      (prisma.enrollment.findFirst as jest.Mock).mockResolvedValue(mockEnrollment);
      (prisma.classMaterial.findMany as jest.Mock).mockResolvedValue([mockMaterial]);
      (prisma.studentMaterialDelivery.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.getMyStatus(1, 100);

      expect(result[0].status).toBe('Pending');
    });

    it('rejects with 403 when student is not enrolled', async () => {
      (prisma.enrollment.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(service.getMyStatus(1, 100)).rejects.toMatchObject({ statusCode: 403 });
    });
  });
});
