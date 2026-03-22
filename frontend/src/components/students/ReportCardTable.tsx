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
      <table className="min-w-full divide-y divide-border-subtle">
        <thead className="bg-bg-subtle">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              Course
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              Class
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              Term
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              Grade
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              Percentage
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              Status
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {reportCards.map((rc) => (
            <tr key={rc.enrollmentId} className="hover:bg-bg-subtle transition-colors">
              <td className="px-4 py-3">
                <p className="text-sm font-medium text-text-primary">
                  {rc.class.course.courseName}
                </p>
                <p className="text-xs text-text-muted">{rc.class.course.courseCode}</p>
              </td>
              <td className="px-4 py-3 text-sm text-text-secondary">
                {rc.class.className}
              </td>
              <td className="px-4 py-3 text-sm text-text-secondary">
                {rc.class.academicYear.yearName}
              </td>
              <td className="px-4 py-3">
                {rc.letterGrade ? (
                  <Badge
                    variant={gradeVariant(rc.letterGrade)}
                    label={rc.letterGrade}
                  />
                ) : (
                  <span className="text-xs text-text-muted">—</span>
                )}
              </td>
              <td className="px-4 py-3 text-sm text-text-secondary">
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
