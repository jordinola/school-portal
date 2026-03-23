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

    it('should throw 409 when tutorId is already assigned to another section in the same academic year', async () => {
      (prisma.section.findFirst as jest.Mock).mockResolvedValue({ sectionId: 2, tutorId: 5, academicYearId: 1 });

      await expect(
        sectionService.create({ gradeLevelId: 1, academicYearId: 1, sectionName: 'B', tutorId: 5 })
      ).rejects.toMatchObject({ statusCode: 409 });

      expect(prisma.section.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('should assign a tutor by updating tutorId', async () => {
      const mockSection = { sectionId: 1, academicYearId: 1 };
      (prisma.section.findUnique as jest.Mock).mockResolvedValue(mockSection);
      (prisma.section.findFirst as jest.Mock).mockResolvedValue(null);
      const updated = { sectionId: 1, gradeLevelId: 1, academicYearId: 1, sectionName: 'A', tutorId: 5 };
      (prisma.section.update as jest.Mock).mockResolvedValue(updated);

      const result = await sectionService.update(1, { tutorId: 5 });
      expect(result.tutorId).toBe(5);
    });

    it('should throw 409 when tutorId is already assigned to a different section in the same academic year', async () => {
      (prisma.section.findUnique as jest.Mock).mockResolvedValue({ sectionId: 1, academicYearId: 1 });
      (prisma.section.findFirst as jest.Mock).mockResolvedValue({ sectionId: 2, tutorId: 5, academicYearId: 1 });

      await expect(sectionService.update(1, { tutorId: 5 })).rejects.toMatchObject({ statusCode: 409 });

      expect(prisma.section.update).not.toHaveBeenCalled();
    });

    it('should succeed when re-saving the same tutor on the same section', async () => {
      (prisma.section.findUnique as jest.Mock).mockResolvedValue({ sectionId: 1, academicYearId: 1 });
      // findFirst returns null because the NOT: { sectionId: 1 } excludes the current section
      (prisma.section.findFirst as jest.Mock).mockResolvedValue(null);
      const updated = { sectionId: 1, gradeLevelId: 1, academicYearId: 1, sectionName: 'A', tutorId: 5 };
      (prisma.section.update as jest.Mock).mockResolvedValue(updated);

      const result = await sectionService.update(1, { tutorId: 5 });
      expect(result.tutorId).toBe(5);
    });

    it('should skip tutor conflict check when tutorId is null (unassigning)', async () => {
      const updated = { sectionId: 1, gradeLevelId: 1, academicYearId: 1, sectionName: 'A', tutorId: null };
      (prisma.section.update as jest.Mock).mockResolvedValue(updated);

      const result = await sectionService.update(1, { tutorId: null });
      expect(result.tutorId).toBeNull();
      expect(prisma.section.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('remove (guarded)', () => {
    it('should throw 409 when students are assigned to the section', async () => {
      (prisma.studentGradeLevelHistory.count as jest.Mock).mockResolvedValue(3);

      await expect(sectionService.remove(1)).rejects.toMatchObject({ statusCode: 409 });
    });

    it('should delete section when no students are assigned', async () => {
      (prisma.studentGradeLevelHistory.count as jest.Mock).mockResolvedValue(0);
      (prisma.section.delete as jest.Mock).mockResolvedValue({ sectionId: 1 });

      await sectionService.remove(1);

      expect(prisma.section.delete).toHaveBeenCalledWith({ where: { sectionId: 1 } });
    });
  });

  describe('findStudents', () => {
    it('should return history records with student info for the section', async () => {
      const mock = [{ historyId: 1, studentId: 1, sectionId: 2, student: { studentNumber: 'STU-001', user: { firstName: 'Ana', lastName: 'Lopez' } } }];
      (prisma.studentGradeLevelHistory.findMany as jest.Mock).mockResolvedValue(mock);

      const result = await sectionService.findStudents(2);

      expect(result).toEqual(mock);
      expect(prisma.studentGradeLevelHistory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { sectionId: 2 } })
      );
    });
  });

  describe('assignStudent', () => {
    it('should update the sectionId when student is enrolled in a different section', async () => {
      const mockSection = { sectionId: 2, academicYearId: 1 };
      const existingHistory = { historyId: 99, sectionId: 7 }; // different section
      const updated = { historyId: 99, studentId: 5, sectionId: 2, academicYearId: 1, status: 'InProgress' };
      (prisma.section.findUnique as jest.Mock).mockResolvedValue(mockSection);
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(existingHistory);
      (prisma.studentGradeLevelHistory.update as jest.Mock).mockResolvedValue(updated);

      const result = await sectionService.assignStudent(2, 5);

      expect(result).toEqual(updated);
      expect(prisma.studentGradeLevelHistory.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { historyId: 99 },
          data: { sectionId: 2 },
        })
      );
    });

    it('should throw 400 if student has no enrollment for this academic year', async () => {
      const mockSection = { sectionId: 2, academicYearId: 1 };
      (prisma.section.findUnique as jest.Mock).mockResolvedValue(mockSection);
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(sectionService.assignStudent(2, 5)).rejects.toMatchObject({ statusCode: 400 });
    });

    it('should throw 409 if student is already in this exact section', async () => {
      const mockSection = { sectionId: 2, academicYearId: 1 };
      (prisma.section.findUnique as jest.Mock).mockResolvedValue(mockSection);
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue({ historyId: 99, sectionId: 2 });

      await expect(sectionService.assignStudent(2, 5)).rejects.toMatchObject({ statusCode: 409 });
    });

    it('should throw 404 if section not found', async () => {
      (prisma.section.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(sectionService.assignStudent(99, 5)).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('reassignStudent', () => {
    it('should update sectionId on existing history record', async () => {
      const existing = { historyId: 1, studentId: 5, sectionId: 2, academicYearId: 1 };
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(existing);
      const updated = { ...existing, sectionId: 3 };
      (prisma.studentGradeLevelHistory.update as jest.Mock).mockResolvedValue(updated);

      const result = await sectionService.reassignStudent(2, 5, 3);

      expect(result.sectionId).toBe(3);
      expect(prisma.studentGradeLevelHistory.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { historyId: 1 },
          data: { sectionId: 3 },
        })
      );
    });

    it('should throw 404 if no history record found for student in section', async () => {
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(sectionService.reassignStudent(2, 5, 3)).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('unassignStudent', () => {
    it('should delete the history record for the student in the section', async () => {
      const existing = { historyId: 7 };
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(existing);
      (prisma.studentGradeLevelHistory.delete as jest.Mock).mockResolvedValue(existing);

      await sectionService.unassignStudent(2, 5);

      expect(prisma.studentGradeLevelHistory.delete).toHaveBeenCalledWith({ where: { historyId: 7 } });
    });

    it('should throw 404 if no assignment exists', async () => {
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(sectionService.unassignStudent(2, 5)).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('syncEnrollments', () => {
    it('should return 404 when section not found', async () => {
      (prisma.section.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(sectionService.syncEnrollments(1)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('should upsert enrolled status for InProgress students', async () => {
      (prisma.section.findUnique as jest.Mock).mockResolvedValue({
        sectionId: 1,
        academicYearId: 1,
        classes: [{ classId: 100 }],
      });
      (prisma.studentGradeLevelHistory.findMany as jest.Mock).mockResolvedValue([
        { studentId: 10, status: 'InProgress' },
      ]);
      (prisma.$transaction as jest.Mock).mockImplementation(async (fn: Function) => fn(prisma));
      (prisma.enrollment.upsert as jest.Mock).mockResolvedValue({});
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(1);
      (prisma.class.update as jest.Mock).mockResolvedValue({});

      const result = await sectionService.syncEnrollments(1);

      expect(prisma.enrollment.upsert).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject({ synced: 1, classesUpdated: 1 });
    });

    it('should updateMany to Dropped for non-InProgress students', async () => {
      (prisma.section.findUnique as jest.Mock).mockResolvedValue({
        sectionId: 1,
        academicYearId: 1,
        classes: [{ classId: 100 }],
      });
      (prisma.studentGradeLevelHistory.findMany as jest.Mock).mockResolvedValue([
        { studentId: 10, status: 'Completed' },
      ]);
      (prisma.$transaction as jest.Mock).mockImplementation(async (fn: Function) => fn(prisma));
      (prisma.enrollment.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(0);
      (prisma.class.update as jest.Mock).mockResolvedValue({});

      const result = await sectionService.syncEnrollments(1);

      expect(prisma.enrollment.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: 'Dropped' } })
      );
      expect(result).toMatchObject({ synced: 1, classesUpdated: 1 });
    });
  });
});
