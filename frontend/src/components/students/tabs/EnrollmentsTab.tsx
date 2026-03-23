'use client';
import { useTranslation } from 'react-i18next';
import { StudentEnrollment } from '@/types/student';
import { Spinner } from '@/components/ui/Spinner';

interface PeriodGrade {
  periodGradeId: number;
  numericGrade: number;
  letterGrade?: string | null;
  notes?: string | null;
  term: { termName: string };
}

interface Props {
  enrollments: StudentEnrollment[] | undefined;
  expandedEnrollment: number | null;
  periodGrades: Record<number, PeriodGrade[]>;
  periodGradesLoading: Record<number, boolean>;
  onToggle: (enrollmentId: number) => void;
}

export function EnrollmentsTab({
  enrollments,
  expandedEnrollment,
  periodGrades,
  periodGradesLoading,
  onToggle,
}: Props) {
  const { t } = useTranslation('students');

  if (!enrollments || enrollments.length === 0) {
    return (
      <p className="text-center text-text-muted py-8">{t('noEnrollments')}</p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-border-subtle">
          <thead className="bg-bg-subtle">
            <tr>
              {[t('class'), t('course'), t('term'), t('teacher'), 'Period Grades'].map((h) => (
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
            {enrollments.map((enrollment: StudentEnrollment) => (
              <>
                <tr
                  key={enrollment.enrollmentId}
                  className="hover:bg-bg-subtle transition-colors"
                >
                  <td className="px-4 py-3 text-sm text-text-primary">
                    {enrollment.class.className}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-sm font-medium text-text-primary">
                      {enrollment.class.course.courseName}
                    </p>
                    <p className="text-xs text-text-muted">
                      {enrollment.class.course.courseCode}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-sm text-text-secondary">
                    {enrollment.class.academicYear.yearName}
                  </td>
                  <td className="px-4 py-3 text-sm text-text-secondary">
                    {enrollment.class.teacher
                      ? `${enrollment.class.teacher.user.firstName} ${enrollment.class.teacher.user.lastName}`
                      : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => onToggle(enrollment.enrollmentId)}
                      className="text-sm text-primary-text hover:underline"
                    >
                      {expandedEnrollment === enrollment.enrollmentId
                        ? 'Hide'
                        : 'View Grades'}
                    </button>
                  </td>
                </tr>
                {expandedEnrollment === enrollment.enrollmentId && (
                  <tr key={`pg-${enrollment.enrollmentId}`}>
                    <td colSpan={5} className="px-4 py-3 bg-bg-subtle">
                      {periodGradesLoading[enrollment.enrollmentId] ? (
                        <div className="flex justify-center py-4">
                          <Spinner size="sm" />
                        </div>
                      ) : !periodGrades[enrollment.enrollmentId] ||
                        periodGrades[enrollment.enrollmentId].length === 0 ? (
                        <p className="text-sm text-text-muted text-center py-2">
                          No period grades recorded.
                        </p>
                      ) : (
                        <table className="min-w-full divide-y divide-border-subtle text-sm">
                          <thead>
                            <tr>
                              {['Term', 'Numeric Grade', 'Letter Grade', 'Notes'].map((h) => (
                                <th
                                  key={h}
                                  className="px-3 py-2 text-left text-xs font-medium text-text-muted uppercase tracking-wider"
                                >
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border-subtle">
                            {periodGrades[enrollment.enrollmentId].map((pg) => (
                              <tr key={pg.periodGradeId}>
                                <td className="px-3 py-2 text-text-primary">
                                  {pg.term.termName}
                                </td>
                                <td className="px-3 py-2 text-text-primary font-medium">
                                  {pg.numericGrade}
                                </td>
                                <td className="px-3 py-2 text-text-secondary">
                                  {pg.letterGrade ?? '—'}
                                </td>
                                <td className="px-3 py-2 text-text-secondary">
                                  {pg.notes ?? '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
