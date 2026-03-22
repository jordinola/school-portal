import { prisma } from '../lib/prisma';
import * as classService from '../services/class.service';

describe('Class Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('remove', () => {
    it('should reject deletion when enrollments exist', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue({ classId: 1 });
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(3);

      await expect(classService.remove(1)).rejects.toMatchObject({ statusCode: 422 });
    });

    it('should reject deletion when class does not exist', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(classService.remove(1)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('should delete when no enrollments exist', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue({ classId: 1 });
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(0);
      (prisma.class.delete as jest.Mock).mockResolvedValue({ classId: 1 });

      await expect(classService.remove(1)).resolves.toBeDefined();
    });
  });
});
