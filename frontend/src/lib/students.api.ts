import apiClient from './axios';
import { CreateStudentPayload, AddStudentResponse, Student } from '@/types/student';

export async function createStudent(payload: CreateStudentPayload): Promise<AddStudentResponse> {
  const res = await apiClient.post<{ data: AddStudentResponse }>('/api/students', payload);
  return res.data.data;
}

export async function updateStudent(
  studentId: number,
  payload: Partial<CreateStudentPayload>
): Promise<Student> {
  const res = await apiClient.put<{ data: Student }>(`/api/students/${studentId}`, payload);
  return res.data.data;
}

export async function resetStudentPassword(studentId: number): Promise<{ tempPassword: string }> {
  const res = await apiClient.post<{ tempPassword: string }>(
    `/api/students/${studentId}/reset-password`
  );
  return res.data;
}

export async function resetTeacherPassword(teacherId: number): Promise<{ tempPassword: string }> {
  const res = await apiClient.post<{ tempPassword: string }>(
    `/api/teachers/${teacherId}/reset-password`
  );
  return res.data;
}

export interface EnrollmentStatusResult {
  historyId: number;
  gradeLevel: string;
  section: string;
  status: string;
  paymentProofUrl: string | null;
}

export async function getEnrollmentStatus(
  studentId: number,
  academicYearId: number
): Promise<EnrollmentStatusResult | null> {
  const res = await apiClient.get<{ data: EnrollmentStatusResult | null }>(
    `/api/students/${studentId}/enrollment-status?academicYearId=${academicYearId}`
  );
  return res.data.data;
}

export async function uploadFile(file: File): Promise<{ url: string }> {
  const form = new FormData();
  form.append('file', file);
  const res = await apiClient.post<{ url: string }>('/api/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
}
