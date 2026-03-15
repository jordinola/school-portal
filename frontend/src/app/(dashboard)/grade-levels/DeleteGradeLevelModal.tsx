'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import { Alert } from '@/components/ui/Alert';
import type { GradeLevel } from '@/types/gradeLevel';

interface Props {
  gradeLevel: GradeLevel;
  onSuccess: () => void;
  onClose: () => void;
}

export default function DeleteGradeLevelModal({ gradeLevel, onSuccess, onClose }: Props) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      await apiClient.delete(`/api/grade-levels/${gradeLevel.gradeLevelId}`);
      onSuccess();
    } catch (err) {
      const axiosError = err as { response?: { status?: number; data?: { error?: string } } };
      if (axiosError.response?.status === 409) {
        setErrorMessage('Cannot delete — sections exist for this grade level.');
      } else {
        setErrorMessage(axiosError.response?.data?.error ?? 'An error occurred. Please try again.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Delete Grade Level</h2>

        {errorMessage && <Alert variant="error" message={errorMessage} />}

        <p className="text-sm text-text-secondary">
          Are you sure you want to delete <span className="font-semibold text-text-primary">{gradeLevel.levelName}</span>? This cannot be undone.
        </p>

        <div className="flex gap-3">
          <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isDeleting}
            className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors disabled:opacity-50"
          >
            {isDeleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
