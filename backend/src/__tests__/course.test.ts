import { prisma } from '../lib/prisma';
import * as courseService from '../services/course.service';

describe('Course Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findAll', () => {
    it('should filter by schoolLevelId via junction table', async () => {
      (prisma.course.findMany as jest.Mock).mockResolvedValue([]);

      await courseService.findAll({ schoolLevelId: 1 });

      expect(prisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            schoolLevels: { some: { schoolLevelId: 1 } },
          }),
        })
      );
    });

    it('should not include flat schoolLevelId filter in where clause', async () => {
      (prisma.course.findMany as jest.Mock).mockResolvedValue([]);

      await courseService.findAll({ schoolLevelId: 1 });

      expect(prisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.not.objectContaining({ schoolLevelId: expect.anything() }),
        })
      );
    });
  });

  describe('create', () => {
    it('should create a course without school levels', async () => {
      const mock = { courseId: 1, courseCode: 'MTH-001', courseName: 'Math 1', schoolLevels: [] };
      (prisma.course.create as jest.Mock).mockResolvedValue(mock);

      await courseService.create({ courseCode: 'MTH-001', courseName: 'Math 1' });

      expect(prisma.course.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.not.objectContaining({ schoolLevelId: expect.anything() }),
        })
      );
    });

    it('should create course with schoolLevelIds', async () => {
      const mock = { courseId: 1, courseCode: 'MTH-001', courseName: 'Math 1', schoolLevels: [] };
      (prisma.department.findUnique as jest.Mock).mockResolvedValue({
        departmentId: 1,
        schoolLevels: [{ schoolLevelId: 1 }, { schoolLevelId: 2 }],
      });
      (prisma.course.create as jest.Mock).mockResolvedValue(mock);

      await courseService.create({ courseCode: 'MTH-001', courseName: 'Math 1', departmentId: 1, schoolLevelIds: [1] });

      expect(prisma.course.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            schoolLevels: { create: [{ schoolLevelId: 1 }] },
          }),
        })
      );
    });

    it('should throw 422 when schoolLevelId not in department school levels', async () => {
      (prisma.department.findUnique as jest.Mock).mockResolvedValue({
        departmentId: 1,
        schoolLevels: [{ schoolLevelId: 1 }], // only Primary
      });

      await expect(
        courseService.create({ courseCode: 'MTH-001', courseName: 'Math 1', departmentId: 1, schoolLevelIds: [2] }) // Secondary not allowed
      ).rejects.toMatchObject({ statusCode: 422 });
    });
  });
});
