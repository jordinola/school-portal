'use client';

import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import DepartmentCard from './DepartmentCard';
import DepartmentForm, { type SchoolLevel, type Teacher } from './DepartmentForm';
import DeleteDepartmentModal from './DeleteDepartmentModal';
import type { Department } from '@/types/department';

type LevelFilter = 'All' | 'Initial' | 'Primary' | 'Secondary';
const LEVEL_TABS: LevelFilter[] = ['All', 'Initial', 'Primary', 'Secondary'];

export default function DepartmentsPage() {
  const { t } = useTranslation('departments');
  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;

  const [departments, setDepartments] = useState<Department[]>([]);
  const [schoolLevels, setSchoolLevels] = useState<SchoolLevel[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('All');

  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Department | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Department | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: Department[] }>('/api/departments');
      setDepartments(res.data.data);
    } catch {
      setError(t('loadError'));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  // Fetch dropdown data once on page mount — passed into form as props
  useEffect(() => {
    apiClient.get<{ data: SchoolLevel[] }>('/api/school-levels')
      .then((res) => setSchoolLevels(res.data.data))
      .catch(() => {});
    apiClient.get<{ data: Teacher[] }>('/api/teachers?status=Active')
      .then((res) => setTeachers(res.data.data))
      .catch(() => {});
  }, []);

  const filtered = levelFilter === 'All'
    ? departments
    : departments.filter((d) => d.schoolLevel?.type === levelFilter);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>
          <p className="text-sm text-text-muted mt-0.5">{t('subtitle')}</p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => { setEditTarget(null); setShowForm(true); }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
          >
            + {t('addDepartment')}
          </button>
        )}
      </div>

      {/* School level filter tabs */}
      <div className="flex gap-1 bg-bg-subtle rounded-lg p-1 w-fit">
        {LEVEL_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setLevelFilter(tab)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
              levelFilter === tab
                ? 'bg-primary text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {tab === 'All' ? t('all') : tab}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {isLoading ? (
        <div className="flex justify-center py-20"><p className="text-text-muted">Loading...</p></div>
      ) : filtered.length === 0 ? (
        <div className="bg-bg-surface rounded-xl border border-border-subtle p-12 text-center">
          <p className="text-text-muted">{t('noDepartments')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((d) => (
            <DepartmentCard
              key={d.departmentId}
              department={d}
              isAdmin={isAdmin}
              onEdit={(dep) => { setEditTarget(dep); setShowForm(true); }}
              onDelete={(dep) => setDeleteTarget(dep)}
            />
          ))}
        </div>
      )}

      {showForm && (
        <DepartmentForm
          department={editTarget ?? undefined}
          schoolLevels={schoolLevels}
          teachers={teachers}
          onSuccess={() => { setShowForm(false); setEditTarget(null); load(); }}
          onClose={() => { setShowForm(false); setEditTarget(null); }}
        />
      )}

      {deleteTarget && (
        <DeleteDepartmentModal
          department={deleteTarget}
          onSuccess={() => { setDeleteTarget(null); load(); }}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
