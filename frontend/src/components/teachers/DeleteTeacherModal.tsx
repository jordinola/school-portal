'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import apiClient from '@/lib/axios';
import { Teacher } from '@/types/teacher';

interface DeleteTeacherModalProps {
  teacher: Teacher;
  onSuccess: () => void;
  onCancel: () => void;
}

export function DeleteTeacherModal({ teacher, onSuccess, onCancel }: DeleteTeacherModalProps) {
  const { t } = useTranslation('teachers');
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const fullName = `${teacher.user.firstName} ${teacher.user.lastName}`;

  const handleConfirm = async () => {
    setStatus('loading');
    setErrorMessage('');
    try {
      await apiClient.delete(`/api/teachers/${teacher.teacherId}`);
      onSuccess();
    } catch (err: unknown) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setErrorMessage(axiosError.response?.data?.error ?? t('loadError'));
      setStatus('error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onCancel} />
      <div className="relative z-10 w-full max-w-md bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">
          {t('confirmDeactivate')}
        </h2>
        <p className="text-sm text-text-secondary">
          {t('deactivateDescription', { name: fullName })}
        </p>
        {status === 'error' && <Alert variant="error" message={errorMessage} />}
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={status === 'loading'}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors disabled:opacity-60"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={status === 'loading'}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 transition-colors disabled:opacity-60"
          >
            {status === 'loading' && <Spinner size="sm" />}
            {t('deactivate')}
          </button>
        </div>
      </div>
    </div>
  );
}
