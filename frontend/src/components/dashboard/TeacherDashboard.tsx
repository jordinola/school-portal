'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import axiosInstance from '@/lib/axios';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/dashboard/StatCard';
import type { TeacherDashboard as TeacherDashboardData } from '@/types/analytics';

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function TeacherDashboard() {
  const { t } = useTranslation('dashboard');
  const [data, setData] = useState<TeacherDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchDashboard() {
      try {
        setLoading(true);
        setError(null);
        const res = await axiosInstance.get<TeacherDashboardData>(
          '/api/analytics/teacher/dashboard'
        );
        if (!cancelled) {
          setData(res.data);
        }
      } catch {
        if (!cancelled) {
          setError(t('teacherLoadError'));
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

  const { classes, recentAttendance } = data;

  // Derive totals for top-level stat cards
  const totalStudents = classes.reduce((sum, c) => sum + c.studentCount, 0);
  const totalPending = classes.reduce((sum, c) => sum + c.pendingSubmissions, 0);

  return (
    <div className="space-y-8">
      {/* ------------------------------------------------------------------ */}
      {/* Summary stat cards                                                   */}
      {/* ------------------------------------------------------------------ */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title={t('myClasses')} value={classes.length} color="blue" />
        <StatCard title={t('totalStudents')} value={totalStudents} color="green" />
        <StatCard
          title={t('pendingSubmissions')}
          value={totalPending}
          color={totalPending > 0 ? 'orange' : 'green'}
        />
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* My Classes cards                                                      */}
      {/* ------------------------------------------------------------------ */}
      <div>
        <h3 className="text-base font-semibold text-text-secondary mb-4">{t('myClasses')}</h3>
        {classes.length === 0 ? (
          <EmptyState
            title={t('noClassesAssigned')}
            description={t('noClassesAssignedDesc')}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {classes.map((cls) => (
              <div
                key={cls.id}
                className="bg-bg-surface rounded-xl shadow-sm border border-border-subtle p-5 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between">
                  <p className="font-semibold text-text-primary text-sm leading-snug">
                    {cls.name}
                  </p>
                  {cls.pendingSubmissions > 0 && (
                    <span className="inline-flex items-center rounded-full bg-orange-100 text-orange-700 text-xs font-medium px-2 py-0.5 whitespace-nowrap">
                      {t('pending', { count: cls.pendingSubmissions })}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-sm text-text-muted">
                  <svg
                    className="h-4 w-4 text-text-muted flex-shrink-0"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                  <span>{t('studentsCount', { count: cls.studentCount })}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Recent Attendance bar chart                                           */}
      {/* ------------------------------------------------------------------ */}
      <div className="bg-bg-surface rounded-xl shadow-sm p-6">
        <h3 className="text-base font-semibold text-text-secondary mb-4">
          {t('recentAttendance')}
        </h3>
        {recentAttendance.length === 0 ? (
          <EmptyState title={t('noRecentAttendance')} />
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={recentAttendance} barCategoryGap="35%">
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: '#6b7280' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#6b7280' }}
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
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar
                dataKey="present"
                name={t('present')}
                fill="#22c55e"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="total"
                name={t('total')}
                fill="#93c5fd"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
