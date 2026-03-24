'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';

interface PastAssignment {
  assignmentId: number;
  title: string;
  courseName: string;
  score: string | null;
  classId: number;
  classSessionId: number | null;
}

interface StudentPastAssignmentsProps {
  assignments: PastAssignment[];
}

type BadgeVariant = 'green' | 'blue' | 'yellow' | 'orange' | 'red' | 'gray';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  green: 'bg-green-100 text-green-800',
  blue: 'bg-blue-100 text-blue-800',
  yellow: 'bg-yellow-100 text-yellow-800',
  orange: 'bg-orange-100 text-orange-800',
  red: 'bg-red-100 text-red-800',
  gray: 'bg-gray-100 text-gray-600',
};

function gradeVariant(score: string | null): BadgeVariant {
  if (!score) return 'gray';
  const s = score.toUpperCase();
  if (s === 'AD') return 'green';
  if (s === 'A') return 'blue';
  if (s === 'B') return 'yellow';
  if (s === 'C') return 'orange';
  const num = parseFloat(s);
  if (!isNaN(num)) {
    if (num >= 17) return 'green';
    if (num >= 13) return 'blue';
    if (num >= 11) return 'yellow';
    return 'red';
  }
  return 'gray';
}

export function StudentPastAssignments({ assignments }: StudentPastAssignmentsProps) {
  const { t } = useTranslation('dashboard');

  const displayed = assignments.slice(0, 5);
  const hasMore = assignments.length > 5;

  if (displayed.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
                {t('assignment')}
              </th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
                {t('course')}
              </th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 text-right">
                {t('grade')}
              </th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {displayed.map((a) => {
              const variant = gradeVariant(a.score);
              return (
                <tr key={a.assignmentId} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-900">{a.title}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{a.courseName}</td>
                  <td className="px-4 py-3 text-right">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${VARIANT_CLASSES[variant]}`}
                    >
                      {a.score ?? '—'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={
                        a.classSessionId
                          ? `/classes/${a.classId}?sessionId=${a.classSessionId}&assignmentId=${a.assignmentId}`
                          : `/classes/${a.classId}`
                      }
                      className="text-xs font-medium text-blue-600 hover:underline"
                    >
                      {t('view')}
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {hasMore && (
        <div className="border-t border-gray-200 px-4 py-2 text-right">
          <span className="text-xs text-gray-400">+ {assignments.length - 5} more</span>
        </div>
      )}
    </div>
  );
}
