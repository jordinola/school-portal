'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { Student, ReportCard, StudentEnrollment } from '@/types/student';
import { Badge } from '@/components/common/Badge';
import { ReportCardTable } from '@/components/students/ReportCardTable';
import { Spinner } from '@/components/ui/Spinner';

type Tab = 'Overview' | 'Medical' | 'Enrollments' | 'Report Card' | 'Academic History';

type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray' | 'purple';

const STATUS_COLORS: Record<string, BadgeVariant> = {
  Active: 'green',
  Graduated: 'blue',
  Transferred: 'yellow',
  Dropped: 'red',
};

const HISTORY_STATUS_COLORS: Record<string, BadgeVariant> = {
  InProgress: 'blue',
  Promoted: 'green',
  Retained: 'yellow',
  Transferred: 'gray',
  Graduated: 'purple',
};

interface GradeHistoryEntry {
  historyId: number;
  status: string;
  academicYear: { yearName: string };
  schoolLevel?: { name: string } | null;
  gradeLevel: { name: string };
  section?: { sectionName: string } | null;
  tutor?: { user: { firstName: string; lastName: string } } | null;
}

interface PeriodGrade {
  periodGradeId: number;
  numericGrade: number;
  letterGrade?: string | null;
  notes?: string | null;
  term: { termName: string };
}

