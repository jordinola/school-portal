'use client';

import Link from 'next/link';
import type { GradeLevel } from '@/types/gradeLevel';

interface Props {
  gradeLevel: GradeLevel;
  selectedYearId: number | null;
  isAdmin: boolean;
  onEdit: (gradeLevel: GradeLevel) => void;
  onDelete: (gradeLevel: GradeLevel) => void;
}

export default function GradeLevelCard({ gradeLevel, selectedYearId, isAdmin, onEdit, onDelete }: Props) {
  const detailHref = selectedYearId
    ? `/grade-levels/${gradeLevel.gradeLevelId}?year=${selectedYearId}`
    : `/grade-levels/${gradeLevel.gradeLevelId}`;

  return (
    <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-lg font-semibold text-text-primary">{gradeLevel.levelName}</span>
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
            {gradeLevel.schoolLevel.name}
          </span>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(gradeLevel)}
              className="text-xs px-2 py-1 rounded text-text-secondary hover:bg-bg-subtle transition-colors"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(gradeLevel)}
              className="text-xs px-2 py-1 rounded text-red-500 hover:bg-red-50 transition-colors"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      <div className="text-sm text-text-secondary">
        <span className="font-medium text-text-primary">{gradeLevel._count.sections}</span>{' '}
        {gradeLevel._count.sections === 1 ? 'section' : 'sections'}
        {selectedYearId ? ' this year' : ''}
      </div>

      <Link
        href={detailHref}
        className="text-sm font-medium text-primary hover:underline mt-auto"
      >
        Manage sections →
      </Link>
    </div>
  );
}
