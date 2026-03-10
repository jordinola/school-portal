'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Student } from '@/types/student';
import { Badge } from '@/components/common/Badge';

type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray' | 'purple';

const STATUS_BADGE: Record<Student['status'], { variant: BadgeVariant; label: string }> = {
  Active: { variant: 'green', label: 'Active' },
  Inactive: { variant: 'gray', label: 'Inactive' },
  Graduated: { variant: 'blue', label: 'Graduated' },
  Transferred: { variant: 'yellow', label: 'Transferred' },
  Dropped: { variant: 'red', label: 'Dropped' },
  Suspended: { variant: 'purple', label: 'Suspended' },
};

function Avatar({ name, url }: { name: string; url?: string | null }) {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  if (url) {
    return (
      <img
        src={url}
        className="h-8 w-8 rounded-full object-cover"
        alt={name}
      />
    );
  }

  return (
    <div className="h-8 w-8 rounded-full bg-primary-subtle text-primary-text text-xs font-medium flex items-center justify-center flex-shrink-0">
      {initials}
    </div>
  );
}

/** Skeleton row for loading state */
export function StudentTableSkeleton() {
  const { t } = useTranslation('students');
  return (
    <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm overflow-hidden">
      <table className="min-w-full divide-y divide-border-subtle">
        <thead className="bg-bg-subtle">
          <tr>
            {[t('name'), t('studentNumber'), t('grade'), t('section'), t('common:status'), ''].map((h) => (
              <th
                key={h}
                className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {Array.from({ length: 5 }).map((_, i) => (
            <tr key={i} className="animate-pulse">
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-bg-subtle" />
                  <div className="space-y-1">
                    <div className="h-3 bg-bg-subtle rounded w-28" />
                    <div className="h-3 bg-bg-subtle rounded w-36" />
                  </div>
                </div>
              </td>
              <td className="px-4 py-3"><div className="h-3 bg-bg-subtle rounded w-20" /></td>
              <td className="px-4 py-3"><div className="h-3 bg-bg-subtle rounded w-16" /></td>
              <td className="px-4 py-3"><div className="h-3 bg-bg-subtle rounded w-12" /></td>
              <td className="px-4 py-3"><div className="h-5 bg-bg-subtle rounded-full w-16" /></td>
              <td className="px-4 py-3"><div className="h-7 bg-bg-subtle rounded-lg w-14" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface StudentTableProps {
  students: Student[];
}

export function StudentTable({ students }: StudentTableProps) {
  const { t } = useTranslation('students');
  return (
    <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm overflow-x-auto">
      <table className="min-w-full divide-y divide-border-subtle">
        <thead className="bg-bg-subtle">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('name')}
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('studentNumber')}
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('grade')}
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('section')}
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('common:status')}
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('common:actions')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {students.map((student) => {
            const fullName = `${student.user.firstName} ${student.user.lastName}`;
            const statusMeta = STATUS_BADGE[student.status] ?? { variant: 'gray' as BadgeVariant, label: student.status };

            return (
              <tr
                key={student.studentId}
                className="hover:bg-bg-subtle transition-colors"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar
                      name={fullName}
                      url={student.user.profilePictureUrl}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-text-primary truncate">
                        {fullName}
                      </p>
                      <p className="text-xs text-text-muted truncate">
                        {student.user.email}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-text-secondary">
                  {student.studentNumber}
                </td>
                <td className="px-4 py-3 text-sm text-text-secondary">
                  {student.currentGradeLevel ?? '—'}
                </td>
                <td className="px-4 py-3 text-sm text-text-secondary">
                  {student.section ?? '—'}
                </td>
                <td className="px-4 py-3">
                  <Badge variant={statusMeta.variant} label={statusMeta.label} />
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/students/${student.studentId}`}
                    className="inline-flex items-center rounded-lg border border-border bg-bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-bg-subtle transition-colors"
                  >
                    {t('viewDetails')}
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
