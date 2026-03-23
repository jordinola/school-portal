import { prisma } from '../lib/prisma';
import * as slotService from '../services/scheduleSlot.service';

const mockClass = {
  classId: 1,
  academicYearId: 2,
  teacherId: 5,
  sectionId: 3,
  section: {
    gradeLevel: {
      schoolLevel: {
        recessStartTime: '10:00',
        recessEndTime: '10:30',
        recess2StartTime: null,
        recess2EndTime: null,
      },
    },
  },
};

describe('ScheduleSlot Service', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('createSlot', () => {
    it('should create a slot when no conflicts exist', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.scheduleSlot.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.scheduleSlot.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.scheduleSlot.create as jest.Mock).mockResolvedValue({ scheduleSlotId: 1 });

      const result = await slotService.createSlot(1, {
        dayOfWeek: 'Monday',
        startTime: '08:00',
        endTime: '09:00',
      });

      expect(result).toMatchObject({ scheduleSlotId: 1 });
    });

    it('should reject with 422 when slot overlaps recess', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.scheduleSlot.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.scheduleSlot.findMany as jest.Mock).mockResolvedValue([]);

      await expect(
        slotService.createSlot(1, { dayOfWeek: 'Monday', startTime: '09:45', endTime: '10:15' })
      ).rejects.toMatchObject({ statusCode: 422, conflictError: 'RECESS_OVERLAP' });
    });

    it('should reject with 422 when slot overlaps second recess', async () => {
      const mockClassWith2Recesses = {
        ...mockClass,
        section: {
          gradeLevel: {
            schoolLevel: {
              recessStartTime: '10:00',
              recessEndTime: '10:30',
              recess2StartTime: '14:00',
              recess2EndTime: '14:20',
            },
          },
        },
      };
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClassWith2Recesses);
      (prisma.scheduleSlot.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.scheduleSlot.findMany as jest.Mock).mockResolvedValue([]);

      await expect(
        slotService.createSlot(1, { dayOfWeek: 'Monday', startTime: '13:50', endTime: '14:10' })
      ).rejects.toMatchObject({ statusCode: 422, conflictError: 'RECESS_OVERLAP' });
    });

    it('should reject with 422 on teacher conflict', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.scheduleSlot.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.scheduleSlot.findMany as jest.Mock).mockResolvedValue([
        {
          scheduleSlotId: 99,
          startTime: '08:00',
          endTime: '09:00',
          class: {
            teacherId: 5,
            sectionId: 99,
            academicYearId: 2,
            course: { courseName: 'Math' },
            section: { sectionName: 'A', gradeLevel: { levelName: '3rd Grade' } },
            teacher: { user: { firstName: 'Mr', lastName: 'García' } },
          },
        },
      ]);

      await expect(
        slotService.createSlot(1, { dayOfWeek: 'Monday', startTime: '08:00', endTime: '09:00' })
      ).rejects.toMatchObject({ statusCode: 422, conflictError: 'TEACHER_CONFLICT' });
    });

    it('should reject with 422 on section conflict', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.scheduleSlot.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.scheduleSlot.findMany as jest.Mock).mockResolvedValue([
        {
          scheduleSlotId: 98,
          startTime: '08:00',
          endTime: '09:00',
          class: {
            teacherId: 99, // different teacher — no TEACHER_CONFLICT
            sectionId: 3,  // same section — triggers SECTION_CONFLICT
            academicYearId: 2,
            course: { courseName: 'Science' },
            section: { sectionName: 'A', gradeLevel: { levelName: '3rd Grade' } },
            teacher: { user: { firstName: 'Ms', lastName: 'Torres' } },
          },
        },
      ]);

      await expect(
        slotService.createSlot(1, { dayOfWeek: 'Monday', startTime: '08:00', endTime: '09:00' })
      ).rejects.toMatchObject({ statusCode: 422, conflictError: 'SECTION_CONFLICT' });
    });

    it('should reject with 422 on duplicate slot (same classId + dayOfWeek)', async () => {
      (prisma.class.findUnique as jest.Mock).mockResolvedValue(mockClass);
      (prisma.scheduleSlot.findFirst as jest.Mock).mockResolvedValue({ scheduleSlotId: 50 });
      (prisma.scheduleSlot.findMany as jest.Mock).mockResolvedValue([]);

      await expect(
        slotService.createSlot(1, { dayOfWeek: 'Monday', startTime: '11:00', endTime: '12:00' })
      ).rejects.toMatchObject({ statusCode: 422, conflictError: 'DUPLICATE_SLOT' });
    });
  });

  describe('deleteSlot', () => {
    // The session-count guard is commented out in the service until ClassSession exists.
    // This test will be activated in the Class Sessions plan Task 1 Step 5.
    it.todo('should reject with 422 when ClassSessions exist');

    it('should delete slot when no sessions exist', async () => {
      (prisma.scheduleSlot.findUnique as jest.Mock).mockResolvedValue({ scheduleSlotId: 1, classId: 1 });
      (prisma.scheduleSlot.delete as jest.Mock).mockResolvedValue({ scheduleSlotId: 1 });

      await expect(slotService.deleteSlot(1, 1)).resolves.toBeDefined();
    });
  });
});
