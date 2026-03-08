'use client';

import { format, parseISO } from 'date-fns';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import type { Grade, AssignmentType } from '@/types/grade';

interface GradeTableProps {
  grades: Grade[];
  /** When true, shows student column (teacher/admin view) */
  showStudent?: boolean;
}

/** Returns a percentage as a 0–100 number, or null if data is missing. */
function calcPercent(pointsEarned: number, totalPoints: number): number | null {
  if (!totalPoints) return null;
  return Math.round((pointsEarned / totalPoints) * 100);
}

/** Letter grade derived from percentage. */
function letterGrade(percent: number): string {
  if (percent >= 90) return 'A';
  if (percent >= 80) return 'B';
  if (percent >= 70) return 'C';
  if (percent >= 60) return 'D';
  return 'F';
}

type BadgeVariant = 'green' | 'blue' | 'yellow' | 'red' | 'gray';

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
  Project: 'gray', // purple not available; closest to gray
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
  if (!grades.length) {
    return (
      <EmptyState
        title="No grades found"
        description="There are no grade entries to display yet."
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-100 shadow-sm bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-100">
            {showStudent && (
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Student
              </th>
            )}
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Assignment
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Type
            </th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
              Score
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Grade
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Feedback
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Date
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {grades.map((grade) => {
            const totalPoints = grade.assignment?.totalPoints ?? 0;
            const percent = calcPercent(grade.pointsEarned, totalPoints);
            const studentName = grade.enrollment?.student
              ? `${grade.enrollment.student.user.firstName} ${grade.enrollment.student.user.lastName}`
              : '—';
            const studentNumber = grade.enrollment?.student?.studentNumber;
            const assignmentType =
              (grade.assignment?.assignmentType as AssignmentType | undefined) ?? 'Other';

            return (
              <tr
                key={grade.gradeId}
                className="hover:bg-gray-50/50 transition-colors"
              >
                {showStudent && (
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">{studentName}</p>
                    {studentNumber && (
                      <p className="text-xs text-gray-400">#{studentNumber}</p>
                    )}
                  </td>
                )}
                <td className="px-4 py-3 font-medium text-gray-900">
                  {grade.assignment?.title ?? `Assignment #${grade.assignmentId}`}
                </td>
                <td className="px-4 py-3">
                  <Badge
                    variant={assignmentTypeBadgeVariant[assignmentType]}
                    label={assignmentType}
                  />
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-gray-700">
                  {grade.pointsEarned} / {totalPoints || '?'}
                </td>
                <td className="px-4 py-3">
                  <PercentCell percent={percent} />
                </td>
                <td className="px-4 py-3 text-gray-600 max-w-xs truncate">
                  {grade.feedback ?? <span className="text-gray-400 italic">No feedback</span>}
                </td>
                <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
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
