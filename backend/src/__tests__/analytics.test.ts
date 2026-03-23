/**
 * Analytics service unit tests.
 *
 * Tests the service functions that aggregate data across multiple Prisma models.
 * All Prisma calls are mocked via setup.ts so no database is required.
 */
import { prisma } from '../lib/prisma';
import * as analyticsService from '../services/analytics.service';

describe('Analytics Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── getAdminOverview ─────────────────────────────────────────────────────

  describe('getAdminOverview', () => {
    it('should return correctly shaped overview object with expected counts', async () => {
      // getAdminOverview calls five count() methods in parallel:
      // student.count(), teacher.count(), course.count(), class.count(),
      // enrollment.count({ where: { status: 'Enrolled' } })
      (prisma.student.count as jest.Mock).mockResolvedValue(50);
      (prisma.teacher.count as jest.Mock).mockResolvedValue(10);
      (prisma.course.count as jest.Mock).mockResolvedValue(20);
      (prisma.class.count as jest.Mock).mockResolvedValue(30);
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(45);

      const result = await analyticsService.getAdminOverview();

      expect(result).toEqual({
        totalStudents: 50,
        totalTeachers: 10,
        totalCourses: 20,
        totalClasses: 30,
        activeEnrollments: 45,
      });
    });

    it('should return zero counts when no records exist', async () => {
      (prisma.student.count as jest.Mock).mockResolvedValue(0);
      (prisma.teacher.count as jest.Mock).mockResolvedValue(0);
      (prisma.course.count as jest.Mock).mockResolvedValue(0);
      (prisma.class.count as jest.Mock).mockResolvedValue(0);
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(0);

      const result = await analyticsService.getAdminOverview();

      expect(result.totalStudents).toBe(0);
      expect(result.totalTeachers).toBe(0);
      expect(result.totalCourses).toBe(0);
      expect(result.totalClasses).toBe(0);
      expect(result.activeEnrollments).toBe(0);
    });

    it('should filter enrollments by Enrolled status', async () => {
      (prisma.student.count as jest.Mock).mockResolvedValue(5);
      (prisma.teacher.count as jest.Mock).mockResolvedValue(2);
      (prisma.course.count as jest.Mock).mockResolvedValue(3);
      (prisma.class.count as jest.Mock).mockResolvedValue(4);
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(10);

      await analyticsService.getAdminOverview();

      // Verify that enrollment.count was called with a status filter
      expect(prisma.enrollment.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'Enrolled' }),
        })
      );
    });
  });

  // ─── getGradeDistribution ─────────────────────────────────────────────────

  describe('getGradeDistribution', () => {
    it('should return five grade buckets', async () => {
      // The service fetches all graded entries and buckets them by percentage
      (prisma.grade.findMany as jest.Mock).mockResolvedValue([
        {
          pointsEarned: '90',
          assignment: { totalPoints: '100' },
        },
        {
          pointsEarned: '75',
          assignment: { totalPoints: '100' },
        },
        {
          pointsEarned: '55',
          assignment: { totalPoints: '100' },
        },
      ]);

      const result = await analyticsService.getGradeDistribution();

      expect(result).toHaveLength(5);
      const labels = result.map((b) => b.range.charAt(0));
      expect(labels).toEqual(['A', 'B', 'C', 'D', 'F']);

      const aCount = result.find((b) => b.range.startsWith('A'))?.count;
      const cCount = result.find((b) => b.range.startsWith('C'))?.count;
      const fCount = result.find((b) => b.range.startsWith('F'))?.count;
      expect(aCount).toBe(1); // 90% → A
      expect(cCount).toBe(1); // 75% → C
      expect(fCount).toBe(1); // 55% → F
    });

    it('should return all-zero buckets when no grades exist', async () => {
      (prisma.grade.findMany as jest.Mock).mockResolvedValue([]);

      const result = await analyticsService.getGradeDistribution();

      expect(result.every((b) => b.count === 0)).toBe(true);
    });
  });

  // ─── getAttendanceSummary ─────────────────────────────────────────────────

  describe('getAttendanceSummary', () => {
    it('should compute attendance rate as (present + late) / total * 100', async () => {
      const mockTerm = { termId: 1, isCurrent: true, startDate: new Date('2025-01-01'), endDate: new Date('2025-05-31') };
      (prisma.term.findFirst as jest.Mock).mockResolvedValue(mockTerm);
      // total=10, present=6, absent=2, late=2, excused=0
      (prisma.attendance.count as jest.Mock)
        .mockResolvedValueOnce(10) // totalRecords
        .mockResolvedValueOnce(6) // presentCount
        .mockResolvedValueOnce(2) // absentCount
        .mockResolvedValueOnce(2) // lateCount
        .mockResolvedValueOnce(0); // excusedCount

      const result = await analyticsService.getAttendanceSummary();

      // (6 + 2) / 10 * 100 = 80.00
      expect(result.attendanceRate).toBe(80);
      expect(result.totalRecords).toBe(10);
      expect(result.presentCount).toBe(6);
    });

    it('should return 0 attendance rate when there are no records', async () => {
      const mockTerm = { termId: 1, isCurrent: true, startDate: new Date('2025-01-01'), endDate: new Date('2025-05-31') };
      (prisma.term.findFirst as jest.Mock).mockResolvedValue(mockTerm);
      (prisma.attendance.count as jest.Mock).mockResolvedValue(0);

      const result = await analyticsService.getAttendanceSummary();

      expect(result.attendanceRate).toBe(0);
    });
  });

  // ─── getAttendanceSummary — empty database ────────────────────────────────

  describe('getAttendanceSummary — empty database', () => {
    it('should return zero counts and 0 attendanceRate when no records exist', async () => {
      const mockTerm = { termId: 1, isCurrent: true, startDate: new Date('2025-01-01'), endDate: new Date('2025-05-31') };
      (prisma.term.findFirst as jest.Mock).mockResolvedValue(mockTerm);
      (prisma.attendance.count as jest.Mock).mockResolvedValue(0);

      const result = await analyticsService.getAttendanceSummary();

      expect(result.totalRecords).toBe(0);
      expect(result.presentCount).toBe(0);
      expect(result.absentCount).toBe(0);
      expect(result.lateCount).toBe(0);
      expect(result.excusedCount).toBe(0);
      // Must not be NaN or Infinity — division by zero is guarded in the service
      expect(result.attendanceRate).toBe(0);
      expect(Number.isFinite(result.attendanceRate)).toBe(true);
      expect(Number.isNaN(result.attendanceRate)).toBe(false);
    });

    it('should scope attendance counts to the current term', async () => {
      const mockTerm = { termId: 7, isCurrent: true, startDate: new Date('2025-01-01'), endDate: new Date('2025-05-31') };
      (prisma.term.findFirst as jest.Mock).mockResolvedValue(mockTerm);
      (prisma.attendance.count as jest.Mock).mockResolvedValue(0);

      await analyticsService.getAttendanceSummary();

      const calls = (prisma.attendance.count as jest.Mock).mock.calls;
      for (const [args] of calls) {
        expect(args).toEqual(
          expect.objectContaining({
            where: expect.objectContaining({
              attendanceDate: expect.objectContaining({
                gte: mockTerm.startDate,
                lte: mockTerm.endDate,
              }),
            }),
          })
        );
      }
    });

    it('should return zero counts when no current term exists', async () => {
      (prisma.term.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await analyticsService.getAttendanceSummary();

      expect(result.totalRecords).toBe(0);
      expect(result.presentCount).toBe(0);
      expect(prisma.attendance.count).not.toHaveBeenCalled();
    });
  });

  // ─── getAdminOverview — empty database ───────────────────────────────────

  describe('getAdminOverview — empty database', () => {
    it('should return zero counts for all entities', async () => {
      (prisma.student.count as jest.Mock).mockResolvedValue(0);
      (prisma.teacher.count as jest.Mock).mockResolvedValue(0);
      (prisma.course.count as jest.Mock).mockResolvedValue(0);
      (prisma.class.count as jest.Mock).mockResolvedValue(0);
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(0);

      const result = await analyticsService.getAdminOverview();

      expect(result.totalStudents).toBe(0);
      expect(result.totalTeachers).toBe(0);
      expect(result.totalCourses).toBe(0);
      expect(result.totalClasses).toBe(0);
      expect(result.activeEnrollments).toBe(0);
    });
  });

  // ─── getEnrollmentTrend ───────────────────────────────────────────────────

  describe('getEnrollmentTrend', () => {
    it('should return an array of 6 monthly data points', async () => {
      // The service queries enrollment.count once per month for the last 6 months
      (prisma.enrollment.count as jest.Mock)
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(8)
        .mockResolvedValueOnce(12)
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(7)
        .mockResolvedValueOnce(10);

      const result = await analyticsService.getEnrollmentTrend();

      expect(result).toHaveLength(6);
      // Each point has a month label and a numeric count
      for (const point of result) {
        expect(typeof point.month).toBe('string');
        expect(point.month.length).toBeGreaterThan(0);
        expect(typeof point.count).toBe('number');
      }
      // Counts should match the mock values in order
      expect(result.map((p) => p.count)).toEqual([5, 8, 12, 3, 7, 10]);
    });

    it('should scope each count query to a single calendar month boundary', async () => {
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(0);

      await analyticsService.getEnrollmentTrend();

      const calls = (prisma.enrollment.count as jest.Mock).mock.calls;
      expect(calls).toHaveLength(6);
      // Each call must include a date range filter
      for (const [args] of calls) {
        expect(args).toEqual(
          expect.objectContaining({
            where: expect.objectContaining({
              enrollmentDate: expect.objectContaining({
                gte: expect.any(Date),
                lt: expect.any(Date),
              }),
            }),
          })
        );
      }
    });
  });

  // ─── getEnrollmentTrend — empty database ─────────────────────────────────

  describe('getEnrollmentTrend — empty database', () => {
    it('should return 6 points all with count 0 when no enrollments exist', async () => {
      (prisma.enrollment.count as jest.Mock).mockResolvedValue(0);

      const result = await analyticsService.getEnrollmentTrend();

      expect(result).toHaveLength(6);
      expect(result.every((p) => p.count === 0)).toBe(true);
    });
  });

  // ─── getGradeDistribution — empty database ────────────────────────────────

  describe('getGradeDistribution — empty database', () => {
    it('should return 5 buckets all with count 0 when no grades exist', async () => {
      (prisma.grade.findMany as jest.Mock).mockResolvedValue([]);

      const result = await analyticsService.getGradeDistribution();

      expect(result).toHaveLength(5);
      for (const bucket of result) {
        expect(bucket.count).toBe(0);
        expect(typeof bucket.range).toBe('string');
      }
    });

    it('should not throw when grade.findMany returns an empty array', async () => {
      (prisma.grade.findMany as jest.Mock).mockResolvedValue([]);

      await expect(analyticsService.getGradeDistribution()).resolves.not.toThrow();
    });
  });

  // ─── getTopClasses ────────────────────────────────────────────────────────

  describe('getTopClasses', () => {
    it('should return entries sorted by averageGrade descending', async () => {
      (prisma.class.findMany as jest.Mock).mockResolvedValue([
        {
          classId: 1,
          className: 'Math 101',
          course: { courseCode: 'MATH101' },
          enrollments: [
            {
              grades: [
                { pointsEarned: '80', assignment: { totalPoints: '100' } },
                { pointsEarned: '90', assignment: { totalPoints: '100' } },
              ],
            },
          ],
        },
        {
          classId: 2,
          className: 'Science 101',
          course: { courseCode: 'SCI101' },
          enrollments: [
            {
              grades: [
                { pointsEarned: '95', assignment: { totalPoints: '100' } },
              ],
            },
          ],
        },
      ]);

      const result = await analyticsService.getTopClasses();

      // Science 101 has average 95%, Math 101 has average 85%
      expect(result[0]?.classId).toBe(2);
      expect(result[1]?.classId).toBe(1);
      expect(result[0]?.averageGrade).toBeCloseTo(95);
      expect(result[1]?.averageGrade).toBeCloseTo(85);
    });

    it('should exclude classes with no enrolled students', async () => {
      (prisma.class.findMany as jest.Mock).mockResolvedValue([
        {
          classId: 1,
          className: 'Empty Class',
          course: { courseCode: 'EMP001' },
          enrollments: [], // no students
        },
        {
          classId: 2,
          className: 'Active Class',
          course: { courseCode: 'ACT001' },
          enrollments: [
            {
              grades: [{ pointsEarned: '70', assignment: { totalPoints: '100' } }],
            },
          ],
        },
      ]);

      const result = await analyticsService.getTopClasses();

      expect(result).toHaveLength(1);
      expect(result[0]?.classId).toBe(2);
    });

    it('should return 0 averageGrade for a class where no grades have been given', async () => {
      (prisma.class.findMany as jest.Mock).mockResolvedValue([
        {
          classId: 1,
          className: 'Ungraded Class',
          course: { courseCode: 'UNG001' },
          enrollments: [
            {
              grades: [], // enrolled but no grades yet
            },
          ],
        },
      ]);

      const result = await analyticsService.getTopClasses();

      expect(result).toHaveLength(1);
      expect(result[0]?.averageGrade).toBe(0);
      expect(Number.isNaN(result[0]?.averageGrade)).toBe(false);
    });

    it('should respect the limit parameter', async () => {
      const manyClasses = Array.from({ length: 10 }, (_, i) => ({
        classId: i + 1,
        className: `Class ${i + 1}`,
        course: { courseCode: `CRS${String(i + 1).padStart(3, '0')}` },
        enrollments: [
          {
            grades: [{ pointsEarned: String(60 + i), assignment: { totalPoints: '100' } }],
          },
        ],
      }));
      (prisma.class.findMany as jest.Mock).mockResolvedValue(manyClasses);

      const result = await analyticsService.getTopClasses(3);

      expect(result).toHaveLength(3);
    });
  });

  // ─── getTopClasses — empty database ──────────────────────────────────────

  describe('getTopClasses — empty database', () => {
    it('should return an empty array when no classes exist', async () => {
      (prisma.class.findMany as jest.Mock).mockResolvedValue([]);

      const result = await analyticsService.getTopClasses();

      expect(result).toEqual([]);
      expect(Array.isArray(result)).toBe(true);
    });

    it('should not throw when class.findMany returns an empty array', async () => {
      (prisma.class.findMany as jest.Mock).mockResolvedValue([]);

      await expect(analyticsService.getTopClasses()).resolves.not.toThrow();
    });
  });
});
