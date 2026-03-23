import { prisma } from '../lib/prisma';
import * as classService from '../services/class.service';

const mockClass = {
  classId: 1,
  academicYearId: 2,
  courseId: 3,
  teacherId: 4,
  sectionId: 5,
  className: 'Math 5A',
  maxCapacity: 30,
  currentEnrollment: 0,
};

describe('Class Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('remove', () => {
    it('should reject deletion when enrollments exist', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(3);

      await expect(classService.remove(1)).rejects.toMatchObject({ statusCode: 422 });
    });

    it('should reject deletion when class does not exist', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(classService.remove(1)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('should delete when no enrollments exist', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(0);
      (prisma.class.delete as jest.Mock).mockResolvedValue(mockClass);

      await expect(classService.remove(1)).resolves.toBeDefined();
    });
  });

  describe('findAll', () => {
    it('should filter by academicYearId', async () => {
      (prisma.class.findMany as jest.Mock).mockResolvedValue([mockClass]);

      await classService.findAll({ academicYearId: 2 });

      expect(prisma.class.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ academicYearId: 2 }),
        })
      );
    });

    it('should not filter by termId (removed field)', async () => {
      (prisma.class.findMany as jest.Mock).mockResolvedValue([]);

      await classService.findAll({});

      const [args] = (prisma.class.findMany as jest.Mock).mock.calls[0];
      expect(args.where).not.toHaveProperty('termId');
    });
  });
});