export default function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { t } = useTranslation('students');
  const user = useAuthStore((s) => s.user);
  const canViewMedical = user?.roles?.some((r) =>
    ['Administrator', 'Teacher'].includes(r)
  );

  const TABS: { key: Tab; label: string }[] = [
    { key: 'Overview', label: t('tabOverview') },
    { key: 'Medical', label: t('tabMedical') },
    { key: 'Enrollments', label: t('tabEnrollments') },
    { key: 'Report Card', label: t('tabReportCard') },
    { key: 'Academic History', label: 'Academic History' },
  ];

  const [student, setStudent] = useState<Student | null>(null);
  const [reportCard, setReportCard] = useState<ReportCard[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>('Overview');
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Academic History state
  const [gradeHistory, setGradeHistory] = useState<GradeHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  // Period Grades state — keyed by enrollmentId
  const [periodGrades, setPeriodGrades] = useState<Record<number, PeriodGrade[]>>({});
  const [periodGradesLoading, setPeriodGradesLoading] = useState<Record<number, boolean>>({});
  const [expandedEnrollment, setExpandedEnrollment] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([
      apiClient.get(`/api/students/${id}`),
      apiClient.get(`/api/students/${id}/report-card`),
    ])
      .then(([studentRes, reportRes]) => {
        setStudent(studentRes.data.data);
        setReportCard(reportRes.data.data);
      })
      .catch(() => {
        setNotFound(true);
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (activeTab !== 'Academic History') return;
    if (gradeHistory.length > 0) return; // already loaded
    setHistoryLoading(true);
    setHistoryError(null);
    apiClient
      .get<{ data: GradeHistoryEntry[] }>(`/api/students/${id}/grade-history`)
      .then((res) => setGradeHistory(res.data.data))
      .catch(() => setHistoryError('Failed to load academic history.'))
      .finally(() => setHistoryLoading(false));
  }, [activeTab, id, gradeHistory.length]);

  const togglePeriodGrades = async (enrollmentId: number) => {
    if (expandedEnrollment === enrollmentId) {
      setExpandedEnrollment(null);
      return;
    }
    setExpandedEnrollment(enrollmentId);
    if (periodGrades[enrollmentId]) return; // already loaded
    setPeriodGradesLoading((prev) => ({ ...prev, [enrollmentId]: true }));
    try {
      const res = await apiClient.get<{ data: PeriodGrade[] }>(
        `/api/enrollments/${enrollmentId}/period-grades`
      );
      setPeriodGrades((prev) => ({ ...prev, [enrollmentId]: res.data.data }));
    } catch {
      setPeriodGrades((prev) => ({ ...prev, [enrollmentId]: [] }));
    } finally {
      setPeriodGradesLoading((prev) => ({ ...prev, [enrollmentId]: false }));
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }

  if (notFound || !student) {
    return (
      <div className="text-center py-20">
        <p className="text-text-muted">{t('notFound')}</p>
        <Link href="/students" className="mt-4 inline-block text-sm text-primary-text hover:underline">
          {t('back')}
        </Link>
      </div>
    );
  }

  const fullName = `${student.user.firstName} ${student.user.lastName}`;
  const initials = `${student.user.firstName[0]}${student.user.lastName[0]}`.toUpperCase();
  const statusVariant: BadgeVariant = STATUS_COLORS[student.status] ?? 'gray';

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Back link */}
      <Link
        href="/students"
        className="inline-flex items-center gap-1 text-sm text-primary-text hover:underline"
      >
        &#8592; {t('back')}
      </Link>

      {/* Header card */}
      <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-6 flex items-center gap-6">
        <div className="flex-shrink-0">
          {student.user.profilePictureUrl ? (
            <img
              src={student.user.profilePictureUrl}
              className="h-16 w-16 rounded-full object-cover"
              alt={fullName}
            />
          ) : (
            <div className="h-16 w-16 rounded-full bg-primary-subtle text-primary-text text-xl font-bold flex items-center justify-center">
              {initials}
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-bold text-text-primary">{fullName}</h1>
            <Badge variant={statusVariant} label={student.status} />
          </div>
          <p className="text-sm text-text-muted mt-0.5">#{student.studentNumber}</p>
          {student.currentGradeLevel && (
            <p className="text-sm text-text-secondary mt-1">
              Grade {student.currentGradeLevel}
              {student.section ? ` — Section ${student.section}` : ''}
            </p>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-border">
        <nav className="-mb-px flex gap-6 overflow-x-auto">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`whitespace-nowrap pb-3 text-sm font-medium border-b-2 transition-colors ${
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
        {activeTab === 'Overview' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {(
              [
                [t('email'), student.user.email],
                [t('phone'), student.user.phoneNumber ?? '—'],
                [
                  t('enrollmentDate'),
                  new Date(student.enrollmentDate).toLocaleDateString(),
                ],
                [t('bloodGroup'), student.bloodGroup ?? '—'],
                [t('emergencyContact'), student.emergencyContactName ?? '—'],
                [t('emergencyPhone'), student.emergencyContactPhone ?? '—'],
                [
                  t('relationship'),
                  student.emergencyContactRelationship ?? '—',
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

        {activeTab === 'Medical' &&
          (canViewMedical ? (
            <div className="space-y-6">
              <div>
                <p className="text-xs text-text-muted uppercase tracking-wider">
                  {t('medicalConditions')}
                </p>
                <p className="mt-1 text-sm text-text-primary">
                  {student.medicalConditions ?? t('noneReported')}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted uppercase tracking-wider">
                  {t('allergies')}
                </p>
                <p className="mt-1 text-sm text-text-primary">
                  {student.allergies ?? t('noneReported')}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-center text-text-muted py-8">
              {t('medicalRestricted')}
            </p>
          ))}

        {activeTab === 'Enrollments' && (
          <>
            {!student.enrollments || student.enrollments.length === 0 ? (
              <p className="text-center text-text-muted py-8">
                {t('noEnrollments')}
              </p>
            ) : (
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
                      {student.enrollments.map((enrollment: StudentEnrollment) => (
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
                              {enrollment.class.term.termName}
                            </td>
                            <td className="px-4 py-3 text-sm text-text-secondary">
                              {enrollment.class.teacher
                                ? `${enrollment.class.teacher.user.firstName} ${enrollment.class.teacher.user.lastName}`
                                : '—'}
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => togglePeriodGrades(enrollment.enrollmentId)}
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
                                        {['Term', 'Numeric Grade', 'Letter Grade', 'Notes'].map(
                                          (h) => (
                                            <th
                                              key={h}
                                              className="px-3 py-2 text-left text-xs font-medium text-text-muted uppercase tracking-wider"
                                            >
                                              {h}
                                            </th>
                                          )
                                        )}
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
            )}
          </>
        )}

        {activeTab === 'Report Card' && (
          <ReportCardTable reportCards={reportCard} />
        )}

        {activeTab === 'Academic History' && (
          <>
            {historyLoading ? (
              <div className="flex justify-center py-8">
                <Spinner size="lg" />
              </div>
            ) : historyError ? (
              <p className="text-center text-red-500 py-8">{historyError}</p>
            ) : gradeHistory.length === 0 ? (
              <p className="text-center text-text-muted py-8">
                No academic history found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border-subtle">
                  <thead className="bg-bg-subtle">
                    <tr>
                      {[
                        'Academic Year',
                        'School Level',
                        'Grade Level',
                        'Section',
                        'Tutor',
                        'Status',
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
                    {gradeHistory.map((entry) => {
                      const histVariant: BadgeVariant =
                        HISTORY_STATUS_COLORS[entry.status] ?? 'gray';
                      return (
                        <tr
                          key={entry.historyId}
                          className="hover:bg-bg-subtle transition-colors"
                        >
                          <td className="px-4 py-3 text-sm text-text-primary">
                            {entry.academicYear.yearName}
                          </td>
                          <td className="px-4 py-3 text-sm text-text-secondary">
                            {entry.schoolLevel?.name ?? '—'}
                          </td>
                          <td className="px-4 py-3 text-sm text-text-primary">
                            {entry.gradeLevel.name}
                          </td>
                          <td className="px-4 py-3 text-sm text-text-secondary">
                            {entry.section?.sectionName ?? '—'}
                          </td>
                          <td className="px-4 py-3 text-sm text-text-secondary">
                            {entry.tutor
                              ? `${entry.tutor.user.firstName} ${entry.tutor.user.lastName}`
                              : '—'}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={histVariant} label={entry.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
