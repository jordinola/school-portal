export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';

export interface ClassSession {
  classSessionId: number;
  scheduleSlotId: number;
  date: string;          // ISO date string
  topic: string | null;
  notes: string | null;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
  _count?: { assignments: number };
}

export interface ClassSessionDetail extends ClassSession {
  assignments: SessionAssignment[];
  materials: SessionMaterial[];
}

export interface SessionAssignment {
  assignmentId: number;
  title: string;
  assignmentType: string | null;
  dueDate: string | null;
  totalPoints: string;
}

export interface SessionMaterial {
  materialId: number;
  title: string;
  materialType: 'BookPages' | 'Presentation' | 'Link' | 'PDF' | 'Document' | string;
  fileUrl: string | null;
  externalUrl: string | null;
  notes: string | null;        // new: book page reference text
  createdAt: string;
}

export interface AddSessionMaterialForm {
  type: 'BookPages' | 'Presentation' | 'Link';
  title: string;
  notes?: string;
  externalUrl?: string;
}

export interface AttendanceRosterEntry {
  enrollmentId: number;
  studentId: number;
  studentName: string;
  status: AttendanceStatus | null;
}

export interface AttendanceRoster {
  date: string;
  roster: AttendanceRosterEntry[];
}

export interface CreateSessionForm {
  date: string;
  topic?: string;
  notes?: string;
}

export interface ClassDetail {
  classId: number;
  className: string;
  maxCapacity: number | null;
  course: { courseId: number; courseName: string };
  section: { sectionId: number; sectionName: string; gradeLevel: { gradeLevelId: number; levelName: string } };
  teacher: { teacherId: number; user: { firstName: string; lastName: string } };
  academicYear: { academicYearId: number; yearName: string; startDate: string; endDate: string };
  scheduleSlots: Array<{
    scheduleSlotId: number;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    roomNumber: string | null;
  }>;
}
