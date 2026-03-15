/**
 * Student service unit tests.
 *
 * These test the service layer in isolation — no Express layer involved.
 * Prisma is mocked globally via setup.ts.
 */
import { prisma } from '../lib/prisma';
import * as studentService from '../services/student.service';

describe('Student Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── findAll ───────────────────────────────────────────────────────────────

  describe('findAll', () => {
    it('should return paginated students with correct metadata', async () => {
      const mockStudents = [
        {
          studentId: 1,
          studentNumber: 'STU001',
          user: { firstName: 'John', lastName: 'Doe', email: 'john@test.com' },
        },
      ];
      (prisma.student.findMany as jest.Mock).mockResolvedValue(mockStudents);
      (prisma.student.count as jest.Mock).mockResolvedValue(1);

      const result = await studentService.findAll({ page: 1, limit: 10 });

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(10);
      expect(result.hasMore).toBe(false);
    });

    it('should compute the correct skip value for page 2', async () => {
      (prisma.student.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.student.count as jest.Mock).mockResolvedValue(25);

      await studentService.findAll({ page: 2, limit: 10 });

      expect(prisma.student.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 10, take: 10 })
      );
    });

    it('should use default page=1 and limit=20 when not specified', async () => {
      (prisma.student.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.student.count as jest.Mock).mockResolvedValue(0);

      await studentService.findAll();

      expect(prisma.student.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 20 })
      );
    });

    it('should apply a nested search filter under `user` when search is provided', async () => {
      (prisma.student.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.student.count as jest.Mock).mockResolvedValue(0);

      await studentService.findAll({ search: 'john', page: 1, limit: 10 });

      // The service builds: where.user = { OR: [...firstName, ...lastName, ...email] }
      expect(prisma.student.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            user: expect.objectContaining({
              OR: expect.arrayContaining([
                expect.objectContaining({ firstName: expect.any(Object) }),
                expect.objectContaining({ lastName: expect.any(Object) }),
                expect.objectContaining({ email: expect.any(Object) }),
              ]),
            }),
          }),
        })
      );
    });

    it('should apply a status filter when provided', async () => {
      (prisma.student.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.student.count as jest.Mock).mockResolvedValue(0);

      await studentService.findAll({ status: 'Active', page: 1, limit: 10 });

      expect(prisma.student.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'Active' }),
        })
      );
    });

    it('should pass both count and findMany the same where clause', async () => {
      (prisma.student.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.student.count as jest.Mock).mockResolvedValue(3);

      await studentService.findAll({ gradeLevel: 'Grade 10', page: 1, limit: 5 });

      const findManyCall = (prisma.student.findMany as jest.Mock).mock.calls[0]?.[0] as {
        where: Record<string, unknown>;
      };
      const countCall = (prisma.student.count as jest.Mock).mock.calls[0]?.[0] as {
        where: Record<string, unknown>;
      };

      expect(findManyCall.where).toEqual(countCall.where);
    });
  });

  // ─── findById ─────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('should throw when the student does not exist', async () => {
      // The service throws 'Student not found' — it does NOT return null.
      (prisma.student.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(studentService.findById(999)).rejects.toThrow('Student not found');
    });

    it('should return the student record when found', async () => {
      const mockStudent = {
        studentId: 1,
        studentNumber: 'STU001',
        user: { firstName: 'Jane', lastName: 'Smith' },
        parents: [],
        enrollments: [],
      };
      (prisma.student.findUnique as jest.Mock).mockResolvedValue(mockStudent);

      const result = await studentService.findById(1);

      expect(result).toEqual(mockStudent);
      expect(prisma.student.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { studentId: 1 } })
      );
    });
  });

  // ─── resetPassword ────────────────────────────────────────────────────────

  describe('resetPassword', () => {
    it('should hash a new temp password and update the user record', async () => {
      (prisma.student.findUnique as jest.Mock).mockResolvedValue({
        studentId: 1,
        userId: 99,
        user: { userId: 99 },
      });
      (prisma.user.update as jest.Mock).mockResolvedValue({ userId: 99 });

      const result = await studentService.resetPassword(1);

      expect(result.tempPassword).toBeDefined();
      expect(typeof result.tempPassword).toBe('string');
      expect(result.tempPassword.length).toBeGreaterThan(0);
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 99 },
          data: expect.objectContaining({ passwordHash: expect.any(String) }),
        })
      );
    });

    it('should throw if student not found', async () => {
      (prisma.student.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(studentService.resetPassword(999)).rejects.toThrow('Student not found');
    });
  });

  // ─── getEnrollmentStatus ──────────────────────────────────────────────────

  describe('getEnrollmentStatus', () => {
    it('should return null when student has no history for the given year', async () => {
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(null);
      const result = await studentService.getEnrollmentStatus(1, 5);
      expect(result).toBeNull();
    });

    it('should return formatted enrollment when found', async () => {
      const mock = {
        historyId: 10,
        status: 'InProgress',
        paymentProofUrl: 'http://localhost:4000/uploads/receipt.jpg',
        section: {
          sectionName: 'A',
          gradeLevel: { levelName: 'Grade 10', schoolLevel: { name: 'Secondary' } },
        },
      };
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(mock);

      const result = await studentService.getEnrollmentStatus(1, 3);
      expect(result).toMatchObject({
        historyId: 10,
        gradeLevel: 'Grade 10 — Secondary',
        section: 'A',
        status: 'InProgress',
        paymentProofUrl: 'http://localhost:4000/uploads/receipt.jpg',
      });
    });
  });

  // ─── remove ───────────────────────────────────────────────────────────────

  describe('remove', () => {
    it('should throw when student does not exist', async () => {
      (prisma.student.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(studentService.remove(999)).rejects.toThrow('Student not found');
    });

    it('should set status to Dropped when student exists', async () => {
      (prisma.student.findUnique as jest.Mock).mockResolvedValue({
        studentId: 1,
        userId: 10,
        status: 'Active',
      });
      (prisma.student.update as jest.Mock).mockResolvedValue({ studentId: 1, status: 'Dropped' });

      await studentService.remove(1);

      expect(prisma.student.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { studentId: 1 },
          data: { status: 'Dropped' },
        })
      );
    });
  });
});
