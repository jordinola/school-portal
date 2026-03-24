'use client';

import { format, parseISO } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import type { Grade, AssignmentType } from '@/types/grade';

interface GradeTableProps {
  grades: Grade[];
  /** When true, shows student column (teacher/admin view) */
  showStudent?: boolean;
}

/** Returns a percentage as a 0–100 number, or null if data is missing. */
function calcPercent(score: string | null, totalPoints: number): number | null {
  if (!score || !totalPoints) return null;
  const numScore = parseFloat(score);
  if (isNaN(numScore)) return null;
  return Math.round((numScore / totalPoints) * 100);
}

/** Letter grade derived from percentage. */
function letterGrade(percent: number): string {
  if (percent >= 90) return 'A';
  if (percent >= 80) return 'B';
  if (percent >= 70) return 'C';
  if (percent >= 60) return 'D';
  return 'F';
}

type BadgeVariant = 'green' | 'blue' | 'yellow' | 'red' | 'gray' | 'purple';

function gradeVariant(percent: number | null): BadgeVariant {
  if (percent === null) return 'gray';
  if (percent >= 90) return 'green';
  if (percent >= 80) return 'blue';
  if (percent >= 70) return 'yellow';
  return 'red';
}

const assignmentTypeBadgeVariant: Record<AssignmentType, BadgeVariant> = {
  Homework: 'gray',
  Quiz: 'blue',
  Exam: 'red',
  Project: 'purple',
  Presentation: 'yellow',
  Other: 'gray',
};

/** Row-level percent cell with colour coding */
function PercentCell({ percent }: { percent: number | null }) {
  const variant = gradeVariant(percent);
  const label =
    percent === null
      ? '—'
      : `${percent}% (${letterGrade(percent)})`;

  return <Badge variant={variant} label={label} />;
}

export function GradeTable({ grades, showStudent = false }: GradeTableProps) {
  const { t } = useTranslation('grades');

  if (!grades.length) {
    return (
      <EmptyState
        title={t('noGradesFound')}
        description={t('noGradesFoundDescription')}
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border-subtle shadow-sm bg-bg-surface">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-bg-subtle border-b border-border-subtle">
            {showStudent && (
              <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
                {t('student')}
              </th>
            )}
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('assignment')}
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('type')}
            </th>
            <th className="px-4 py-3 text-right text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('score')}
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('grade')}
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('feedback')}
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('date')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {grades.map((grade) => {
            const totalPoints = grade.assignment?.totalPoints ?? 0;
            const percent = calcPercent(grade.score, totalPoints);
            const studentName = grade.enrollment?.student
              ? `${grade.enrollment.student.user.firstName} ${grade.enrollment.student.user.lastName}`
              : '—';
            const studentNumber = grade.enrollment?.student?.studentNumber;
            const assignmentType =
              (grade.assignment?.assignmentType as AssignmentType | undefined) ?? 'Other';

            return (
              <tr
                key={grade.gradeId}
                className="hover:bg-bg-subtle/50 transition-colors"
              >
                {showStudent && (
                  <td className="px-4 py-3">
                    <p className="font-medium text-text-primary">{studentName}</p>
                    {studentNumber && (
                      <p className="text-xs text-text-muted">#{studentNumber}</p>
                    )}
                  </td>
                )}
                <td className="px-4 py-3 font-medium text-text-primary">
                  {grade.assignment?.title ?? `Assignment #${grade.assignmentId}`}
                </td>
                <td className="px-4 py-3">
                  <Badge
                    variant={assignmentTypeBadgeVariant[assignmentType]}
                    label={assignmentType}
                  />
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-text-secondary">
                  {grade.score ?? '—'} {totalPoints ? `/ ${totalPoints}` : ''}
                </td>
                <td className="px-4 py-3">
                  <PercentCell percent={percent} />
                </td>
                <td className="px-4 py-3 text-text-secondary max-w-xs truncate">
                  {grade.feedback ?? <span className="text-text-muted italic">{t('noFeedback')}</span>}
                </td>
                <td className="px-4 py-3 text-text-muted whitespace-nowrap">
                  {grade.gradedDate
                    ? format(parseISO(grade.gradedDate), 'MMM d, yyyy')
                    : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
