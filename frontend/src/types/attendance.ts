export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';

export interface AttendanceRecord {
  attendanceId: number;
  enrollmentId: number;
  attendanceDate: string; // ISO date string
  status: AttendanceStatus;
  remarks?: string;
  enrollment?: {
    student?: {
      studentNumber: string;
      user: { firstName: string; lastName: string };
    };
  };
}

export interface AttendanceReport {
  studentId: number;
  studentNumber: string;
  studentName: string;
  totalDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  excusedDays: number;
  attendancePercentage: number;
}
