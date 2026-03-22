'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import type { AcademicYear, AcademicYearDetail } from '@/types/academicYear';
import type { ActivatePreflightResult } from '@/types/scheduleSlot';

interface Props {
  year: AcademicYear | AcademicYearDetail;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ActivateYearModal({ year, onClose, onSuccess }: Props) {
  const { t } = useTranslation('academicYears');
  const [preflight, setPreflight] = useState<ActivatePreflightResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [activating, setActivating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setPreflight(null);
    apiClient
      .get<{ data: ActivatePreflightResult }>(`/api/academic-years/${year.academicYearId}/activate/preflight`)
      .then((res) => setPreflight(res.data.data))
      .catch(() => setError('Failed to load activation details'))
      .finally(() => setLoading(false));
  }, [year.academicYearId]);

  const handleActivate = useCallback(async () => {
    setActivating(true);
    setError(null);
    try {
      await apiClient.post(`/api/academic-years/${year.academicYearId}/activate`);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg ?? 'Activation failed');
    } finally {
      setActivating(false);
    }
  }, [year.academicYearId, onSuccess, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          {t('activateModal.title')} — {year.yearName}
        </h2>

        {loading && (
          <p className="text-sm text-gray-500">{t('activateModal.loading')}</p>
        )}

        {!loading && preflight && (
          <div className="space-y-4">
            {preflight.sectionsWithNoSchedule.length > 0 && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-semibold text-amber-800 mb-2">
                  ⚠ {t('activateModal.scheduleWarningHeading')}
                </p>
                <p className="text-sm text-amber-700 mb-2">
                  {t('activateModal.scheduleWarningBody')}
                </p>
                <ul className="list-disc list-inside text-sm text-amber-800 space-y-1">
                  {preflight.sectionsWithNoSchedule.map((s) => (
                    <li key={s.sectionId}>
                      {s.gradeLevelName} — {s.sectionName}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-md border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
              <p>{t('activateModal.enrollmentNotice')}</p>
              <p className="mt-2 font-medium">
                {t('activateModal.totalSections', { count: preflight.totalSectionsToEnroll })} ·{' '}
                {t('activateModal.totalStudents', { count: preflight.totalStudentsToEnroll })}
              </p>
            </div>
          </div>
        )}

        {error && (
          <p className="mt-3 text-sm text-red-600">{error}</p>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            {t('activateModal.cancel')}
          </button>
          <button
            onClick={handleActivate}
            disabled={loading || activating || !!error}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {activating ? '...' : t('activateModal.proceed')}
          </button>
        </div>
      </div>
    </div>
  );
}
