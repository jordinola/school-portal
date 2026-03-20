'use client';

import { useEffect, useState } from 'react';
import apiClient from '@/lib/axios';

interface GradeLevelOption {
  gradeLevelId: number;
  levelName: string;
  levelNumber: number;
  schoolLevel: { schoolLevelId: number; name: string; type: string };
}

interface Props {
  courseId: number;
  assignedIds: number[];
  courseSchoolLevelIds: number[];
  onSuccess: () => void;
  onClose: () => void;
}

export default function AssignGradeLevelModal({ courseId, assignedIds, courseSchoolLevelIds, onSuccess, onClose }: Props) {
  const [gradeLevels, setGradeLevels] = useState<GradeLevelOption[]>([]);
  const [selectedId, setSelectedId] = useState<number | ''>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (courseSchoolLevelIds.length === 0) {
      setIsLoading(false);
      return;
    }
    apiClient.get<{ data: GradeLevelOption[] }>('/api/grade-levels')
      .then((res) => {
        const available = res.data.data.filter(
          (gl) =>
            !assignedIds.includes(gl.gradeLevelId) &&
            courseSchoolLevelIds.includes(gl.schoolLevel.schoolLevelId)
        );
        setGradeLevels(available);
      })
      .catch(() => setError('Failed to load grade levels.'))
      .finally(() => setIsLoading(false));
  }, [assignedIds, courseSchoolLevelIds]);

  // Group by school level
  const grouped = gradeLevels.reduce((acc, gl) => {
    const key = gl.schoolLevel.name;
    if (!acc[key]) acc[key] = [];
    acc[key].push(gl);
    return acc;
  }, {} as Record<string, GradeLevelOption[]>);

  const handleAssign = async () => {
    if (!selectedId) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await apiClient.post(`/api/courses/${courseId}/grade-levels`, { gradeLevelId: selectedId });
      onSuccess();
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 409) setError('Already assigned.');
      else if (status === 422) setError("Grade level's school level is not in this course's school levels.");
      else setError('Failed to assign grade level.');
      setIsSubmitting(false);
    }
  };

  const noSchoolLevels = courseSchoolLevelIds.length === 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Assign Grade Level</h2>

        {isLoading ? (
          <p className="text-sm text-text-muted">Loading...</p>
        ) : noSchoolLevels ? (
          <p className="text-sm text-text-muted">Assign school levels to this course before assigning grade levels.</p>
        ) : gradeLevels.length === 0 ? (
          <p className="text-sm text-text-muted">All eligible grade levels are already assigned.</p>
        ) : (
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Grade Level</label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value === '' ? '' : Number(e.target.value))}
              className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">— Select —</option>
              {Object.entries(grouped).map(([schoolLevel, levels]) => (
                <optgroup key={schoolLevel} label={schoolLevel}>
                  {levels.map((gl) => (
                    <option key={gl.gradeLevelId} value={gl.gradeLevelId}>
                      {gl.levelName}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        )}

        {error && <p className="text-sm text-red-500">{error}</p>}

        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-bg-subtle transition-colors">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleAssign}
            disabled={!selectedId || isSubmitting || noSchoolLevels}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {isSubmitting ? '...' : 'Assign'}
          </button>
        </div>
      </div>
    </div>
  );
}
