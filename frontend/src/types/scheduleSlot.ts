export type DayOfWeek = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday';

export interface ScheduleSlot {
  scheduleSlotId: number;
  classId: number;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  roomNumber: string | null;
  class: {
    classId: number;
    course: { courseId: number; courseName: string };
    teacher: { teacherId: number; user: { firstName: string; lastName: string } };
  };
}

export interface CreateSlotForm {
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  roomNumber?: string;
}

export interface SlotConflictError {
  error: 'TEACHER_CONFLICT' | 'SECTION_CONFLICT' | 'RECESS_OVERLAP' | 'DUPLICATE_SLOT';
  message: string;
  detail: Record<string, string>;
}

export interface ActivatePreflightResult {
  sectionsWithNoSchedule: Array<{
    sectionId: number;
    sectionName: string;
    gradeLevelName: string;
  }>;
  totalSectionsToEnroll: number;
  totalStudentsToEnroll: number;
}
