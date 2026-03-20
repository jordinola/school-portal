'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import CourseOverviewTab from './CourseOverviewTab';
import CourseGradeLevelsTab from './CourseGradeLevelsTab';
import CourseClassesTab from './CourseClassesTab';
import type { Course } from '@/types/course';

type Tab = 'overview' | 'gradeLevels' | 'classes';

interface Props { params: Promise<{ id: string }> }

export default function CourseDetailPage({ params }: Props) {
  const { id } = use(params);
  const { t } = useTranslation('courses');
  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;

  const [course, setCourse] = useState<Course | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('overview');

  const load = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: Course }>(`/api/courses/${id}`);
      setCourse(res.data.data);
    } catch {
      setError(t('loadError'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading) return <div className="flex justify-center py-24"><p className="text-text-muted">Loading...</p></div>;
  if (error || !course) return (
    <div className="max-w-4xl mx-auto space-y-4">
      <p className="text-sm text-red-500">{error ?? t('notFound')}</p>
      <Link href="/courses" className="text-sm text-primary-text">&larr; {t('back')}</Link>
    </div>
  );

  const deptName = typeof course.department === 'object' && course.department !== null
    ? course.department.departmentName
    : (course.department as string | undefined);

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'gradeLevels', label: 'Grade Levels' },
    { key: 'classes', label: 'Classes' },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link href="/courses" className="text-sm text-primary-text hover:underline">&larr; {t('back')}</Link>

      <div className="rounded-xl border border-border-subtle bg-bg-surface p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">{course.courseName}</h1>
            <div className="flex flex-wrap gap-2 mt-2">
              <span className={`inline-block rounded px-2.5 py-0.5 text-xs font-medium ${course.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                {course.status}
              </span>
              {deptName && (
                <span className="inline-block rounded px-2.5 py-0.5 text-xs font-medium bg-blue-100 text-blue-700">
                  {deptName}
                </span>
              )}
              {course.credits !== undefined && (
                <span className="inline-block rounded px-2.5 py-0.5 text-xs font-medium bg-bg-subtle text-text-secondary">
                  {course.credits} credits
                </span>
              )}
              {course.schoolLevels.map((sl) => (
                <span
                  key={sl.schoolLevelId}
                  className="inline-block rounded px-2.5 py-0.5 text-xs font-medium bg-purple-100 text-purple-700"
                >
                  {sl.name}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-border-subtle">
        <div className="flex gap-0">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 ${
                activeTab === tab.key
                  ? 'border-primary text-primary-text'
                  : 'border-transparent text-text-secondary hover:text-text-primary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'overview' && <CourseOverviewTab course={course} />}
      {activeTab === 'gradeLevels' && (
        <CourseGradeLevelsTab
          courseId={course.courseId}
          gradeLevels={course.gradeLevels ?? []}
          courseSchoolLevelIds={course.schoolLevels.map((sl) => sl.schoolLevelId)}
          isAdmin={isAdmin}
          onRefresh={load}
        />
      )}
      {activeTab === 'classes' && <CourseClassesTab />}
    </div>
  );
}
