'use client';

import { useEffect, useState } from 'react';
import apiClient from '@/lib/axios';
import AssignCourseModal from './AssignCourseModal';

interface CourseSummary {
  courseId: number;
  courseCode: string;
  courseName: string;
  status: 'Active' | 'Inactive';
  credits?: number;
  department?: { departmentId: number; departmentName: string } | null;
}

interface Props {
  gradeLevelId: number;
  schoolLevelId: number;
  isAdmin: boolean;
}

export default function GradeLevelCoursesSection({ gradeLevelId, schoolLevelId, isAdmin }: Props) {
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAssign, setShowAssign] = useState(false);

  const load = () => {
    setIsLoading(true);
    setError(null);
    apiClient.get<{ data: CourseSummary[] }>(`/api/grade-levels/${gradeLevelId}/courses`)
      .then((res) => setCourses(res.data.data))
      .catch(() => setError('Failed to load courses.'))
      .finally(() => setIsLoading(false));
  };

  useEffect(() => { load(); }, [gradeLevelId]); // eslint-disable-line react-hooks/exhaustive-deps

  const assignedCourseIds = courses.map((c) => c.courseId);

  return (
    <div className="rounded-xl border border-border-subtle bg-bg-surface shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
        <div>
          <h2 className="text-base font-semibold text-text-primary">Courses</h2>
          <p className="text-xs text-text-muted mt-0.5">Courses assigned to this grade level.</p>
        </div>
        <div className="flex items-center gap-3">
          {!isLoading && !error && (
            <span className="rounded border border-border-subtle px-2 py-0.5 text-xs text-text-muted">
              {courses.length} course{courses.length !== 1 ? 's' : ''}
            </span>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAssign(true)}
              className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
            >
              + Assign Course
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="px-6 py-8 text-center text-sm text-text-muted">Loading...</div>
      ) : error ? (
        <div className="px-6 py-6 text-center text-sm text-text-muted">{error}</div>
      ) : courses.length === 0 ? (
        <div className="px-6 py-8 text-center text-sm text-text-muted">
          No courses assigned to this grade level yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4">
          {courses.map((c) => {
            const deptName = typeof c.department === 'object' && c.department !== null
              ? c.department.departmentName
              : '—';
            return (
              <div key={c.courseId} className="flex items-center justify-between rounded-lg border border-border-subtle bg-bg-subtle px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-text-primary">{c.courseName}</p>
                  <p className="text-xs text-text-muted">{deptName} · {c.credits !== undefined ? `${c.credits} credits` : 'No credits'}</p>
                </div>
                <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${c.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                  {c.status}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {showAssign && (
        <AssignCourseModal
          gradeLevelId={gradeLevelId}
          schoolLevelId={schoolLevelId}
          assignedCourseIds={assignedCourseIds}
          onSuccess={() => { setShowAssign(false); load(); }}
          onClose={() => setShowAssign(false)}
        />
      )}
    </div>
  );
}
