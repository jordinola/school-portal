'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { Teacher, TeacherClass } from '@/types/teacher';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { TeacherSchedule } from '@/components/teachers/TeacherSchedule';
import { Spinner } from '@/components/ui/Spinner';

type Tab = 'Profile' | 'Classes' | 'Schedule';

type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray';

const EMPLOYMENT_LABELS: Record<string, string> = {
  FullTime: 'Full-time',
  PartTime: 'Part-time',
  Contract: 'Contract',
};

const EMPLOYMENT_COLORS: Record<string, BadgeVariant> = {
  FullTime: 'green',
  PartTime: 'blue',
  Contract: 'yellow',
};

export default function TeacherDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { t } = useTranslation('teachers');

  const TABS: { key: Tab; label: string }[] = [
    { key: 'Profile', label: t('tabProfile') },
    { key: 'Classes', label: t('tabClasses') },
    { key: 'Schedule', label: t('tabSchedule') },
  ];

  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [schedule, setSchedule] = useState<TeacherClass[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>('Profile');
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    Promise.all([
      apiClient.get(`/api/teachers/${id}`),
      apiClient.get(`/api/teachers/${id}/schedule`),
    ])
      .then(([teacherRes, scheduleRes]) => {
        setTeacher(teacherRes.data.data);
        setSchedule(scheduleRes.data.data);
      })
      .catch(() => {
        setNotFound(true);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }

  if (notFound || !teacher) {
    return (
      <div className="text-center py-20">
        <p className="text-text-muted">{t('notFound')}</p>
        <Link
          href="/teachers"
          className="mt-4 inline-block text-sm text-indigo-600 hover:underline"
        >
          {t('back')}
        </Link>
      </div>
    );
  }

  const fullName = `${teacher.user.firstName} ${teacher.user.lastName}`;
  const initials =
    `${teacher.user.firstName[0]}${teacher.user.lastName[0]}`.toUpperCase();

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Back link */}
      <Link
        href="/teachers"
        className="inline-flex items-center gap-1 text-sm text-indigo-600 hover:underline"
      >
        &#8592; {t('back')}
      </Link>

      {/* Header card */}
      <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-6 flex items-center gap-6">
        <div className="flex-shrink-0">
          {teacher.user.profilePictureUrl ? (
            <img
              src={teacher.user.profilePictureUrl}
              className="h-16 w-16 rounded-full object-cover"
              alt={fullName}
            />
          ) : (
            <div className="h-16 w-16 rounded-full bg-indigo-100 text-indigo-700 text-xl font-bold flex items-center justify-center">
              {initials}
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-bold text-text-primary">{fullName}</h1>
            <Badge
              variant={teacher.status === 'Active' ? 'green' : 'gray'}
              label={teacher.status}
            />
            {teacher.employmentType && (
              <Badge
                variant={EMPLOYMENT_COLORS[teacher.employmentType] ?? 'gray'}
                label={
                  EMPLOYMENT_LABELS[teacher.employmentType] ??
                  teacher.employmentType
                }
              />
            )}
          </div>
          <p className="text-sm text-text-muted mt-0.5">
            #{teacher.employeeNumber}
          </p>
          {teacher.department && (
            <p className="text-sm text-text-secondary mt-1">{teacher.department}</p>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-border">
        <nav className="-mb-px flex gap-6">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === key
                  ? 'border-primary text-primary-text'
                  : 'border-transparent text-text-muted hover:text-text-secondary'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab panels */}
      <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-6">
        {/* Profile tab */}
        {activeTab === 'Profile' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {(
              [
                [t('email'), teacher.user.email],
                [t('phone'), teacher.user.phoneNumber ?? '—'],
                [t('department'), teacher.department ?? '—'],
                [t('specialization'), teacher.specialization ?? '—'],
                [t('qualification'), teacher.qualification ?? '—'],
                [
                  t('yearsOfExperience'),
                  teacher.yearsOfExperience != null
                    ? String(teacher.yearsOfExperience)
                    : '—',
                ],
                [
                  t('hireDate'),
                  new Date(teacher.hireDate).toLocaleDateString(),
                ],
                [
                  t('employmentType'),
                  teacher.employmentType
                    ? EMPLOYMENT_LABELS[teacher.employmentType] ??
                      teacher.employmentType
                    : '—',
                ],
              ] as [string, string][]
            ).map(([label, value]) => (
              <div key={label}>
                <p className="text-xs text-text-muted uppercase tracking-wider">
                  {label}
                </p>
                <p className="mt-1 text-sm font-medium text-text-primary">
                  {value}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Classes tab */}
        {activeTab === 'Classes' && (
          <>
            {!teacher.classes || teacher.classes.length === 0 ? (
              <EmptyState
                title={t('noClassesTitle')}
                description={t('noClassesDescription')}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border-subtle">
                  <thead className="bg-bg-subtle">
                    <tr>
                      {[
                        t('className'),
                        t('course'),
                        t('term'),
                        t('enrollmentCapacity'),
                      ].map((h) => (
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
                    {teacher.classes.map((cls: TeacherClass) => (
                      <tr
                        key={cls.classId}
                        className="hover:bg-bg-subtle transition-colors"
                      >
                        <td className="px-4 py-3 text-sm font-medium text-text-primary">
                          {cls.className}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm font-medium text-text-primary">
                            {cls.course.courseName}
                          </p>
                          <p className="text-xs text-text-muted">
                            {cls.course.courseCode}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-sm text-text-secondary">
                          {cls.term.termName}
                        </td>
                        <td className="px-4 py-3 text-sm text-text-secondary">
                          {cls.currentEnrollment != null
                            ? cls.maxCapacity != null
                              ? `${cls.currentEnrollment} / ${cls.maxCapacity}`
                              : String(cls.currentEnrollment)
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* Schedule tab */}
        {activeTab === 'Schedule' && <TeacherSchedule schedule={schedule} />}
      </div>
    </div>
  );
}
