import { prisma } from '../lib/prisma';
import * as cglService from '../services/courseGradeLevel.service';

describe('CourseGradeLevel Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('listByCourse', () => {
    it('should return grade levels for a course', async () => {
      const mock = [{
        id: 1,
        courseId: 1,
        gradeLevelId: 2,
        gradeLevel: { gradeLevelId: 2, levelName: 'Grade 7', levelNumber: 1, schoolLevel: { schoolLevelId: 1, name: 'Secondary', type: 'Secondary' } },
      }];
      (prisma.courseGradeLevel.findMany as jest.Mock).mockResolvedValue(mock);

      const result = await cglService.listByCourse(1);

      expect(result).toEqual(mock);
      expect(prisma.courseGradeLevel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { courseId: 1 } })
      );
    });
  });

  describe('assign', () => {
    it('should create a CourseGradeLevel record', async () => {
      const mock = { id: 1, courseId: 1, gradeLevelId: 2 };
      (prisma.gradeLevel.findUnique as jest.Mock).mockResolvedValue({ schoolLevelId: 1 });
      (prisma.courseSchoolLevel.findFirst as jest.Mock).mockResolvedValue({ id: 1 }); // membership exists
      (prisma.courseGradeLevel.create as jest.Mock).mockResolvedValue(mock);

      const result = await cglService.assign(1, 2);

      expect(result).toEqual(mock);
      expect(prisma.courseGradeLevel.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: { courseId: 1, gradeLevelId: 2 } })
      );
    });

    it('should throw 409 when already assigned', async () => {
      (prisma.gradeLevel.findUnique as jest.Mock).mockResolvedValue({ schoolLevelId: 1 });
      (prisma.courseSchoolLevel.findFirst as jest.Mock).mockResolvedValue({ id: 1 });
      const prismaError = Object.assign(new Error('Unique constraint'), { code: 'P2002' });
      (prisma.courseGradeLevel.create as jest.Mock).mockRejectedValue(prismaError);

      await expect(cglService.assign(1, 2)).rejects.toMatchObject({ status: 409 });
    });

    it('should throw 422 when grade level school level not in course school levels', async () => {
      (prisma.gradeLevel.findUnique as jest.Mock).mockResolvedValue({ schoolLevelId: 2 });
      (prisma.courseSchoolLevel.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(cglService.assign(1, 2)).rejects.toMatchObject({ status: 422 });
    });
  });

  describe('unassign', () => {
    it('should delete the CourseGradeLevel record', async () => {
      (prisma.courseGradeLevel.deleteMany as jest.Mock).mockResolvedValue({ count: 1 });

      await cglService.unassign(1, 2);

      expect(prisma.courseGradeLevel.deleteMany).toHaveBeenCalledWith({
        where: { courseId: 1, gradeLevelId: 2 },
      });
    });
  });

  describe('listByGradeLevel', () => {
    it('should return courses for a grade level', async () => {
      const mock = [{
        id: 1,
        courseId: 3,
        gradeLevelId: 2,
        course: { courseId: 3, courseName: 'Math 1', courseCode: 'MTH-001', status: 'Active', credits: 3, isMandatory: false },
      }];
      (prisma.courseGradeLevel.findMany as jest.Mock).mockResolvedValue(mock);

      const result = await cglService.listByGradeLevel(2);

      expect(prisma.courseGradeLevel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { gradeLevelId: 2 } })
      );
      expect(result).toEqual(mock);
    });
  });
});
