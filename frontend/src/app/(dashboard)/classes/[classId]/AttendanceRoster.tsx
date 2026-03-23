'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import type { AttendanceRoster, AttendanceRosterEntry, AttendanceStatus } from '@/types/classSession';

interface Props {
  classId: number;
  sessionId: number;
}

const STATUSES: AttendanceStatus[] = ['Present', 'Absent', 'Late', 'Excused'];

export default function AttendanceRosterComponent({ classId, sessionId }: Props) {
  const { t } = useTranslation('classes');
  const [roster, setRoster] = useState<AttendanceRosterEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState(false);

  useEffect(() => {
    setFetchError(false);
    apiClient
      .get<{ data: AttendanceRoster }>(`/api/classes/${classId}/sessions/${sessionId}/attendance`)
      .then((res) => {
        setRoster(res.data.data.roster);
      })
      .catch(() => { setFetchError(true); });
  }, [classId, sessionId]);

  const setStatus = useCallback((enrollmentId: number, status: AttendanceStatus) => {
    setRoster((prev) =>
      prev.map((r) => (r.enrollmentId === enrollmentId ? { ...r, status } : r))
    );
  }, []);

  const markAllPresent = useCallback(() => {
    setRoster((prev) => prev.map((r) => ({ ...r, status: 'Present' as AttendanceStatus })));
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await apiClient.put(`/api/classes/${classId}/sessions/${sessionId}/attendance`, {
        records: roster.map((r) => ({ enrollmentId: r.enrollmentId, status: r.status ?? 'Present' })),
      });
    } catch {
      setSaveError(t('saveError'));
    } finally {
      setSaving(false);
    }
  }, [classId, sessionId, roster, t]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">{t('attendance')}</h3>
        <button onClick={markAllPresent} className="text-xs font-medium text-green-600 dark:text-green-400 hover:underline">
          {t('markAllPresent')}
        </button>
      </div>

      {fetchError && <p className="text-sm text-red-600">{t('loadError')}</p>}

      {!fetchError && roster.length === 0 && (
        <p className="text-sm text-gray-400 text-center py-4">{t('noEnrolledStudents')}</p>
      )}

      {roster.length > 0 && (
      <div className="rounded-md border border-gray-200 dark:border-gray-700 overflow-hidden">
        <table className="w-full text-sm">
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {roster.map((entry) => (
              <tr key={entry.enrollmentId} className="hover:bg-gray-50 dark:hover:bg-gray-700/40">
                <td className="px-3 py-2 font-medium text-gray-800 dark:text-gray-200">{entry.studentName}</td>
                <td className="px-3 py-2">
                  <div className="flex gap-1 flex-wrap">
                    {STATUSES.map((s) => (
                      <button
                        key={s}
                        onClick={() => setStatus(entry.enrollmentId, s)}
                        className={`rounded px-2 py-0.5 text-xs font-medium transition-colors ${
                          entry.status === s
                            ? s === 'Present' ? 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 ring-1 ring-green-400'
                              : s === 'Absent' ? 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 ring-1 ring-red-400'
                              : s === 'Late' ? 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300 ring-1 ring-yellow-400'
                              : 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 ring-1 ring-blue-400'
                            : 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                        }`}
                      >
                        {t(`attendanceStatus.${s}`)}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      <button
        onClick={handleSave}
        disabled={saving}
        className="w-full rounded-md bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {saving ? t('savingSession') : t('saveSession')}
      </button>
      {saveError && <p className="text-sm text-red-600">{saveError}</p>}
    </div>
  );
}
