'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import AssignGradeLevelModal from './AssignGradeLevelModal';
import type { GradeLevelSummary } from '@/types/course';

interface Props {
  courseId: number;
  gradeLevels: GradeLevelSummary[];
  courseSchoolLevelIds: number[];
  isAdmin: boolean;
  onRefresh: () => void;
}

export default function CourseGradeLevelsTab({ courseId, gradeLevels, courseSchoolLevelIds, isAdmin, onRefresh }: Props) {
  const [showAssign, setShowAssign] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);

  const handleRemove = async (gradeLevelId: number) => {
    setRemovingId(gradeLevelId);
    try {
      await apiClient.delete(`/api/courses/${courseId}/grade-levels/${gradeLevelId}`);
      onRefresh();
    } catch {
      // silent
    } finally {
      setRemovingId(null);
    }
  };

  const assignedIds = gradeLevels.map((gl) => gl.gradeLevelId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-muted">
          <span className="font-semibold text-text-primary">{gradeLevels.length}</span> grade level{gradeLevels.length !== 1 ? 's' : ''} assigned
        </p>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowAssign(true)}
            className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
          >
            + Assign Grade Level
          </button>
        )}
      </div>

      {gradeLevels.length === 0 ? (
        <div className="rounded-xl border border-border-subtle bg-bg-surface p-10 text-center">
          <p className="text-sm text-text-muted">No grade levels assigned yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {gradeLevels.map((gl) => (
            <div key={gl.gradeLevelId} className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-surface px-4 py-3 shadow-sm">
              <div>
                <p className="text-sm font-medium text-text-primary">{gl.levelName}</p>
                <p className="text-xs text-text-muted">{gl.schoolLevel.name} · Level {gl.levelNumber}</p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleRemove(gl.gradeLevelId)}
                  disabled={removingId === gl.gradeLevelId}
                  className="rounded border border-red-300 px-2.5 py-1 text-xs text-red-500 hover:bg-red-50 disabled:opacity-50 transition-colors"
                >
                  {removingId === gl.gradeLevelId ? '...' : 'Remove'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {showAssign && (
        <AssignGradeLevelModal
          courseId={courseId}
          assignedIds={assignedIds}
          courseSchoolLevelIds={courseSchoolLevelIds}
          onSuccess={() => { setShowAssign(false); onRefresh(); }}
          onClose={() => setShowAssign(false)}
        />
      )}
    </div>
  );
}
