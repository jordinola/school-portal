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
      // No current term — service uses an empty where clause
      (prisma.term.findFirst as jest.Mock).mockResolvedValue(null);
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
      (prisma.term.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.attendance.count as jest.Mock).mockResolvedValue(0);

      const result = await analyticsService.getAttendanceSummary();

      expect(result.attendanceRate).toBe(0);
    });
  });
});
