'use client';

import { useTranslation } from 'react-i18next';
import type { DepartmentCourse } from '@/types/department';

interface Props {
  courses: DepartmentCourse[];
  departmentId: number;
  isAdmin: boolean;
  onAddCourse: () => void;
  onEditCourse: (c: DepartmentCourse) => void;
  onDeleteCourse: (c: DepartmentCourse) => void;
}

export default function DepartmentCoursesTable({
  courses, isAdmin, onAddCourse, onEditCourse, onDeleteCourse,
}: Props) {
  const { t } = useTranslation('departments');

  return (
    <div className="rounded-xl border border-border-subtle bg-bg-surface shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
        <h2 className="text-base font-semibold text-text-primary">{t('coursesTitle')}</h2>
        {isAdmin && (
          <button
            type="button"
            onClick={onAddCourse}
            className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
          >
            + Add Course
          </button>
        )}
      </div>

      {courses.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-text-muted">{t('noCourses')}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border-subtle">
            <thead className="bg-bg-subtle">
              <tr>
                {['Code', 'Name', 'Credits', 'Mandatory', 'Status', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-text-muted">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle bg-bg-surface">
              {courses.map((c) => (
                <tr key={c.courseId} className="hover:bg-bg-subtle transition-colors">
                  <td className="px-4 py-3 text-sm font-mono text-text-muted">{c.courseCode}</td>
                  <td className="px-4 py-3 text-sm font-medium text-text-primary">{c.courseName}</td>
                  <td className="px-4 py-3 text-sm text-text-secondary">{c.credits ?? '—'}</td>
                  <td className="px-4 py-3 text-sm text-text-secondary">{c.isMandatory ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${c.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                      {c.status}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onEditCourse(c)}
                        className="text-xs text-text-secondary hover:text-primary-text mr-3 transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCourse(c)}
                        className="text-xs text-red-500 hover:text-red-700 transition-colors"
                      >
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
