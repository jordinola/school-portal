'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { format, parseISO } from 'date-fns';

interface PendingAssignment {
  assignmentId: number;
  title: string;
  assignmentType: string | null;
  dueDate: string | null;
  courseName: string;
  classId: number;
  classSessionId: number | null;
}

interface StudentCurrentAssignmentsProps {
  assignments: PendingAssignment[];
}

export function StudentCurrentAssignments({ assignments }: StudentCurrentAssignmentsProps) {
  const { t } = useTranslation('dashboard');

  if (assignments.length === 0) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-6 text-center">
        <p className="text-sm text-gray-400">{t('noPendingAssignments')}</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
      <ul className="divide-y divide-gray-100">
        {assignments.map((a) => {
          const typeKey = a.assignmentType
            ? (`assignmentType.${a.assignmentType}` as const)
            : null;
          const typeLabel = typeKey ? t(typeKey, { defaultValue: a.assignmentType ?? '' }) : '';

          const dueDateLabel = a.dueDate
            ? format(parseISO(a.dueDate), 'dd MMM yyyy')
            : t('inSession');

          return (
            <li key={a.assignmentId} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{a.title}</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {a.courseName}
                  {typeLabel ? ` · ${typeLabel}` : ''}
                  {' · '}
                  {dueDateLabel}
                </p>
              </div>
              <Link
                href={
                  a.classSessionId
                    ? `/classes/${a.classId}?sessionId=${a.classSessionId}&assignmentId=${a.assignmentId}`
                    : `/classes/${a.classId}`
                }
                className="shrink-0 text-xs font-medium text-blue-600 hover:underline"
              >
                {t('view')}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
