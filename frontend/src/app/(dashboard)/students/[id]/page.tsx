'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { Student, ReportCard, StudentEnrollment } from '@/types/student';
import { Badge } from '@/components/common/Badge';
import { ReportCardTable } from '@/components/students/ReportCardTable';
import { Spinner } from '@/components/ui/Spinner';

type Tab = 'Overview' | 'Medical' | 'Enrollments' | 'Report Card';
const TABS: Tab[] = ['Overview', 'Medical', 'Enrollments', 'Report Card'];

type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray';

const STATUS_COLORS: Record<string, BadgeVariant> = {
  Active: 'green',
  Graduated: 'blue',
  Transferred: 'yellow',
  Dropped: 'red',
};

export default function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const user = useAuthStore((s) => s.user);
  const canViewMedical = user?.roles?.some((r) =>
    ['Administrator', 'Teacher'].includes(r)
  );

  const [student, setStudent] = useState<Student | null>(null);
  const [reportCard, setReportCard] = useState<ReportCard[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>('Overview');
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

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
        <p className="text-text-muted">Student not found.</p>
        <Link href="/students" className="mt-4 inline-block text-sm text-primary-text hover:underline">
          Back to Students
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
        &#8592; Back to Students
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
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`whitespace-nowrap pb-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab
                  ? 'border-primary text-primary-text'
                  : 'border-transparent text-text-muted hover:text-text-secondary'
              }`}
            >
              {tab}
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
                ['Email', student.user.email],
                ['Phone', student.user.phoneNumber ?? '—'],
                [
                  'Enrollment Date',
                  new Date(student.enrollmentDate).toLocaleDateString(),
                ],
                ['Blood Group', student.bloodGroup ?? '—'],
                ['Emergency Contact', student.emergencyContactName ?? '—'],
                ['Emergency Phone', student.emergencyContactPhone ?? '—'],
                [
                  'Relationship',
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
                  Medical Conditions
                </p>
                <p className="mt-1 text-sm text-text-primary">
                  {student.medicalConditions ?? 'None reported'}
                </p>
              </div>
              <div>
                <p className="text-xs text-text-muted uppercase tracking-wider">
                  Allergies
                </p>
                <p className="mt-1 text-sm text-text-primary">
                  {student.allergies ?? 'None reported'}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-center text-text-muted py-8">
              Access restricted. Only administrators and teachers can view
              medical information.
            </p>
          ))}

        {activeTab === 'Enrollments' && (
          <>
            {!student.enrollments || student.enrollments.length === 0 ? (
              <p className="text-center text-text-muted py-8">
                No active enrollments
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border-subtle">
                  <thead className="bg-bg-subtle">
                    <tr>
                      {['Class', 'Course', 'Term', 'Teacher'].map((h) => (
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
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {activeTab === 'Report Card' && (
          <ReportCardTable reportCards={reportCard} />
        )}
      </div>
    </div>
  );
}
