'use client';
import { EmptyState } from './EmptyState';

export interface CourseRow {
  courseId: number;
  courseName: string;
  courseCode: string;
  termName: string;
  isCurrentTerm: boolean;
  // student-only
  teacherName?: string;
  enrollmentStatus?: string;
  // teacher-only
  sectionLabel?: string;
  currentEnrollment?: number;
  maxCapacity?: number;
}

interface Props {
  rows: CourseRow[];
  variant: 'student' | 'teacher';
  subtitle?: string;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function CoursesTable({ rows, variant, subtitle, emptyTitle, emptyDescription }: Props) {
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle ?? 'No courses found'} description={emptyDescription ?? ''} />;
  }
  return (
    <div>
      {subtitle && <p className="text-xs text-text-muted mb-4">{subtitle}</p>}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-border-subtle">
          <thead className="bg-bg-subtle">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Course</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Term</th>
              {variant === 'student' && <>
                <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Teacher</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Status</th>
              </>}
              {variant === 'teacher' && <>
                <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Section</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Capacity</th>
              </>}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {rows.map((row) => (
              <tr key={`${row.courseId}-${row.termName}`} className="hover:bg-bg-subtle transition-colors">
                <td className="px-4 py-3">
                  <p className="text-sm font-medium text-text-primary">{row.courseName}</p>
                  <p className="text-xs text-text-muted">{row.courseCode}</p>
                </td>
                <td className="px-4 py-3">
                  {row.isCurrentTerm
                    ? <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">Current</span>
                    : <span className="text-sm text-text-secondary">{row.termName}</span>}
                </td>
                {variant === 'student' && <>
                  <td className="px-4 py-3 text-sm text-text-secondary">{row.teacherName ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                      {row.enrollmentStatus ?? '—'}
                    </span>
                  </td>
                </>}
                {variant === 'teacher' && <>
                  <td className="px-4 py-3 text-sm text-text-secondary">{row.sectionLabel ?? '—'}</td>
                  <td className="px-4 py-3 text-sm text-text-secondary">
                    {row.currentEnrollment != null
                      ? row.maxCapacity != null ? `${row.currentEnrollment} / ${row.maxCapacity}` : String(row.currentEnrollment)
                      : '—'}
                  </td>
                </>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
