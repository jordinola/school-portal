'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  BarChart,
  Bar,
} from 'recharts';
import axiosInstance from '@/lib/axios';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/dashboard/StatCard';
import type {
  AdminOverview,
  AdminAttendanceSummary,
  EnrollmentTrendPoint,
  GradeDistributionPoint,
  TopClass,
} from '@/types/analytics';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ATTENDANCE_COLORS: Record<string, string> = {
  Present: '#22c55e',
  Absent: '#ef4444',
  Late: '#eab308',
  Excused: '#3b82f6',
};

const GRADE_BAR_COLOR = '#6366f1';

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface AdminDashboardData {
  overview: AdminOverview;
  enrollmentTrend: EnrollmentTrendPoint[];
  attendance: AdminAttendanceSummary;
  grades: GradeDistributionPoint[];
  topClasses: TopClass[];
}

export function AdminDashboard() {
  const { t } = useTranslation('dashboard');
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchAll() {
      try {
        setLoading(true);
        setError(null);

        const [overviewRes, trendRes, attendanceRes, gradesRes, topClassesRes] =
          await Promise.all([
            axiosInstance.get<{ data: AdminOverview }>('/api/analytics/admin/overview'),
            axiosInstance.get<{ data: EnrollmentTrendPoint[] }>('/api/analytics/admin/enrollment-trend'),
            axiosInstance.get<{ data: AdminAttendanceSummary }>('/api/analytics/admin/attendance'),
            axiosInstance.get<{ data: GradeDistributionPoint[] }>('/api/analytics/admin/grades'),
            axiosInstance.get<{ data: TopClass[] }>('/api/analytics/admin/top-classes'),
          ]);

        if (!cancelled) {
          setData({
            overview: overviewRes.data.data,
            enrollmentTrend: trendRes.data.data ?? [],
            attendance: attendanceRes.data.data,
            grades: gradesRes.data.data ?? [],
            topClasses: topClassesRes.data.data ?? [],
          });
        }
      } catch {
        if (!cancelled) {
          setError(t('loadError'));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchAll();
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

  const { overview, enrollmentTrend, attendance, grades, topClasses } = data;

  // Build pie data from attendance summary
  const attendancePieData = [
    { name: 'Present', value: attendance.presentCount ?? 0 },
    { name: 'Absent', value: attendance.absentCount ?? 0 },
    { name: 'Late', value: attendance.lateCount ?? 0 },
    { name: 'Excused', value: attendance.excusedCount ?? 0 },
  ];

  return (
    <div className="space-y-8">
      {/* ------------------------------------------------------------------ */}
      {/* Row 1 — Overview stat cards                                          */}
      {/* ------------------------------------------------------------------ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title={t('totalStudents')} value={overview.totalStudents ?? 0} color="blue" />
        <StatCard title={t('totalTeachers')} value={overview.totalTeachers ?? 0} color="green" />
        <StatCard title={t('totalCourses')} value={overview.totalCourses ?? 0} color="purple" />
        <StatCard title={t('totalClasses')} value={overview.totalClasses ?? 0} color="orange" />
        <StatCard
          title={t('activeEnrollments')}
          value={overview.activeEnrollments ?? 0}
          color="red"
        />
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Row 2 — Enrollment trend line chart                                  */}
      {/* ------------------------------------------------------------------ */}
      <div className="bg-bg-surface rounded-xl shadow-sm p-6">
        <h3 className="text-base font-semibold text-text-secondary mb-4">{t('enrollmentTrend')}</h3>
        {enrollmentTrend.length === 0 ? (
          <EmptyState title={t('noEnrollmentData')} />
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={enrollmentTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 12, fill: '#6b7280' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 12, fill: '#6b7280' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #e5e7eb',
                  fontSize: '12px',
                }}
              />
              <Line
                type="monotone"
                dataKey="count"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={{ r: 4, fill: '#3b82f6' }}
                activeDot={{ r: 6 }}
                name={t('enrollments')}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Row 3 — Attendance pie + Grade bar side by side                      */}
      {/* ------------------------------------------------------------------ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Attendance pie */}
        <div className="bg-bg-surface rounded-xl shadow-sm p-6">
          <h3 className="text-base font-semibold text-text-secondary mb-1">
            {t('attendanceBreakdown')}
          </h3>
          <p className="text-xs text-text-muted mb-4">
            {t('overallRate', { rate: (attendance.attendanceRate ?? 0).toFixed(1) })}
          </p>
          {attendance.totalRecords === 0 ? (
            <EmptyState title={t('noAttendanceData')} />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={attendancePieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {attendancePieData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={ATTENDANCE_COLORS[entry.name] ?? '#9ca3af'}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e5e7eb',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  iconType="circle"
                  iconSize={10}
                  wrapperStyle={{ fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Grade distribution bar */}
        <div className="bg-bg-surface rounded-xl shadow-sm p-6">
          <h3 className="text-base font-semibold text-text-secondary mb-4">
            {t('gradeDistribution')}
          </h3>
          {grades.length === 0 ? (
            <EmptyState title={t('noGradeData')} />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={grades} barSize={40}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
                  dataKey="range"
                  tick={{ fontSize: 12, fill: '#6b7280' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: '#6b7280' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e5e7eb',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill={GRADE_BAR_COLOR} radius={[4, 4, 0, 0]} name={t('students')} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Row 4 — Top classes table                                            */}
      {/* ------------------------------------------------------------------ */}
      <div className="bg-bg-surface rounded-xl shadow-sm p-6">
        <h3 className="text-base font-semibold text-text-secondary mb-4">{t('topClasses')}</h3>
        {topClasses.length === 0 ? (
          <EmptyState title={t('noClassData')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-border-subtle">
                  <th className="pb-3 pr-4 font-semibold text-text-muted text-xs uppercase tracking-wide">
                    {t('className')}
                  </th>
                  <th className="pb-3 pr-4 font-semibold text-text-muted text-xs uppercase tracking-wide">
                    {t('courseCode')}
                  </th>
                  <th className="pb-3 pr-4 font-semibold text-text-muted text-xs uppercase tracking-wide text-right">
                    {t('avgGrade')}
                  </th>
                  <th className="pb-3 font-semibold text-text-muted text-xs uppercase tracking-wide text-right">
                    {t('students')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {topClasses.map((cls) => (
                  <tr key={cls.classId} className="hover:bg-bg-subtle transition-colors">
                    <td className="py-3 pr-4 font-medium text-text-primary">{cls.className}</td>
                    <td className="py-3 pr-4 text-text-muted font-mono text-xs">
                      {cls.courseCode}
                    </td>
                    <td className="py-3 pr-4 text-right">
                      <span className="font-semibold text-indigo-600">
                        {(cls.averageGrade ?? 0).toFixed(1)}
                      </span>
                    </td>
                    <td className="py-3 text-right text-text-secondary">{cls.studentCount}</td>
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
