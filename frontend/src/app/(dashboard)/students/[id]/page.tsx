'use client';
import { use, useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { Student, ReportCard, StudentEnrollment } from '@/types/student';
import { Badge } from '@/components/common/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { OverviewTab } from '@/components/students/tabs/OverviewTab';
import { MedicalTab } from '@/components/students/tabs/MedicalTab';
import { EnrollmentsTab } from '@/components/students/tabs/EnrollmentsTab';
import { ReportCardTab } from '@/components/students/tabs/ReportCardTab';
import { AcademicHistoryTab } from '@/components/students/tabs/AcademicHistoryTab';
import { EnrollAcademicYearTab } from '@/components/students/tabs/EnrollAcademicYearTab';
import { StudentCoursesTab } from '@/components/students/tabs/CoursesTab';
import { StudentScheduleTab } from '@/components/students/tabs/ScheduleTab';
import { EditStudentModal } from '@/components/students/EditStudentModal';
import { ResetPasswordButton } from '@/components/students/ResetPasswordButton';

type Tab = 'Overview' | 'Medical' | 'Enrollments' | 'ReportCard' | 'AcademicHistory'
         | 'Courses' | 'Schedule' | 'Enroll';
type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray' | 'purple';

const STATUS_COLORS: Record<string, BadgeVariant> = {
  Active: 'green', Graduated: 'blue', Transferred: 'yellow', Dropped: 'red',
};

interface GradeHistoryEntry {
  historyId: number;
  status: string;
  academicYear: { yearName: string };
  section: {
    sectionName: string;
    gradeLevel: {
      levelName: string;
      schoolLevel: { name: string };
    };
    tutor: { user: { firstName: string; lastName: string } } | null;
  } | null;
}
interface PeriodGrade {
  periodGradeId: number; numericGrade: number;
  letterGrade?: string | null; notes?: string | null;
  term: { termName: string };
}

export default function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useTranslation('students');
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.roles?.includes('Administrator');
  const canViewMedical = user?.roles?.some((r) => ['Administrator', 'Teacher'].includes(r));

  const TABS: { key: Tab; label: string }[] = [
    { key: 'Overview', label: t('tabOverview') },
    { key: 'Medical', label: t('tabMedical') },
    { key: 'Enrollments', label: t('tabEnrollments') },
    { key: 'ReportCard', label: t('tabReportCard') },
    { key: 'AcademicHistory', label: t('tabAcademicHistory') },
    { key: 'Courses', label: t('tabCourses') },
    { key: 'Schedule', label: t('tabSchedule') },
    { key: 'Enroll', label: t('tabEnroll') },
  ];

  const [student, setStudent] = useState<Student | null>(null);
  const [reportCard, setReportCard] = useState<ReportCard[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>('Overview');
  const [showEdit, setShowEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [gradeHistory, setGradeHistory] = useState<GradeHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [periodGrades, setPeriodGrades] = useState<Record<number, PeriodGrade[]>>({});
  const [periodGradesLoading, setPeriodGradesLoading] = useState<Record<number, boolean>>({});
  const [expandedEnrollment, setExpandedEnrollment] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([
      apiClient.get(`/api/students/${id}`),
      apiClient.get(`/api/students/${id}/report-card`),
    ])
      .then(([sRes, rRes]) => { setStudent(sRes.data.data); setReportCard(rRes.data.data); })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (activeTab !== 'AcademicHistory' || gradeHistory.length > 0) return;
    setHistoryLoading(true);
    apiClient.get<{ data: GradeHistoryEntry[] }>(`/api/students/${id}/grade-history`)
      .then((r) => setGradeHistory(r.data.data))
      .catch(() => setHistoryError('Failed to load academic history.'))
      .finally(() => setHistoryLoading(false));
  }, [activeTab, id, gradeHistory.length]);

  const togglePeriodGrades = useCallback(async (enrollmentId: number) => {
    if (expandedEnrollment === enrollmentId) { setExpandedEnrollment(null); return; }
    setExpandedEnrollment(enrollmentId);
    if (periodGrades[enrollmentId]) return;
    setPeriodGradesLoading((p) => ({ ...p, [enrollmentId]: true }));
    try {
      const r = await apiClient.get<{ data: PeriodGrade[] }>(`/api/enrollments/${enrollmentId}/period-grades`);
      setPeriodGrades((p) => ({ ...p, [enrollmentId]: r.data.data }));
    } catch {
      setPeriodGrades((p) => ({ ...p, [enrollmentId]: [] }));
    } finally {
      setPeriodGradesLoading((p) => ({ ...p, [enrollmentId]: false }));
    }
  }, [expandedEnrollment, periodGrades]);

  if (loading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;
  if (notFound || !student) return (
    <div className="text-center py-20">
      <p className="text-text-muted">{t('notFound')}</p>
      <Link href="/students" className="mt-4 inline-block text-sm text-primary-text hover:underline">{t('back')}</Link>
    </div>
  );

  const fullName = `${student.user.firstName} ${student.user.lastName}`;
  const initials = `${student.user.firstName[0]}${student.user.lastName[0]}`.toUpperCase();
  const statusVariant: BadgeVariant = STATUS_COLORS[student.status] ?? 'gray';

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <Link href="/students" className="inline-flex items-center gap-1 text-sm text-primary-text hover:underline">
        &#8592; {t('back')}
      </Link>

      {/* Header card */}
      <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-6 flex flex-wrap items-start gap-6">
        <div className="flex-shrink-0">
          {student.user.profilePictureUrl ? (
            <img src={student.user.profilePictureUrl} className="h-16 w-16 rounded-full object-cover" alt={fullName} />
          ) : (
            <div className="h-16 w-16 rounded-full bg-primary-subtle text-primary-text text-xl font-bold flex items-center justify-center">{initials}</div>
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
              Grade {student.currentGradeLevel}{student.section ? ` — Section ${student.section}` : ''}
            </p>
          )}
        </div>
        {isAdmin && (
          <div className="flex gap-2 flex-shrink-0 self-start">
            <button type="button" onClick={() => setShowEdit(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors">
              ✏️ {t('editStudent')}
            </button>
            <ResetPasswordButton
              resourceType="student"
              resourceId={student.studentId}
              labelReset={t('resetPassword')}
              labelConfirmMessage={t('resetPasswordConfirm')}
            />
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-border">
        <nav className="-mb-px flex gap-6 overflow-x-auto">
          {TABS.map(({ key, label }) => (
            <button key={key} onClick={() => setActiveTab(key)}
              className={`whitespace-nowrap pb-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === key ? 'border-primary text-primary-text' : 'border-transparent text-text-muted hover:text-text-secondary'
              }`}
            >{label}</button>
          ))}
        </nav>
      </div>

      <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-6">
        {activeTab === 'Overview' && <OverviewTab student={student} />}
        {activeTab === 'Medical' && <MedicalTab student={student} canView={!!canViewMedical} />}
        {activeTab === 'Enrollments' && (
          <EnrollmentsTab
            enrollments={student.enrollments}
            expandedEnrollment={expandedEnrollment}
            periodGrades={periodGrades}
            periodGradesLoading={periodGradesLoading}
            onToggle={togglePeriodGrades}
          />
        )}
        {activeTab === 'ReportCard' && <ReportCardTab reportCards={reportCard} />}
        {activeTab === 'AcademicHistory' && (
          <AcademicHistoryTab gradeHistory={gradeHistory} loading={historyLoading} error={historyError} />
        )}
        {activeTab === 'Courses' && <StudentCoursesTab studentId={student.studentId} />}
        {activeTab === 'Schedule' && <StudentScheduleTab studentId={student.studentId} />}
        {activeTab === 'Enroll' && <EnrollAcademicYearTab studentId={student.studentId} />}
      </div>

      {showEdit && student && (
        <EditStudentModal
          student={student}
          onSuccess={(updated) => { setStudent(updated); setShowEdit(false); }}
          onCancel={() => setShowEdit(false)}
        />
      )}
    </div>
  );
}
