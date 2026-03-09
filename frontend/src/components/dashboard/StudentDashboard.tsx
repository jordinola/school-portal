'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import axiosInstance from '@/lib/axios';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/common/EmptyState';
import { Badge } from '@/components/common/Badge';
import { StatCard } from '@/components/dashboard/StatCard';
import type { StudentDashboard as StudentDashboardData } from '@/types/analytics';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Maps a letter grade to a Badge variant for visual distinction.
 */
function gradeVariant(
  letterGrade: string | null
): 'green' | 'blue' | 'yellow' | 'red' | 'gray' {
  if (!letterGrade) return 'gray';
  const g = letterGrade.toUpperCase();
  if (g === 'A') return 'green';
  if (g === 'B') return 'blue';
  if (g === 'C') return 'yellow';
  return 'red';
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function StudentDashboard() {
  const { t } = useTranslation('dashboard');
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchDashboard() {
      try {
        setLoading(true);
        setError(null);
        const res = await axiosInstance.get<StudentDashboardData>(
          '/api/analytics/student/dashboard'
        );
        if (!cancelled) {
          setData(res.data);
        }
      } catch {
        if (!cancelled) {
          setError(t('studentLoadError'));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchDashboard();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="py-12">
        <EmptyState title={t('unableToLoad')} description={error ?? undefined} />
      </div>
    );
  }

  const { enrollments, attendanceSummary, recentGrades } = data;

  return (
    <div className="space-y-8">
      {/* ------------------------------------------------------------------ */}
      {/* Attendance summary stat cards                                         */}
      {/* ------------------------------------------------------------------ */}
      <div>
        <h3 className="text-base font-semibold text-text-secondary mb-4">{t('myAttendance')}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard
            title={t('present')}
            value={attendanceSummary.presentCount}
            color="green"
          />
          <StatCard
            title={t('absent')}
            value={attendanceSummary.absentCount}
            color="red"
          />
          <StatCard
            title={t('late')}
            value={attendanceSummary.lateCount}
            color="orange"
          />
          <StatCard
            title={t('attendanceRate')}
            value={`${attendanceSummary.attendanceRate.toFixed(1)}%`}
            color="blue"
          />
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Enrolled courses                                                      */}
      {/* ------------------------------------------------------------------ */}
      <div>
        <h3 className="text-base font-semibold text-text-secondary mb-4">{t('myCourses')}</h3>
        {enrollments.length === 0 ? (
          <EmptyState
            title={t('noEnrolledCourses')}
            description={t('noEnrolledCoursesDesc')}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {enrollments.map((enr) => (
              <div
                key={enr.classId}
                className="bg-bg-surface rounded-xl shadow-sm border border-border-subtle p-5 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-text-primary text-sm leading-snug truncate">
                      {enr.courseName}
                    </p>
                    <p className="text-xs text-text-muted mt-0.5 font-mono">{enr.courseCode}</p>
                  </div>
                  <Badge
                    variant={gradeVariant(enr.currentGrade)}
                    label={enr.currentGrade ?? 'N/A'}
                  />
                </div>
                <p className="text-xs text-text-muted">{enr.className}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Recent grades table                                                   */}
      {/* ------------------------------------------------------------------ */}
      <div className="bg-bg-surface rounded-xl shadow-sm p-6">
        <h3 className="text-base font-semibold text-text-secondary mb-4">{t('recentGrades')}</h3>
        {recentGrades.length === 0 ? (
          <EmptyState title={t('noGradesYet')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-border-subtle">
                  <th className="pb-3 pr-4 font-semibold text-text-muted text-xs uppercase tracking-wide">
                    {t('assignment')}
                  </th>
                  <th className="pb-3 pr-4 font-semibold text-text-muted text-xs uppercase tracking-wide">
                    {t('course')}
                  </th>
                  <th className="pb-3 pr-4 font-semibold text-text-muted text-xs uppercase tracking-wide text-right">
                    {t('score')}
                  </th>
                  <th className="pb-3 pr-4 font-semibold text-text-muted text-xs uppercase tracking-wide text-right">
                    {t('grade')}
                  </th>
                  <th className="pb-3 font-semibold text-text-muted text-xs uppercase tracking-wide text-right">
                    {t('date')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {recentGrades.slice(0, 5).map((g, idx) => (
                  <tr key={idx} className="hover:bg-bg-subtle transition-colors">
                    <td className="py-3 pr-4 font-medium text-text-primary">{g.assignmentName}</td>
                    <td className="py-3 pr-4 text-text-muted text-xs">{g.courseName}</td>
                    <td className="py-3 pr-4 text-right font-semibold text-text-secondary">
                      {g.grade}
                    </td>
                    <td className="py-3 pr-4 text-right">
                      <Badge
                        variant={gradeVariant(g.letterGrade)}
                        label={g.letterGrade}
                      />
                    </td>
                    <td className="py-3 text-right text-text-muted text-xs">
                      {new Date(g.gradedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
