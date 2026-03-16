'use client';

import { useEffect, useState, useCallback } from 'react';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import AcademicYearCard from './AcademicYearCard';
import AcademicYearForm from './AcademicYearForm';
import ActivateYearModal from './ActivateYearModal';
import DeleteYearModal from './DeleteYearModal';
import type { AcademicYear } from '@/types/academicYear';

export default function AcademicYearsPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;

  const [years, setYears] = useState<AcademicYear[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<AcademicYear | null>(null);
  const [activateTarget, setActivateTarget] = useState<AcademicYear | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AcademicYear | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: AcademicYear[] }>('/api/academic-years');
      setYears(res.data.data);
    } catch {
      setError('Failed to load academic years. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditTarget(null);
    load();
  };

  const handleActivateSuccess = () => {
    setActivateTarget(null);
    load();
  };

  const handleDeleteSuccess = () => {
    setDeleteTarget(null);
    load();
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Academic Years</h1>
          <p className="text-sm text-text-muted mt-0.5">Manage academic years and their terms</p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => { setEditTarget(null); setShowForm(true); }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
          >
            + New Academic Year
          </button>
        )}
      </div>

      {error && <Alert variant="error" message={error} />}

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : years.length === 0 ? (
        <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-12 text-center">
          <p className="text-text-muted">No academic years found.</p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => { setEditTarget(null); setShowForm(true); }}
              className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
            >
              Create the first academic year
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {years.map((year) => (
            <AcademicYearCard
              key={year.academicYearId}
              year={year}
              isAdmin={isAdmin}
              onEdit={(y) => { setEditTarget(y); setShowForm(true); }}
              onActivate={(y) => setActivateTarget(y)}
              onDelete={(y) => setDeleteTarget(y)}
            />
          ))}
        </div>
      )}

      {showForm && (
        <AcademicYearForm
          year={editTarget ?? undefined}
          onSuccess={handleFormSuccess}
          onClose={() => { setShowForm(false); setEditTarget(null); }}
        />
      )}

      {activateTarget && (
        <ActivateYearModal
          year={activateTarget}
          onSuccess={handleActivateSuccess}
          onClose={() => setActivateTarget(null)}
        />
      )}

      {deleteTarget && (
        <DeleteYearModal
          year={deleteTarget}
          onSuccess={handleDeleteSuccess}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
