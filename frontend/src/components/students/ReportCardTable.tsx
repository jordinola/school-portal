'use client';

import { ReportCard } from '@/types/student';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';

type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray';

function gradeVariant(letterGrade: string | null): BadgeVariant {
  if (!letterGrade) return 'gray';
  const g = letterGrade.toUpperCase();
  if (g.startsWith('A')) return 'green';
  if (g.startsWith('B')) return 'blue';
  if (g.startsWith('C')) return 'yellow';
  return 'red';
}

interface ReportCardTableProps {
  reportCards: ReportCard[];
}

export function ReportCardTable({ reportCards }: ReportCardTableProps) {
  if (reportCards.length === 0) {
    return (
      <EmptyState
        title="No report card entries"
        description="There are no grades recorded for this student yet."
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-100">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Course
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Class
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Term
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Grade
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Percentage
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Status
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {reportCards.map((rc) => (
            <tr key={rc.enrollmentId} className="hover:bg-gray-50 transition-colors">
              <td className="px-4 py-3">
                <p className="text-sm font-medium text-gray-900">
                  {rc.class.course.courseName}
                </p>
                <p className="text-xs text-gray-500">{rc.class.course.courseCode}</p>
              </td>
              <td className="px-4 py-3 text-sm text-gray-700">
                {rc.class.className}
              </td>
              <td className="px-4 py-3 text-sm text-gray-700">
                {rc.class.term.termName}
              </td>
              <td className="px-4 py-3">
                {rc.letterGrade ? (
                  <Badge
                    variant={gradeVariant(rc.letterGrade)}
                    label={rc.letterGrade}
                  />
                ) : (
                  <span className="text-xs text-gray-400">—</span>
                )}
              </td>
              <td className="px-4 py-3 text-sm text-gray-700">
                {rc.finalPercentage !== null
                  ? `${rc.finalPercentage.toFixed(1)}%`
                  : '—'}
              </td>
              <td className="px-4 py-3">
                <Badge
                  variant={rc.status === 'Passed' ? 'green' : rc.status === 'Failed' ? 'red' : 'gray'}
                  label={rc.status}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
