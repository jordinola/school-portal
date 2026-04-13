import request from 'supertest';
import { app } from '../app';
import { prisma } from '../lib/prisma';
import * as gradeLevelService from '../services/gradeLevel.service';
import * as jwtUtils from '../utils/jwt';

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

  describe('findAll with academicYearId', () => {
    it('should include filtered section count when academicYearId provided', async () => {
      (prisma.gradeLevel.findMany as jest.Mock).mockResolvedValue([]);
      await gradeLevelService.findAll({ academicYearId: 5 });
      expect(prisma.gradeLevel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            _count: { select: { sections: { where: { academicYearId: 5 } } } },
          }),
        })
      );
    });
  });

  describe('create', () => {
    it('should create a grade level with required fields', async () => {
      const mock = { gradeLevelId: 1, schoolLevelId: 1, levelNumber: 1, levelName: '1st Grade' };
      (prisma.gradeLevel.create as jest.Mock).mockResolvedValue(mock);

      const result = await gradeLevelService.create({ schoolLevelId: 1, levelNumber: 1, levelName: '1st Grade' });

      expect(result).toEqual(mock);
      expect(prisma.gradeLevel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { schoolLevelId: 1, levelNumber: 1, levelName: '1st Grade' },
        })
      );
    });
  });

  describe('update', () => {
    it('should update levelName', async () => {
      const mock = { gradeLevelId: 1, schoolLevelId: 1, levelNumber: 1, levelName: 'First Grade' };
      (prisma.gradeLevel.update as jest.Mock).mockResolvedValue(mock);

      const result = await gradeLevelService.update(1, { levelName: 'First Grade' });

      expect(result.levelName).toBe('First Grade');
      expect(prisma.gradeLevel.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { gradeLevelId: 1 } })
      );
    });
  });

  describe('remove', () => {
    it('should delete grade level when no sections exist', async () => {
      (prisma.section.count as jest.Mock).mockResolvedValue(0);
      (prisma.gradeLevel.delete as jest.Mock).mockResolvedValue({ gradeLevelId: 1 });

      await gradeLevelService.remove(1);

      expect(prisma.gradeLevel.delete).toHaveBeenCalledWith({ where: { gradeLevelId: 1 } });
    });

    it('should throw 409 when sections exist', async () => {
      (prisma.section.count as jest.Mock).mockResolvedValue(2);

      await expect(gradeLevelService.remove(1)).rejects.toMatchObject({ statusCode: 409 });
    });
  });

  describe('findEligibleStudents', () => {
    it('should return enrolled students not yet assigned to this grade level', async () => {
      const mockSections = [{ sectionId: 10 }, { sectionId: 11 }];
      const mockStudents = [{ studentId: 1, studentNumber: 'STU-001', status: 'Active', user: { firstName: 'Ana', lastName: 'Lopez' } }];
      (prisma.section.findMany as jest.Mock).mockResolvedValue(mockSections);
      (prisma.student.findMany as jest.Mock).mockResolvedValue(mockStudents);

      const result = await gradeLevelService.findEligibleStudents(1, 3);

      expect(result).toEqual(mockStudents);
      expect(prisma.section.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { gradeLevelId: 1, academicYearId: 3 } })
      );
      expect(prisma.student.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'Active',
            gradeLevelHistories: {
              some: { academicYearId: 3 },
              none: { sectionId: { in: [10, 11] } },
            },
          }),
        })
      );
    });
  });

});

describe('POST /api/grade-levels/:id/courses', () => {
  beforeEach(() => jest.clearAllMocks());

  it('should return 201 when course is successfully assigned', async () => {
    jest.spyOn(jwtUtils, 'verifyToken').mockReturnValue({ userId: 1, roles: ['Administrator'] });
    (prisma.gradeLevel.findUnique as jest.Mock).mockResolvedValue({ schoolLevelId: 1 });
    (prisma.courseSchoolLevel.findFirst as jest.Mock).mockResolvedValue({ id: 1 });
    (prisma.courseGradeLevel.create as jest.Mock).mockResolvedValue({ id: 1, courseId: 3, gradeLevelId: 2 });

    const res = await request(app)
      .post('/api/grade-levels/2/courses')
      .set('Authorization', 'Bearer test-token')
      .send({ courseId: 3 });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ courseId: 3, gradeLevelId: 2 });
  });

  it('should return 400 when courseId is missing', async () => {
    jest.spyOn(jwtUtils, 'verifyToken').mockReturnValue({ userId: 1, roles: ['Administrator'] });

    const res = await request(app)
      .post('/api/grade-levels/2/courses')
      .set('Authorization', 'Bearer test-token')
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('courseId is required');
  });

  it('should return 400 when courseId is 0 or negative', async () => {
    const mockUser = { userId: 1, username: 'admin', roles: [{ role: { name: 'Administrator' } }] };
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
    jest.spyOn(jwtUtils, 'verifyToken').mockReturnValue({ userId: 1, roles: ['Administrator'] });

    const res = await request(app)
      .post('/api/grade-levels/2/courses')
      .set('Authorization', 'Bearer test-token')
      .send({ courseId: 0 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('courseId is required');
  });
});
