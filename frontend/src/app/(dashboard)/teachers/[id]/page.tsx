'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { Teacher, TeacherClass } from '@/types/teacher';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { TeacherSchedule } from '@/components/teachers/TeacherSchedule';
import { TeacherForm } from '@/components/teachers/TeacherForm';
import { DeleteTeacherModal } from '@/components/teachers/DeleteTeacherModal';
import { Spinner } from '@/components/ui/Spinner';
import { useAuthStore } from '@/store/authStore';
import { ResetPasswordButton } from '@/components/students/ResetPasswordButton';

type Tab = 'Profile' | 'Courses' | 'Schedule';

type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray';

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
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.roles?.includes('Administrator');
  const router = useRouter();

  const employmentLabels: Record<string, string> = {
    FullTime: t('fullTime'),
    PartTime: t('partTime'),
    Contract: t('contract'),
  };

  const TABS: { key: Tab; label: string }[] = [
    { key: 'Profile', label: t('tabProfile') },
    { key: 'Courses', label: t('tabCourses') },
    { key: 'Schedule', label: t('tabSchedule') },
  ];

  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [schedule, setSchedule] = useState<TeacherClass[]>([]);
  const [courses, setCourses] = useState<TeacherClass[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>('Profile');
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  useEffect(() => {
    Promise.all([
      apiClient.get(`/api/teachers/${id}`),
      apiClient.get(`/api/teachers/${id}/schedule`),
      apiClient.get(`/api/teachers/${id}/classes`),
    ])
      .then(([teacherRes, scheduleRes, classesRes]) => {
        setTeacher(teacherRes.data.data);
        setSchedule(scheduleRes.data.data);
        setCourses(classesRes.data.data);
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
      <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-6 flex flex-wrap items-start gap-6">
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
                  employmentLabels[teacher.employmentType] ??
                  teacher.employmentType
                }
              />
            )}
            {teacher.tutoredSections && teacher.tutoredSections.length > 0 && (
              <Badge
                variant="yellow"
                label={`${t('tutoredSection')} · ${teacher.tutoredSections[0].gradeLevel.levelName} – ${teacher.tutoredSections[0].sectionName}`}
              />
            )}
          </div>
          <p className="text-sm text-text-muted mt-0.5">
            #{teacher.employeeNumber}
          </p>
          {teacher.department && (
            <p className="text-sm text-text-secondary mt-1">{teacher.department.departmentName}</p>
          )}
        </div>
        {isAdmin && (
          <div className="flex gap-2 flex-shrink-0 self-start">
            <button
              type="button"
              onClick={() => setShowEditModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536M9 13l6.5-6.5a2 2 0 012.828 2.828L11.828 15.828a2 2 0 01-1.415.586H8v-2.414A2 2 0 019 13z" />
              </svg>
              {t('edit')}
            </button>
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
              </svg>
              {t('deactivate')}
            </button>
            <ResetPasswordButton
              resourceType="teacher"
              resourceId={teacher.teacherId}
              labelReset={t('resetPassword')}
              labelConfirmMessage={t('resetPasswordConfirm')}
            />
          </div>
        )}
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
                [t('department'), teacher.department?.departmentName ?? '—'],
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
                    ? employmentLabels[teacher.employmentType] ??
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

        {/* Courses tab — replaces the former Classes tab */}
        {activeTab === 'Courses' && (
          <>
            <p className="text-xs text-text-muted mb-4">{t('coursesSubtitle')}</p>
            {courses.length === 0 ? (
              <EmptyState
                title={t('noCoursesTitle')}
                description={t('noCoursesDescription')}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border-subtle">
                  <thead className="bg-bg-subtle">
                    <tr>
                      {[t('course'), t('term'), t('section'), t('enrollmentCapacity')].map((h) => (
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
                    {courses.map((cls) => (
                      <tr key={cls.classId} className="hover:bg-bg-subtle transition-colors">
                        <td className="px-4 py-3">
                          <p className="text-sm font-medium text-text-primary">{cls.course.courseName}</p>
                          <p className="text-xs text-text-muted">{cls.course.courseCode}</p>
                        </td>
                        <td className="px-4 py-3">
                          {cls.term.isCurrent ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                              {t('currentTerm')}
                            </span>
                          ) : (
                            <span className="text-sm text-text-secondary">{cls.term.termName}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-text-secondary">
                          {cls.section
                            ? `${cls.section.gradeLevel.levelName} – ${cls.section.sectionName}`
                            : '—'}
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

      {/* Edit modal */}
      {showEditModal && teacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowEditModal(false)}
          />
          <div className="relative z-10 w-full max-w-2xl max-h-[90vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
              <h2 className="text-lg font-semibold text-text-primary">{t('edit')}</h2>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="text-text-secondary hover:text-text-primary transition-colors"
                aria-label="Close"
              >
                <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <TeacherForm
                teacherId={teacher.teacherId}
                defaultValues={{
                  firstName: teacher.user.firstName,
                  lastName: teacher.user.lastName,
                  email: teacher.user.email,
                  phoneNumber: teacher.user.phoneNumber ?? '',
                  hireDate: teacher.hireDate.split('T')[0],
                  schoolLevelId: teacher.schoolLevel?.schoolLevelId ?? null,
                  departmentId: teacher.departmentId ?? null,
                  specialization: teacher.specialization ?? '',
                  qualification: teacher.qualification ?? '',
                  yearsOfExperience: teacher.yearsOfExperience ?? null,
                  employmentType: teacher.employmentType ?? '',
                  status: (teacher.status as 'Active' | 'Inactive' | 'OnLeave' | 'Resigned') ?? 'Active',
                }}
                onSuccess={() => {
                  setShowEditModal(false);
                  apiClient.get(`/api/teachers/${id}`).then((r) => setTeacher(r.data.data));
                }}
                onCancel={() => setShowEditModal(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Delete modal */}
      {showDeleteModal && teacher && (
        <DeleteTeacherModal
          teacher={teacher}
          onSuccess={() => {
            setShowDeleteModal(false);
            router.push('/teachers');
          }}
          onCancel={() => setShowDeleteModal(false)}
        />
      )}
    </div>
  );
}
