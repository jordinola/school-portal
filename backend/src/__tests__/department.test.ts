import { prisma } from '../lib/prisma';
import * as departmentService from '../services/department.service';

describe('Department Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('findAll', () => {
    it('should return departments with courseCount', async () => {
      const mock = [{
        departmentId: 1,
        departmentName: 'Mathematics',
        _count: { courses: 4 },
        head: null,
        schoolLevel: null,
      }];
      (prisma.department.findMany as jest.Mock).mockResolvedValue(mock);

      const result = await departmentService.findAll();

      expect(result).toEqual(mock);
      expect(prisma.department.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            _count: { select: { courses: true } },
          }),
        })
      );
    });
  });

  describe('findById', () => {
    it('should return department with courses array', async () => {
      const mock = {
        departmentId: 1,
        departmentName: 'Mathematics',
        courses: [{ courseId: 1, courseName: 'Math 1', courseCode: 'MTH-001', status: 'Active' }],
        head: null,
        schoolLevel: null,
      };
      (prisma.department.findUnique as jest.Mock).mockResolvedValue(mock);

      const result = await departmentService.findById(1);

      expect(result).toEqual(mock);
      expect(prisma.department.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { departmentId: 1 },
          include: expect.objectContaining({ courses: expect.objectContaining({}) }),
        })
      );
    });

    it('should return null when not found', async () => {
      (prisma.department.findUnique as jest.Mock).mockResolvedValue(null);
      const result = await departmentService.findById(99);
      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create a department', async () => {
      const mock = { departmentId: 1, departmentName: 'Science', description: null, schoolLevelId: null, departmentHead: null };
      (prisma.department.create as jest.Mock).mockResolvedValue(mock);

      const result = await departmentService.create({ departmentName: 'Science' });

      expect(result.departmentName).toBe('Science');
      expect(prisma.department.create).toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should throw 409 when department has courses', async () => {
      (prisma.course.count as jest.Mock).mockResolvedValue(3);

      await expect(departmentService.remove(1)).rejects.toMatchObject({
        status: 409,
        message: expect.stringContaining('courses'),
      });
    });

    it('should delete when no courses exist', async () => {
      (prisma.course.count as jest.Mock).mockResolvedValue(0);
      (prisma.department.delete as jest.Mock).mockResolvedValue({ departmentId: 1 });

      await departmentService.remove(1);

      expect(prisma.department.delete).toHaveBeenCalledWith({ where: { departmentId: 1 } });
    });
  });
});
