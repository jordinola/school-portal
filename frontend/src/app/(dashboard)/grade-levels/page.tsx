'use client';

import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import GradeLevelCard from './GradeLevelCard';
import GradeLevelForm from './GradeLevelForm';
import DeleteGradeLevelModal from './DeleteGradeLevelModal';
import type { GradeLevel, AcademicYear } from '@/types/gradeLevel';

export default function GradeLevelsPage() {
  const { t } = useTranslation('gradeLevels');
  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [gradeLevels, setGradeLevels] = useState<GradeLevel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<GradeLevel | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GradeLevel | null>(null);

  const selectedYearId = searchParams.get('year') ? parseInt(searchParams.get('year')!, 10) : null;

  const selectedYear = academicYears.find((y) => y.academicYearId === selectedYearId) ?? null;
  const isReadOnly = selectedYear?.status === 'Completed';

  const setYear = (yearId: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('year', String(yearId));
    router.replace(`${pathname}?${params.toString()}`);
  };

  const load = useCallback(async (yearId: number | null) => {
    setIsLoading(true);
    setError(null);
    try {
      const [yearsRes, levelsRes] = await Promise.all([
        apiClient.get<{ data: AcademicYear[] }>('/api/academic-years'),
        apiClient.get<{ data: GradeLevel[] }>('/api/grade-levels', {
          params: yearId ? { academicYearId: yearId } : {},
        }),
      ]);
      const years = yearsRes.data.data;
      setAcademicYears(years);
      setGradeLevels(levelsRes.data.data);

      // Default to current year if no year in URL
      if (!yearId) {
        const current = years.find((y) => y.isCurrent);
        if (current) setYear(current.academicYearId);
      }
    } catch {
      setError(t('loadError'));
    } finally {
      setIsLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load(selectedYearId);
  }, [selectedYearId, load]);

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditTarget(null);
    load(selectedYearId);
  };

  const handleDeleteSuccess = () => {
    setDeleteTarget(null);
    load(selectedYearId);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>
          <p className="text-sm text-text-muted mt-0.5">{t('subtitle')}</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedYearId ?? ''}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="">{t('selectYear')}</option>
            {academicYears.map((y) => (
              <option key={y.academicYearId} value={y.academicYearId}>
                {y.yearName}{y.isCurrent ? ` ${t('current')}` : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isReadOnly && selectedYear && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700">
          {t('readOnlyBanner', { yearName: selectedYear.yearName })}
        </div>
      )}

      {error && <Alert variant="error" message={error} />}

      {isLoading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : gradeLevels.length === 0 ? (
        <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-12 text-center">
          <p className="text-text-muted">{t('noGradeLevels')}</p>
        </div>
      ) : (
        <div className="space-y-8">
          {Array.from(
            gradeLevels.reduce((map, gl) => {
              const key = gl.schoolLevel.name;
              if (!map.has(key)) map.set(key, []);
              map.get(key)!.push(gl);
              return map;
            }, new Map<string, typeof gradeLevels>())
          ).map(([schoolLevelName, levels]) => (
            <div key={schoolLevelName}>
              <h2 className="text-base font-semibold text-text-primary mb-3 pb-2 border-b border-border-subtle">
                {schoolLevelName}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {levels.map((gl) => (
                  <GradeLevelCard
                    key={gl.gradeLevelId}
                    gradeLevel={gl}
                    selectedYearId={selectedYearId}
                    isAdmin={isAdmin && !isReadOnly}
                    onEdit={(g) => { setEditTarget(g); setShowForm(true); }}
                    onDelete={(g) => setDeleteTarget(g)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <GradeLevelForm
          gradeLevel={editTarget ?? undefined}
          onSuccess={handleFormSuccess}
          onClose={() => { setShowForm(false); setEditTarget(null); }}
        />
      )}

      {deleteTarget && (
        <DeleteGradeLevelModal
          gradeLevel={deleteTarget}
          onSuccess={handleDeleteSuccess}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
