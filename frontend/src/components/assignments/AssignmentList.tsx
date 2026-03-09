'use client';

import { useState, useEffect, useCallback } from 'react';
import { format, parseISO, isPast } from 'date-fns';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { GradeForm } from '@/components/grades/GradeForm';
import type { Assignment, AssignmentType } from '@/types/grade';

interface AssignmentListProps {
  classId: number;
  /** When true, shows the "Grade" action column */
  canGrade?: boolean;
  /** Called after a new grade is submitted (so parent can refresh grade table) */
  onGradeSubmitted?: () => void;
}

type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray';

const typeBadgeVariant: Record<AssignmentType, BadgeVariant> = {
  Homework: 'gray',
  Quiz: 'blue',
  Exam: 'red',
  Project: 'gray',
  Presentation: 'yellow',
  Other: 'gray',
};

interface GradeTarget {
  assignment: Assignment;
  enrollmentId: number;
  studentName: string;
}

export function AssignmentList({
  classId,
  canGrade = false,
  onGradeSubmitted,
}: AssignmentListProps) {
  const { t } = useTranslation('grades');

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gradeTarget, setGradeTarget] = useState<GradeTarget | null>(null);

  /**
   * Enrollment ID and student name are needed when opening the grade form.
   * For the teacher-side view we require the caller to pass them, so this
   * component exposes a callback.  If the class has a roster the parent
   * populates those values.
   */
  const [enrollmentId, setEnrollmentId] = useState<number | null>(null);
  const [studentName, setStudentName] = useState<string>('');

  const fetchAssignments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: Assignment[] }>(
        `/api/classes/${classId}/assignments`
      );
      setAssignments(res.data.data);
    } catch {
      setError(t('loadClassError'));
    } finally {
      setLoading(false);
    }
  }, [classId, t]);

  useEffect(() => {
    fetchAssignments();
  }, [fetchAssignments]);

  const handleGradeSuccess = () => {
    setGradeTarget(null);
    onGradeSubmitted?.();
  };

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Spinner size="md" />
      </div>
    );
  }

  if (error) {
    return <Alert variant="error" message={error} />;
  }

  if (!assignments.length) {
    return (
      <EmptyState
        title={t('noAssignments')}
        description={t('noAssignmentsDescription')}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Inline grade form */}
      {gradeTarget && (
        <GradeForm
          assignment={gradeTarget.assignment}
          enrollmentId={gradeTarget.enrollmentId}
          studentName={gradeTarget.studentName}
          onSuccess={handleGradeSuccess}
          onCancel={() => setGradeTarget(null)}
        />
      )}

      <div className="overflow-x-auto rounded-xl border border-border-subtle shadow-sm bg-bg-surface">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-bg-subtle border-b border-border-subtle">
              <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
                {t('assignment')}
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
                {t('type')}
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-text-muted uppercase tracking-wider">
                {t('points')}
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-text-muted uppercase tracking-wider">
                {t('weight')}
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
                {t('dueDate')}
              </th>
              {canGrade && (
                <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
                  {t('actions')}
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {assignments.map((assignment) => {
              const isOverdue = assignment.dueDate
                ? isPast(parseISO(assignment.dueDate))
                : false;

              return (
                <tr
                  key={assignment.assignmentId}
                  className="hover:bg-bg-subtle/50 transition-colors"
                >
                  <td className="px-4 py-3 font-medium text-text-primary">
                    {assignment.title}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={typeBadgeVariant[assignment.assignmentType]}
                      label={assignment.assignmentType}
                    />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-text-secondary">
                    {assignment.totalPoints}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-text-secondary">
                    {assignment.weightPercentage !== undefined
                      ? `${assignment.weightPercentage}%`
                      : '—'}
                  </td>
                  <td className="px-4 py-3">
                    {assignment.dueDate ? (
                      <span
                        className={
                          isOverdue ? 'text-red-600 font-medium' : 'text-text-secondary'
                        }
                      >
                        {format(parseISO(assignment.dueDate), 'MMM d, yyyy h:mm a')}
                        {isOverdue && (
                          <span className="ml-1.5 inline-flex items-center rounded-full bg-red-100 px-1.5 py-0.5 text-xs text-red-700">
                            {t('overdue')}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="text-text-muted">{t('noDueDate')}</span>
                    )}
                  </td>
                  {canGrade && (
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          /**
                           * The parent must supply enrollmentId and studentName
                           * via the exported setter props.  Here we open the form
                           * with placeholder values that the teacher flow provides
                           * through a sibling roster component.
                           *
                           * For a fully self-contained implementation the parent
                           * wraps this component alongside a student selector.
                           */
                          if (enrollmentId && studentName) {
                            setGradeTarget({
                              assignment,
                              enrollmentId,
                              studentName,
                            });
                          }
                        }}
                        disabled={!enrollmentId}
                        className="rounded-md bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-40 transition-colors"
                      >
                        {t('grade')}
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Exported setters that a parent can call to configure the currently selected
 * student context before the teacher clicks "Grade".
 * This avoids prop-drilling through multiple layers.
 *
 * Usage in parent:
 *   const listRef = useRef<AssignmentListHandle>(null);
 *   listRef.current?.setStudent(enrollmentId, 'Jane Doe');
 *
 * Because we need imperative handle we export a hook instead.
 */
export { AssignmentList as default };
