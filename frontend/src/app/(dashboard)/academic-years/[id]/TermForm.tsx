'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import type { Term, CreateTermForm } from '@/types/academicYear';
import { Alert } from '@/components/ui/Alert';

interface Props {
  academicYearId: number;
  term?: Term;
  onSuccess: () => void;
  onClose: () => void;
}

export default function TermForm({ academicYearId, term, onSuccess, onClose }: Props) {
  const isEdit = !!term;
  const [form, setForm] = useState<CreateTermForm>({
    termName: term?.termName ?? '',
    startDate: term ? term.startDate.split('T')[0] : '',
    endDate: term ? term.endDate.split('T')[0] : '',
  });
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      if (isEdit) {
        await apiClient.put(`/api/academic-years/${academicYearId}/terms/${term.termId}`, form);
      } else {
        await apiClient.post(`/api/academic-years/${academicYearId}/terms`, form);
      }
      onSuccess();
    } catch (err) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setError(axiosError.response?.data?.error ?? 'An error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-bg-surface rounded-xl shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">{isEdit ? 'Edit Term' : 'Add Term'}</h2>
          <button type="button" onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors" aria-label="Close">
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {error && <Alert variant="error" message={error} />}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Term Name</label>
            <input
              type="text"
              required
              value={form.termName}
              onChange={(e) => setForm((f) => ({ ...f, termName: e.target.value }))}
              placeholder="e.g. First Semester"
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Start Date</label>
            <input
              type="date"
              required
              value={form.startDate}
              onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">End Date</label>
            <input
              type="date"
              required
              value={form.endDate}
              onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors disabled:opacity-50">
              {isSubmitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Term'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
