'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Teacher } from '@/types/teacher';
import { Badge } from '@/components/common/Badge';

type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray';

const EMPLOYMENT_COLORS: Record<string, BadgeVariant> = {
  FullTime: 'green',
  PartTime: 'blue',
  Contract: 'yellow',
};

interface TeacherCardProps {
  teacher: Teacher;
  isAdmin?: boolean;
  onEdit?: (teacher: Teacher) => void;
  onDelete?: (teacher: Teacher) => void;
}

export function TeacherCard({ teacher, isAdmin, onEdit, onDelete }: TeacherCardProps) {
  const { t } = useTranslation('teachers');
  const initials =
    `${teacher.user.firstName[0]}${teacher.user.lastName[0]}`.toUpperCase();

  const employmentLabel: Record<string, string> = {
    FullTime: t('fullTime'),
    PartTime: t('partTime'),
    Contract: t('contract'),
  };

  return (
    <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm hover:shadow-md transition-shadow p-5 space-y-3">
      {/* Avatar + name + admin actions */}
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0">
          {teacher.user.profilePictureUrl ? (
            <img
              src={teacher.user.profilePictureUrl}
              className="h-12 w-12 rounded-full object-cover"
              alt={`${teacher.user.firstName} ${teacher.user.lastName}`}
            />
          ) : (
            <div className="h-12 w-12 rounded-full bg-indigo-100 text-indigo-700 text-sm font-bold flex items-center justify-center">
              {initials}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-text-primary truncate">
            {teacher.user.firstName} {teacher.user.lastName}
          </p>
          <p className="text-xs text-text-muted">#{teacher.employeeNumber}</p>
        </div>
        {isAdmin && (
          <div className="flex gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={() => onEdit?.(teacher)}
              className="p-1.5 rounded-md text-text-muted hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
              title={t('edit')}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536M9 13l6.5-6.5a2 2 0 012.828 2.828L11.828 15.828a2 2 0 01-1.415.586H8v-2.414A2 2 0 019 13z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => onDelete?.(teacher)}
              className="p-1.5 rounded-md text-text-muted hover:text-red-600 hover:bg-red-50 transition-colors"
              title={t('deactivate')}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* Department / specialization */}
      <div className="space-y-0.5">
        {teacher.department && (
          <p className="text-sm text-text-secondary truncate">{teacher.department.departmentName}</p>
        )}
        {teacher.specialization && (
          <p className="text-xs text-text-muted truncate">{teacher.specialization}</p>
        )}
      </div>

      {/* Badges */}
      <div className="flex flex-wrap items-center gap-2">
        {teacher.employmentType && (
          <Badge
            variant={EMPLOYMENT_COLORS[teacher.employmentType] ?? 'gray'}
            label={employmentLabel[teacher.employmentType] ?? teacher.employmentType}
          />
        )}
        <Badge
          variant={teacher.status === 'Active' ? 'green' : 'gray'}
          label={teacher.status}
        />
      </div>

      {/* View profile link */}
      <Link
        href={`/teachers/${teacher.teacherId}`}
        className="block text-xs text-indigo-600 hover:underline font-medium pt-1"
      >
        {t('viewDetails')} →
      </Link>
    </div>
  );
}
