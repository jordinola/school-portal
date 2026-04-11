'use client';

import { useEffect, useState } from 'react';
import apiClient from '@/lib/axios';

interface CourseOption {
  courseId: number;
  courseName: string;
  courseCode: string;
  status: 'Active' | 'Inactive';
  department?: { departmentId: number; departmentName: string } | null;
}

interface Props {
  gradeLevelId: number;
  schoolLevelId: number;
  assignedCourseIds: number[];
  onSuccess: () => void;
  onClose: () => void;
}

export default function AssignCourseModal({ gradeLevelId, schoolLevelId, assignedCourseIds, onSuccess, onClose }: Props) {
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [selectedId, setSelectedId] = useState<number | ''>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient.get<{ data: CourseOption[] }>('/api/courses', { params: { schoolLevelId } })
      .then((res) => {
        const available = res.data.data.filter((c) => !assignedCourseIds.includes(c.courseId));
        setCourses(available);
      })
      .catch(() => setError('Failed to load courses.'))
      .finally(() => setIsLoading(false));
  }, [schoolLevelId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Group by department name
  const grouped = courses.reduce((acc, c) => {
    const key = c.department?.departmentName ?? 'No Department';
    if (!acc[key]) acc[key] = [];
    acc[key].push(c);
    return acc;
  }, {} as Record<string, CourseOption[]>);

  const handleAssign = async () => {
    if (!selectedId) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await apiClient.post(`/api/grade-levels/${gradeLevelId}/courses`, { courseId: selectedId });
      onSuccess();
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 409) setError('This course is already assigned to this grade level.');
      else if (status === 422) setError("This course's school level does not match this grade level.");
      else setError('Failed to assign course.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Assign Course</h2>

        {isLoading ? (
          <p className="text-sm text-text-muted">Loading...</p>
        ) : courses.length === 0 ? (
          <p className="text-sm text-text-muted">No eligible courses available to assign.</p>
        ) : (
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Course</label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value === '' ? '' : Number(e.target.value))}
              className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">— Select —</option>
              {Object.entries(grouped).map(([dept, deptCourses]) => (
                <optgroup key={dept} label={dept}>
                  {deptCourses.map((c) => (
                    <option key={c.courseId} value={c.courseId}>
                      {c.courseName} ({c.courseCode})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        )}

        {error && <p className="text-sm text-red-500">{error}</p>}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-bg-subtle transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleAssign}
            disabled={!selectedId || isSubmitting || courses.length === 0}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {isSubmitting ? '...' : 'Assign'}
          </button>
        </div>
      </div>
    </div>
  );
}
