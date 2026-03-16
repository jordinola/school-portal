'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import type { AcademicYear, AcademicYearDetail } from '@/types/academicYear';
import { Alert } from '@/components/ui/Alert';

interface Props {
  year: AcademicYear | AcademicYearDetail;
  onSuccess: () => void;
  onClose: () => void;
}

export default function ActivateYearModal({ year, onSuccess, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [isActivating, setIsActivating] = useState(false);

  const handleActivate = async () => {
    setError(null);
    setIsActivating(true);
    try {
      await apiClient.patch(`/api/academic-years/${year.academicYearId}/activate`);
      onSuccess();
    } catch (err) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setError(axiosError.response?.data?.error ?? 'Failed to activate academic year.');
    } finally {
      setIsActivating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Activate Academic Year</h2>
        {error && <Alert variant="error" message={error} />}
        <p className="text-sm text-text-secondary">
          Are you sure you want to activate{' '}
          <span className="font-semibold text-text-primary">{year.yearName}</span>? This will mark the year
          as active. Only one active academic year is allowed at a time.
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleActivate}
            disabled={isActivating}
            className="flex-1 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 transition-colors disabled:opacity-50"
          >
            {isActivating ? 'Activating…' : 'Activate'}
          </button>
        </div>
      </div>
    </div>
  );
}
