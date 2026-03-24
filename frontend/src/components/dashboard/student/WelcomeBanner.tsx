'use client';

import { useTranslation } from 'react-i18next';

interface WelcomeBannerProps {
  studentName: string;
  gradeSection: string;
  academicYear: string;
  attendanceRate: number;
  pendingCount: number;
  attended: number;
  total: number;
}

function getGreetingKey(): 'greeting.morning' | 'greeting.afternoon' | 'greeting.evening' {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'greeting.morning';
  if (hour >= 12 && hour < 18) return 'greeting.afternoon';
  return 'greeting.evening';
}

export function WelcomeBanner({
  studentName,
  gradeSection,
  academicYear,
  attendanceRate,
  pendingCount,
  attended,
  total,
}: WelcomeBannerProps) {
  const { t } = useTranslation('dashboard');
  const greetingKey = getGreetingKey();

  return (
    <div className="rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 p-6 text-white shadow-md">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: identity */}
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-100">
            {t('studentDashboard')}
          </p>
          <h2 className="text-2xl font-bold leading-tight">
            {t(greetingKey)}, {studentName} <span aria-hidden="true">👋</span>
          </h2>
          {(gradeSection || academicYear) && (
            <p className="text-sm text-blue-100">
              {gradeSection}{gradeSection && academicYear ? ' — ' : ''}{academicYear}
            </p>
          )}
        </div>

        {/* Right: stat chips */}
        <div className="flex flex-wrap gap-3">
          <div className="rounded-xl bg-white/20 px-4 py-2 text-center backdrop-blur-sm">
            <p className="text-lg font-bold">{attendanceRate.toFixed(1)}%</p>
            <p className="text-xs text-blue-100">{t('attendanceRate')}</p>
          </div>
          <div className="rounded-xl bg-white/20 px-4 py-2 text-center backdrop-blur-sm">
            <p className="text-lg font-bold">{pendingCount}</p>
            <p className="text-xs text-blue-100">{t('pendingAssignments')}</p>
          </div>
          <div className="rounded-xl bg-white/20 px-4 py-2 text-center backdrop-blur-sm">
            <p className="text-lg font-bold">
              {attended}/{total}
            </p>
            <p className="text-xs text-blue-100">{t('classesAttended')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
