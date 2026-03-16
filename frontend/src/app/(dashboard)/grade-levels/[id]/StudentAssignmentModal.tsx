'use client';

import { useState, useEffect, useRef } from 'react';
import apiClient from '@/lib/axios';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import type { EligibleStudent } from '@/types/gradeLevel';

interface Props {
  gradeLevelId: number;
  sectionId: number;
  academicYearId: number;
  onSuccess: () => void;
  onClose: () => void;
}

export default function StudentAssignmentModal({
  gradeLevelId,
  sectionId,
  academicYearId,
  onSuccess,
  onClose,
}: Props) {
  const [search, setSearch] = useState('');
  const [students, setStudents] = useState<EligibleStudent[]>([]);
  const [filtered, setFiltered] = useState<EligibleStudent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [assigningId, setAssigningId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setIsLoading(true);
    apiClient
      .get<{ data: EligibleStudent[] }>(`/api/grade-levels/${gradeLevelId}/eligible-students`, {
        params: { academicYearId },
      })
      .then((res) => {
        setStudents(res.data.data);
        setFiltered(res.data.data);
      })
      .catch(() => setError('Failed to load eligible students'))
      .finally(() => setIsLoading(false));
  }, [gradeLevelId, academicYearId]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const q = search.toLowerCase();
      setFiltered(
        students.filter(
          (s) =>
            s.user.firstName.toLowerCase().includes(q) ||
            s.user.lastName.toLowerCase().includes(q) ||
            s.studentNumber.toLowerCase().includes(q)
        )
      );
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [search, students]);

  const handleAssign = async (student: EligibleStudent) => {
    setAssigningId(student.studentId);
    setError(null);
    try {
      await apiClient.post(`/api/sections/${sectionId}/students`, { studentId: student.studentId });
      onSuccess();
    } catch (err) {
      const axiosError = err as { response?: { status?: number; data?: { error?: string } } };
      if (axiosError.response?.status === 409) {
        setError('Student is already assigned to this section — refreshing list');
        const res = await apiClient.get<{ data: EligibleStudent[] }>(`/api/grade-levels/${gradeLevelId}/eligible-students`, { params: { academicYearId } });
        setStudents(res.data.data);
        setFiltered(res.data.data);
      } else {
        setError(axiosError.response?.data?.error ?? 'Failed to assign student');
      }
    } finally {
      setAssigningId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg max-h-[80vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">Assign Student</h2>
          <button type="button" onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors" aria-label="Close">
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        <div className="px-6 py-3 border-b border-border-subtle">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or student number…"
            className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
            autoFocus
          />
        </div>

        <div className="flex-1 overflow-y-auto">
          {error && <div className="px-6 py-3"><Alert variant="error" message={error} /></div>}
          {isLoading ? (
            <div className="flex justify-center py-10"><Spinner size="md" /></div>
          ) : filtered.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-text-muted">
              No enrolled students available. Students must be enrolled via the student detail page first.
            </div>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {filtered.map((student) => (
                <li key={student.studentId} className="flex items-center justify-between px-6 py-3 hover:bg-bg-subtle transition-colors">
                  <div>
                    <p className="text-sm font-medium text-text-primary">
                      {student.user.firstName} {student.user.lastName}
                    </p>
                    <p className="text-xs text-text-muted">{student.studentNumber}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAssign(student)}
                    disabled={assigningId === student.studentId}
                    className="text-sm font-medium text-primary hover:underline disabled:opacity-50"
                  >
                    {assigningId === student.studentId ? 'Assigning…' : 'Assign'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
