'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/common/EmptyState';
import { useAttendanceSocket } from '@/hooks/useAttendanceSocket';

type Status = 'Present' | 'Absent' | 'Late' | 'Excused';

interface Student {
  enrollmentId: number;
  studentId: number;
  name: string;
  studentNumber: string;
  profilePictureUrl?: string;
}

interface AttendanceState {
  status: Status;
  notes: string;
  /** Populated when an existing record is found for that enrollment + date */
  attendanceId?: number;
}

const STATUS_OPTIONS: Status[] = ['Present', 'Absent', 'Late', 'Excused'];

// Attendance status toggles keep vivid colors — they must stay readable in both modes
const statusActiveClass: Record<Status, string> = {
  Present: 'bg-green-100 text-green-800 border-green-300',
  Absent: 'bg-red-100 text-red-800 border-red-300',
  Late: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  Excused: 'bg-blue-100 text-blue-800 border-blue-300',
};

interface AttendanceMarkerProps {
  classId: number;
  /** ISO date string: YYYY-MM-DD */
  date: string;
}

export function AttendanceMarker({ classId, date }: AttendanceMarkerProps) {
  const { t } = useTranslation('attendance');

  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<Record<number, AttendanceState>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Real-time attendance updates from other connected users
  const { lastUpdate } = useAttendanceSocket(classId ?? null);

  useEffect(() => {
    if (!classId || !date) return;

    const load = async () => {
      setLoading(true);
      setMessage(null);
      try {
        const [rosterRes, attendanceRes] = await Promise.all([
          apiClient.get<{ data: unknown[] }>(`/api/enrollments/class/${classId}`),
          apiClient.get<{ data: unknown[] }>(
            `/api/attendance/class/${classId}/date/${date}`
          ),
        ]);

        const roster: Student[] = (
          rosterRes.data.data as Array<{
            enrollmentId: number;
            student: {
              studentId: number;
              studentNumber: string;
              user: {
                firstName: string;
                lastName: string;
                profilePictureUrl?: string;
              };
            };
          }>
        ).map((e) => ({
          enrollmentId: e.enrollmentId,
          studentId: e.student.studentId,
          name: `${e.student.user.firstName} ${e.student.user.lastName}`,
          studentNumber: e.student.studentNumber,
          profilePictureUrl: e.student.user.profilePictureUrl,
        }));

        setStudents(roster);

        // Pre-populate with existing attendance records
        const existing = attendanceRes.data.data as Array<{
          attendanceId: number;
          status: Status;
          notes?: string;
          enrollment: { enrollmentId: number };
        }>;

        const init: Record<number, AttendanceState> = {};
        roster.forEach((s) => {
          const found = existing.find(
            (a) => a.enrollment.enrollmentId === s.enrollmentId
          );
          init[s.enrollmentId] = {
            status: found?.status ?? 'Present',
            notes: found?.notes ?? '',
            attendanceId: found?.attendanceId,
          };
        });

        setAttendance(init);
      } catch {
        setMessage({ type: 'error', text: t('loadError') });
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [classId, date, t]);

  /**
   * Merge real-time socket updates into the local attendance state.
   * Only merges when the update belongs to the currently loaded classId and
   * the status value is one of the known Status options (defensive guard).
   */
  useEffect(() => {
    if (!lastUpdate) return;
    if (lastUpdate.classId !== classId) return;

    const validStatuses: Status[] = ['Present', 'Absent', 'Late', 'Excused'];
    if (!validStatuses.includes(lastUpdate.status as Status)) return;

    setAttendance((prev) => {
      // Only update if the enrollment is already in the local map
      if (!(lastUpdate.enrollmentId in prev)) return prev;
      return {
        ...prev,
        [lastUpdate.enrollmentId]: {
          ...prev[lastUpdate.enrollmentId],
          status: lastUpdate.status as Status,
        },
      };
    });
  }, [lastUpdate, classId]);

  const setStatus = (enrollmentId: number, status: Status) => {
    setAttendance((prev) => ({
      ...prev,
      [enrollmentId]: { ...prev[enrollmentId], status },
    }));
  };

  const setNotes = (enrollmentId: number, notes: string) => {
    setAttendance((prev) => ({
      ...prev,
      [enrollmentId]: { ...prev[enrollmentId], notes },
    }));
  };

  const submitAll = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const records = students.map((s) => ({
        enrollmentId: s.enrollmentId,
        classId,
        attendanceDate: date,
        status: attendance[s.enrollmentId]?.status ?? 'Present',
        notes: attendance[s.enrollmentId]?.notes || undefined,
      }));
      await apiClient.post('/api/attendance/bulk', { records });
      setMessage({
        type: 'success',
        text: `Attendance saved for ${records.length} student${records.length !== 1 ? 's' : ''}.`,
      });
    } catch (err: unknown) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setMessage({
        type: 'error',
        text: axiosError.response?.data?.error ?? t('saveError'),
      });
    } finally {
      setSaving(false);
    }
  };

  /** Map Status enum value to translation key */
  const statusLabel = (st: Status): string => {
    const keyMap: Record<Status, string> = {
      Present: 'present',
      Absent: 'absent',
      Late: 'late',
      Excused: 'excused',
    };
    return t(keyMap[st]);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="md" />
      </div>
    );
  }

  if (!students.length) {
    return (
      <EmptyState
        title={t('noStudentsEnrolled')}
        description={t('noStudentsEnrolledDescription')}
      />
    );
  }

  return (
    <div className="space-y-4">
      {message && <Alert variant={message.type} message={message.text} />}

      {/* Attendance table */}
      <div className="overflow-x-auto rounded-xl border border-border-subtle bg-bg-surface shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-bg-subtle border-b border-border-subtle">
              <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
                <div className="flex items-center gap-2">
                  <span>{t('student')}</span>
                  {/* Live indicator — visible when a socket connection is active */}
                  {lastUpdate !== null && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-green-700">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-75" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-600" />
                      </span>
                      Live
                    </span>
                  )}
                </div>
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
                {t('status')}
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider w-56">
                {t('notes')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {students.map((s) => {
              const state = attendance[s.enrollmentId] ?? {
                status: 'Present' as Status,
                notes: '',
              };
              const initials = s.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .toUpperCase()
                .slice(0, 2);

              return (
                <tr
                  key={s.enrollmentId}
                  className="hover:bg-bg-subtle/50 transition-colors"
                >
                  {/* Student cell */}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="h-8 w-8 flex-shrink-0 rounded-full bg-primary-subtle text-primary-text text-xs font-semibold flex items-center justify-center overflow-hidden">
                        {s.profilePictureUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={s.profilePictureUrl}
                            className="h-8 w-8 object-cover"
                            alt=""
                          />
                        ) : (
                          initials
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-text-primary">{s.name}</p>
                        <p className="text-xs text-text-muted">#{s.studentNumber}</p>
                      </div>
                    </div>
                  </td>

                  {/* Status toggle buttons — keep vivid colors for clarity */}
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {STATUS_OPTIONS.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setStatus(s.enrollmentId, st)}
                          className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                            state.status === st
                              ? statusActiveClass[st]
                              : 'bg-bg-surface text-text-muted border-border hover:border-border hover:text-text-secondary'
                          }`}
                        >
                          {statusLabel(st)}
                        </button>
                      ))}
                    </div>
                  </td>

                  {/* Notes */}
                  <td className="px-4 py-3">
                    <input
                      type="text"
                      value={state.notes}
                      onChange={(e) => setNotes(s.enrollmentId, e.target.value)}
                      placeholder={t('notes')}
                      className="w-full text-xs rounded border border-border px-2 py-1.5 bg-bg-surface text-text-primary focus:border-blue-400 focus:outline-none"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Submit */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={submitAll}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60 transition-colors"
        >
          {saving && <Spinner size="sm" />}
          {saving ? t('saving') : t('save')}
        </button>
      </div>
    </div>
  );
}
