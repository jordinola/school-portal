'use client';

import { useCallback, useEffect, useState } from 'react';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { MaterialCard } from '@/components/materials/MaterialCard';
import { MaterialForm } from '@/components/materials/MaterialForm';
import { SkeletonCard } from '@/components/common/SkeletonCard';
import { EmptyState } from '@/components/common/EmptyState';
import { Alert } from '@/components/ui/Alert';
import type { CourseMaterial, MaterialType } from '@/types/material';

interface MaterialListProps {
  classId: number;
}

const ALL_TYPES = 'All';
type TypeFilter = typeof ALL_TYPES | MaterialType;

const MATERIAL_TYPES: MaterialType[] = [
  'PDF',
  'Document',
  'Presentation',
  'Spreadsheet',
  'Video',
  'Audio',
  'Image',
  'Link',
  'Other',
];

const SKELETON_COUNT = 6;

export function MaterialList({ classId }: MaterialListProps) {
  const user = useAuthStore((s) => s.user);
  const canManage = user?.roles?.some((r) =>
    ['Teacher', 'Administrator'].includes(r)
  );

  const [materials, setMaterials] = useState<CourseMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<TypeFilter>(ALL_TYPES);
  const [showForm, setShowForm] = useState(false);

  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: CourseMaterial[] }>(
        `/api/classes/${classId}/materials`
      );
      // Only show active materials
      setMaterials(res.data.data.filter((m) => m.status === 'Active'));
    } catch {
      setError('Failed to load course materials. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);

  const filtered =
    typeFilter === ALL_TYPES
      ? materials
      : materials.filter((m) => m.materialType === typeFilter);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Type filter */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTypeFilter(ALL_TYPES)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors border ${
              typeFilter === ALL_TYPES
                ? 'bg-primary text-white border-primary'
                : 'bg-bg-surface text-text-secondary border-border hover:border-border'
            }`}
          >
            All
          </button>
          {MATERIAL_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors border ${
                typeFilter === t
                  ? 'bg-primary text-white border-primary'
                  : 'bg-bg-surface text-text-secondary border-border hover:border-border'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Add button for teacher/admin */}
        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="self-start sm:self-auto rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover transition-colors flex-shrink-0"
          >
            {showForm ? 'Cancel' : '+ Add Material'}
          </button>
        )}
      </div>

      {/* Material form */}
      {showForm && (
        <MaterialForm
          classId={classId}
          onSuccess={() => {
            setShowForm(false);
            fetchMaterials();
          }}
          onCancel={() => setShowForm(false)}
        />
      )}

      {/* Error */}
      {error && <Alert variant="error" message={error} />}

      {/* Loading skeletons */}
      {loading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: SKELETON_COUNT }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      )}

      {/* Material cards */}
      {!loading && !error && filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((material) => (
            <MaterialCard key={material.materialId} material={material} />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && filtered.length === 0 && (
        <EmptyState
          title="No materials found"
          description={
            typeFilter === ALL_TYPES
              ? 'No materials have been added to this class yet.'
              : `No ${typeFilter} materials found. Try a different filter.`
          }
        />
      )}
    </div>
  );
}
