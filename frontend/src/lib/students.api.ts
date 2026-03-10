import apiClient from './axios';
import { CreateStudentPayload, AddStudentResponse } from '@/types/student';

export async function createStudent(payload: CreateStudentPayload): Promise<AddStudentResponse> {
  const res = await apiClient.post<{ data: AddStudentResponse }>('/api/students', payload);
  return res.data.data;
}
