'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { AttendanceMarker } from '@/components/attendance/AttendanceMarker';
import { AttendanceReport } from '@/components/attendance/AttendanceReport';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { EmptyState } from '@/components/common/EmptyState';
import type { ClassSection } from '@/types/course';

// ---------------------------------------------------------------------------
// Teacher / Admin view
// ---------------------------------------------------------------------------

function TeacherAttendanceView() {
  const { t } = useTranslation('attendance');

  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [classesLoading, setClassesLoading] = useState(true);
  const [classesError, setClassesError] = useState<string | null>(null);

  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(
    format(new Date(), 'yyyy-MM-dd')
  );
  const [showReport, setShowReport] = useState(false);

  useEffect(() => {
    const fetchClasses = async () => {
      setClassesLoading(true);
      try {
        const res = await apiClient.get<{ data: ClassSection[] }>('/api/classes');
        setClasses(res.data.data);
      } catch {
        setClassesError(t('loadClassesError'));
      } finally {
        setClassesLoading(false);
      }
    };
    fetchClasses();
  }, [t]);

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          {/* Class selector */}
          <div className="flex flex-col gap-1 flex-1">
            <label className="text-sm font-medium text-text-secondary">{t('selectClass')}</label>
            {classesError && <Alert variant="error" message={classesError} />}
            {classesLoading ? (
              <div className="flex items-center gap-2 text-sm text-text-muted">
                <Spinner size="sm" />
              </div>
            ) : (
              <select
                value={selectedClassId ?? ''}
                onChange={(e) => {
                  setSelectedClassId(Number(e.target.value) || null);
                  setShowReport(false);
                }}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">-- Choose a class --</option>
                {classes.map((c) => (
                  <option key={c.classId} value={c.classId}>
                    {c.course.courseName} ({c.className})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Date picker */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-text-secondary">{t('selectDate')}</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              max={format(new Date(), 'yyyy-MM-dd')}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {selectedClassId && selectedDate ? (
        <>
          {/* Attendance marker */}
          <AttendanceMarker classId={selectedClassId} date={selectedDate} />

          {/* Report toggle */}
          <div className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-text-secondary">{t('attendanceReport')}</h2>
              <button
                type="button"
                onClick={() => setShowReport((v) => !v)}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-bg-subtle transition-colors"
              >
                {showReport ? t('hideReport') : t('showReport')}
              </button>
            </div>
            {showReport && <AttendanceReport classId={selectedClassId} />}
          </div>
        </>
      ) : (
        !classesLoading && (
          <EmptyState
            title={t('selectClassAndDate')}
            description={t('selectClassAndDateDescription')}
          />
        )
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Student view — shows own attendance across all enrollments
// ---------------------------------------------------------------------------

interface StudentAttendanceRecord {
  attendanceId: number;
  attendanceDate: string;
  status: 'Present' | 'Absent' | 'Late' | 'Excused';
  notes?: string;
  class?: {
    className: string;
    course: { courseName: string };
  };
}

const statusBadgeClass: Record<StudentAttendanceRecord['status'], string> = {
  Present: 'bg-green-100 text-green-800',
  Absent: 'bg-red-100 text-red-800',
  Late: 'bg-yellow-100 text-yellow-800',
  Excused: 'bg-blue-100 text-blue-800',
};

function StudentAttendanceView() {
  const { t } = useTranslation('attendance');

  const [records, setRecords] = useState<StudentAttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await apiClient.get<{ data: StudentAttendanceRecord[] }>(
          '/api/attendance/my'
        );
        setRecords(res.data.data);
      } catch {
        setError(t('loadRecordsError'));
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [t]);

  /** Map status value to translated label */
  const statusLabel = (status: StudentAttendanceRecord['status']): string => {
    const keyMap: Record<StudentAttendanceRecord['status'], string> = {
      Present: 'present',
      Absent: 'absent',
      Late: 'late',
      Excused: 'excused',
    };
    return t(keyMap[status]);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="md" />
      </div>
    );
  }

  if (error) {
    return <Alert variant="error" message={error} />;
  }

  if (!records.length) {
    return (
      <EmptyState
        title={t('noRecords')}
        description={t('noRecordsDescription')}
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border-subtle bg-bg-surface shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-bg-subtle border-b border-border-subtle">
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('date')}
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('class')}
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('status')}
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              {t('notes')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {records.map((r) => (
            <tr key={r.attendanceId} className="hover:bg-bg-subtle/50 transition-colors">
              <td className="px-4 py-3 text-text-secondary whitespace-nowrap">
                {format(new Date(r.attendanceDate), 'MMM d, yyyy')}
              </td>
              <td className="px-4 py-3 text-text-secondary">
                {r.class ? (
                  <>
                    <span className="font-medium">{r.class.course.courseName}</span>
                    <span className="text-text-muted"> ({r.class.className})</span>
                  </>
                ) : (
                  '—'
                )}
              </td>
              <td className="px-4 py-3">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass[r.status]}`}
                >
                  {statusLabel(r.status)}
                </span>
              </td>
              <td className="px-4 py-3 text-text-muted">
                {r.notes ?? <span className="italic text-text-muted">—</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AttendancePage() {
  const { t } = useTranslation('attendance');
  const user = useAuthStore((s) => s.user);
  const isTeacherOrAdmin = user?.roles?.some((r) =>
    ['Teacher', 'Administrator'].includes(r)
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>
      {isTeacherOrAdmin ? <TeacherAttendanceView /> : <StudentAttendanceView />}
    </div>
  );
}
