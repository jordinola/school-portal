'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { Badge } from '@/components/common/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { ClassRoster } from '@/components/enrollment/ClassRoster';
import type { Course, ClassSection } from '@/types/course';
import { format } from 'date-fns';

interface CourseDetailResponse {
  data: Course & {
    classSections?: ClassSection[];
  };
}

interface CourseDetailPageProps {
  params: Promise<{ id: string }>;
}

/** Format a time string (HH:MM:SS or HH:MM) to 12-hour display */
function formatTime(time?: string): string {
  if (!time) return '—';
  const [hours, minutes] = time.split(':').map(Number);
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 || 12;
  return `${displayHour}:${String(minutes).padStart(2, '0')} ${period}`;
}

/** Format an ISO date string to a readable date */
function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  try {
    return format(new Date(dateStr), 'MMM d, yyyy');
  } catch {
    return dateStr;
  }
}

export default function CourseDetailPage({ params }: CourseDetailPageProps) {
  const { id } = use(params);
  const { t } = useTranslation('courses');
  const { t: tCommon } = useTranslation('common');

  const [course, setCourse] = useState<(Course & { classSections?: ClassSection[] }) | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** classId of the section whose roster is currently expanded, or null if none. */
  const [openRosterId, setOpenRosterId] = useState<number | null>(null);

  useEffect(() => {
    const fetchCourse = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await apiClient.get<CourseDetailResponse>(`/api/courses/${id}`);
        setCourse(response.data.data);
      } catch {
        setError(t('loadError'));
      } finally {
        setIsLoading(false);
      }
    };

    fetchCourse();
  }, [id, t]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="max-w-4xl mx-auto space-y-4">
        <Alert variant="error" message={error ?? t('notFound')} />
        <Link
          href="/courses"
          className="inline-flex items-center gap-1 text-sm text-primary-text hover:text-primary-text font-medium"
        >
          &larr; {t('back')}
        </Link>
      </div>
    );
  }

  const sections = course.classSections ?? [];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back link */}
      <Link
        href="/courses"
        className="inline-flex items-center gap-1 text-sm text-primary-text hover:text-primary-text font-medium"
      >
        &larr; {t('back')}
      </Link>

      {/* Course header card */}
      <div className="rounded-xl border border-border-subtle bg-bg-surface p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-block rounded-md bg-primary-subtle px-2.5 py-0.5 text-xs font-semibold tracking-wide text-primary-text">
              {course.courseCode}
            </span>
            <h1 className="mt-2 text-2xl font-bold text-text-primary">{course.courseName}</h1>
            {course.department && (
              <p className="mt-1 text-sm text-text-muted">
                {typeof course.department === 'string' ? course.department : course.department.departmentName}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {course.isMandatory && <Badge variant="yellow" label={t('mandatory')} />}
            <Badge
              variant={course.status === 'Active' ? 'green' : 'gray'}
              label={course.status}
            />
          </div>
        </div>

        {course.description && (
          <p className="mt-4 text-sm leading-relaxed text-text-secondary">{course.description}</p>
        )}
      </div>

      {/* Info grid */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <InfoTile label={t('credits')} value={course.credits !== undefined ? String(course.credits) : '—'} />
        <InfoTile label={t('gradeLevel')} value={course.gradeLevel ?? '—'} />
        <InfoTile label={t('mandatory')} value={course.isMandatory ? 'Yes' : 'No'} />
        <InfoTile label={tCommon('status')} value={course.status} />
      </div>

      {/* Class sections */}
      <div className="rounded-xl border border-border-subtle bg-bg-surface shadow-sm overflow-hidden">
        <div className="border-b border-border-subtle px-6 py-4">
          <h2 className="text-base font-semibold text-text-primary">{t('classes')}</h2>
        </div>

        {sections.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-text-muted">{t('noClassSections')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border-subtle">
              <thead className="bg-bg-subtle">
                <tr>
                  {['Class', 'Section', 'Room', 'Schedule', 'Time', 'Teacher', 'Term', 'Enrollment', 'Roster'].map(
                    (heading) => (
                      <th
                        key={heading}
                        className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-text-muted"
                      >
                        {heading}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle bg-bg-surface">
                {sections.map((section) => {
                  const isRosterOpen = openRosterId === section.classId;
                  return (
                    <>
                      <tr key={section.classId} className="hover:bg-bg-subtle transition-colors">
                        <td className="px-4 py-3 text-sm font-medium text-text-primary">
                          {section.className}
                        </td>
                        <td className="px-4 py-3 text-sm text-text-secondary">{section.section ?? '—'}</td>
                        <td className="px-4 py-3 text-sm text-text-secondary">{section.roomNumber ?? '—'}</td>
                        <td className="px-4 py-3 text-sm text-text-secondary">{section.scheduleDays ?? '—'}</td>
                        <td className="px-4 py-3 text-sm text-text-secondary whitespace-nowrap">
                          {formatTime(section.startTime)} – {formatTime(section.endTime)}
                        </td>
                        <td className="px-4 py-3 text-sm text-text-secondary">
                          {section.teacher
                            ? `${section.teacher.firstName} ${section.teacher.lastName}`
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-sm text-text-secondary whitespace-nowrap">
                          <div>{section.term?.termName ?? '—'}</div>
                          {section.term && (
                            <div className="text-xs text-text-muted">
                              {formatDate(section.term.startDate)} – {formatDate(section.term.endDate)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-text-secondary">
                          {section.currentEnrollment !== undefined && section.maxCapacity !== undefined
                            ? `${section.currentEnrollment} / ${section.maxCapacity}`
                            : '—'}
                        </td>
                        {/* Roster toggle */}
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenRosterId(isRosterOpen ? null : section.classId)
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-border bg-bg-surface px-2.5 py-1 text-xs font-medium text-text-secondary transition-colors hover:bg-bg-subtle hover:text-primary-text"
                          >
                            {isRosterOpen ? t('hideRoster') : t('viewRoster')}
                          </button>
                        </td>
                      </tr>

                      {/* Inline roster expansion row */}
                      {isRosterOpen && (
                        <tr key={`roster-${section.classId}`}>
                          <td
                            colSpan={9}
                            className="bg-primary-subtle/40 px-6 py-4"
                          >
                            <div className="mb-2 text-sm font-semibold text-text-secondary">
                              {t('roster')} — {section.className}
                            </div>
                            <ClassRoster classId={section.classId} />
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/** Simple labeled value tile for the info grid */
function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border-subtle bg-bg-surface p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-text-muted">{label}</p>
      <p className="mt-1 text-lg font-semibold text-text-primary">{value}</p>
    </div>
  );
}
