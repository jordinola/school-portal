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

  // ─── getStudentAssignments ─────────────────────────────────────────────────

  describe('getStudentAssignments', () => {
    const mockStudent = { studentId: 42 };

    const mockEnrollments = [
      {
        enrollmentId: 1,
        class: { classId: 10, course: { courseName: 'Math' } },
      },
    ];

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const futureDate = new Date(today);
    futureDate.setDate(futureDate.getDate() + 7);
    const pastDate = new Date(today);
    pastDate.setDate(pastDate.getDate() - 3);

    const mockAssignments = [
      { assignmentId: 1, title: 'Pending HW', assignmentType: 'Homework', dueDate: futureDate, classId: 10 },
      { assignmentId: 2, title: 'Past HW', assignmentType: 'Homework', dueDate: pastDate, classId: 10 },
      { assignmentId: 3, title: 'Graded Quiz', assignmentType: 'Quiz', dueDate: null, classId: 10 },
    ];

    const mockGrades = [
      { assignmentId: 3, score: '15' },
    ];

    beforeEach(() => {
      (prisma.student.findFirst as jest.Mock).mockResolvedValue(mockStudent);
      (prisma.enrollment.findMany as jest.Mock).mockResolvedValue(mockEnrollments);
      (prisma.assignment.findMany as jest.Mock).mockResolvedValue(mockAssignments);
      (prisma.grade.findMany as jest.Mock).mockResolvedValue(mockGrades);
    });

    it('returns pending assignments (no score and not past due)', async () => {
      const result = await studentService.getStudentAssignments(99, 'pending');
      expect(result.map((r) => r.assignmentId)).toContain(1);
      expect(result.map((r) => r.assignmentId)).not.toContain(2);
      expect(result.map((r) => r.assignmentId)).not.toContain(3);
    });

    it('returns past assignments (has score or past due date)', async () => {
      const result = await studentService.getStudentAssignments(99, 'past');
      expect(result.map((r) => r.assignmentId)).toContain(2);
      expect(result.map((r) => r.assignmentId)).toContain(3);
      expect(result.map((r) => r.assignmentId)).not.toContain(1);
    });

    it('throws if student not found', async () => {
      (prisma.student.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(studentService.getStudentAssignments(999, 'pending')).rejects.toThrow('Student not found');
    });
  });

  // ─── getStudentSchedule ────────────────────────────────────────────────────

  describe('getStudentSchedule', () => {
    const mockStudent = { studentId: 42 };
    const mockEnrollments = [{ class: { classId: 10 } }];
    const mockSlots = [
      {
        scheduleSlotId: 1,
        classId: 10,
        dayOfWeek: 'Monday',
        startTime: '08:00',
        endTime: '09:00',
        roomNumber: '101',
        class: {
          classId: 10,
          course: { courseId: 5, courseName: 'Math' },
          teacher: { teacherId: 3, user: { firstName: 'Ana', lastName: 'García' } },
        },
      },
    ];
    const mockHistory = {
      historyId: 1,
      section: {
        gradeLevel: {
          schoolLevel: {
            recessStartTime: '10:00',
            recessEndTime: '10:20',
            recess2StartTime: '12:30',
            recess2EndTime: '13:00',
          },
        },
      },
    };

    beforeEach(() => {
      (prisma.student.findFirst as jest.Mock).mockResolvedValue(mockStudent);
      (prisma.enrollment.findMany as jest.Mock).mockResolvedValue(mockEnrollments);
    });

    it('returns slots and recess times from school level', async () => {
      (prisma.scheduleSlot.findMany as jest.Mock).mockResolvedValue(mockSlots);
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(mockHistory);

      const result = await studentService.getStudentSchedule(99);
      expect(result.slots).toHaveLength(1);
      expect(result.recessStartTime).toBe('10:00');
      expect(result.recessEndTime).toBe('10:20');
      expect(result.recess2StartTime).toBe('12:30');
      expect(result.recess2EndTime).toBe('13:00');
    });

    it('returns null recess times when no grade level history exists', async () => {
      (prisma.scheduleSlot.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.studentGradeLevelHistory.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await studentService.getStudentSchedule(99);
      expect(result.recessStartTime).toBeNull();
    });

    it('throws if student not found', async () => {
      (prisma.student.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(studentService.getStudentSchedule(999)).rejects.toThrow('Student not found');
    });
  });

  // ─── getStudentClasses ────────────────────────────────────────────────────

  describe('getStudentClasses', () => {
    it('should throw when no student record exists for the userId', async () => {
      (prisma.student.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(studentService.getStudentClasses(99)).rejects.toThrow('Student not found');
    });

    it('should return mapped class list for enrolled student', async () => {
      (prisma.student.findUnique as jest.Mock).mockResolvedValue({ studentId: 5 });
      (prisma.enrollment.findMany as jest.Mock).mockResolvedValue([
        {
          enrollmentId: 10,
          enrollmentDate: new Date('2026-01-10'),
          class: {
            classId: 1,
            className: 'Math 10-A',
            currentEnrollment: 25,
            course: { courseId: 2, courseName: 'Mathematics', courseCode: 'MATH10' },
            teacher: { teacherId: 3, user: { firstName: 'Ana', lastName: 'Garcia' } },
            section: { sectionId: 4, sectionName: 'A', gradeLevel: { gradeLevelId: 5, levelName: 'Grade 10' } },
            academicYear: { academicYearId: 1, yearName: '2025-2026' },
            scheduleSlots: [],
          },
        },
      ]);

      const result = await studentService.getStudentClasses(7);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        enrollmentId: 10,
        classId: 1,
        className: 'Math 10-A',
      });
      expect(prisma.enrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ studentId: 5 }),
        })
      );
    });
  });

  // ─── getStudentSessionAttendance ──────────────────────────────────────────

  describe('getStudentSessionAttendance', () => {
    it('should throw when no student record exists for the userId', async () => {
      (prisma.student.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(studentService.getStudentSessionAttendance(99, 1)).rejects.toThrow(
        'Student not found',
      );
    });

    it('should return { status: null } when the session does not exist', async () => {
      (prisma.student.findUnique as jest.Mock).mockResolvedValue({ studentId: 5 });
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await studentService.getStudentSessionAttendance(7, 999);
      expect(result).toEqual({ status: null });
    });

    it('should return { status: null } when student is not enrolled in the session class', async () => {
      (prisma.student.findUnique as jest.Mock).mockResolvedValue({ studentId: 5 });
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue({
        classSessionId: 1,
        scheduleSlotId: 10,
        date: new Date('2026-02-01'),
        scheduleSlot: { classId: 3 },
      });
      (prisma.enrollment.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await studentService.getStudentSessionAttendance(7, 1);
      expect(result).toEqual({ status: null });
    });

    it('should return the attendance status when a record exists', async () => {
      (prisma.student.findUnique as jest.Mock).mockResolvedValue({ studentId: 5 });
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue({
        classSessionId: 1,
        scheduleSlotId: 10,
        date: new Date('2026-02-01'),
        scheduleSlot: { classId: 3 },
      });
      (prisma.enrollment.findFirst as jest.Mock).mockResolvedValue({ enrollmentId: 20 });
      (prisma.attendance.findFirst as jest.Mock).mockResolvedValue({ status: 'Present' });

      const result = await studentService.getStudentSessionAttendance(7, 1);
      expect(result).toEqual({ status: 'Present' });
    });

    it('should return { status: null } when enrollment exists but no attendance record', async () => {
      (prisma.student.findUnique as jest.Mock).mockResolvedValue({ studentId: 5 });
      (prisma.classSession.findUnique as jest.Mock).mockResolvedValue({
        classSessionId: 2,
        scheduleSlotId: 11,
        date: new Date('2026-02-05'),
        scheduleSlot: { classId: 4 },
      });
      (prisma.enrollment.findFirst as jest.Mock).mockResolvedValue({ enrollmentId: 21 });
      (prisma.attendance.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await studentService.getStudentSessionAttendance(7, 2);
      expect(result).toEqual({ status: null });
    });
  });

  // ─── getStudentCourses ─────────────────────────────────────────────────────

  describe('getStudentCourses', () => {
    const mockStudent = { studentId: 42 };
    const mockEnrollments = [
      {
        finalGrade: 'A',
        class: {
          classId: 10,
          course: { courseId: 5, courseName: 'Mathematics' },
          teacher: { user: { firstName: 'Ana', lastName: 'García' } },
        },
      },
      {
        finalGrade: null,
        class: {
          classId: 11,
          course: { courseId: 6, courseName: 'Science' },
          teacher: { user: { firstName: 'Luis', lastName: 'Pérez' } },
        },
      },
    ];

    beforeEach(() => {
      (prisma.student.findFirst as jest.Mock).mockResolvedValue(mockStudent);
      (prisma.enrollment.findMany as jest.Mock).mockResolvedValue(mockEnrollments);
    });

    it('returns course items with teacherName and currentGrade', async () => {
      const result = await studentService.getStudentCourses(99);
      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({
        courseId: 5,
        courseName: 'Mathematics',
        teacherName: 'Ana García',
        currentGrade: 'A',
      });
      expect(result[1]!.currentGrade).toBeNull();
    });

    it('throws if student not found', async () => {
      (prisma.student.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(studentService.getStudentCourses(999)).rejects.toThrow('Student not found');
    });
  });
});
