'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import type { Department } from '@/types/department';

interface Props {
  department: Department;
  isAdmin: boolean;
  onEdit: (d: Department) => void;
  onDelete: (d: Department) => void;
}

const schoolLevelVariant: Record<string, string> = {
  Initial: 'bg-purple-100 text-purple-700',
  Primary: 'bg-green-100 text-green-700',
  Secondary: 'bg-blue-100 text-blue-700',
};

export default function DepartmentCard({ department, isAdmin, onEdit, onDelete }: Props) {
  const { t } = useTranslation('departments');

  const headName = department.head
    ? `${department.head.user.firstName} ${department.head.user.lastName}`
    : t('noHead');

  const courseCount = department._count?.courses ?? 0;

  return (
    <div className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <Link
            href={`/departments/${department.departmentId}`}
            className="text-base font-semibold text-text-primary hover:text-primary-text transition-colors"
          >
            {department.departmentName}
          </Link>
          {department.schoolLevels.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {department.schoolLevels.map((sl) => (
                <span
                  key={sl.schoolLevelId}
                  className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${schoolLevelVariant[sl.type] ?? 'bg-gray-100 text-gray-600'}`}
                >
                  {sl.name}
                </span>
              ))}
            </div>
          )}
        </div>
        {isAdmin && (
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(department)}
              className="text-xs text-text-secondary hover:text-primary-text transition-colors"
              aria-label="Edit"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(department)}
              className="text-xs text-red-500 hover:text-red-700 transition-colors"
              aria-label="Delete"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {department.description && (
        <p className="text-sm text-text-secondary line-clamp-2">{department.description}</p>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-border-subtle text-sm text-text-muted">
        <span>
          {t('head')}: <span className="text-text-secondary">{headName}</span>
        </span>
        <span>
          <Link
            href={`/departments/${department.departmentId}`}
            className="font-semibold text-text-primary hover:text-primary-text transition-colors"
          >
            {courseCount}
          </Link>{' '}{t('courses')}
        </span>
      </div>
    </div>
  );
}
