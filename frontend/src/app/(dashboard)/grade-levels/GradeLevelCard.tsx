'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import type { GradeLevel } from '@/types/gradeLevel';

interface Props {
  gradeLevel: GradeLevel;
  selectedYearId: number | null;
  isAdmin: boolean;
  onEdit: (gradeLevel: GradeLevel) => void;
  onDelete: (gradeLevel: GradeLevel) => void;
}

export default function GradeLevelCard({ gradeLevel, selectedYearId, isAdmin, onEdit, onDelete }: Props) {
  const { t } = useTranslation('gradeLevels');

  const detailHref = selectedYearId
    ? `/grade-levels/${gradeLevel.gradeLevelId}?year=${selectedYearId}`
    : `/grade-levels/${gradeLevel.gradeLevelId}`;

  const sectionCount = gradeLevel._count.sections;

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
              className="p-1.5 rounded-md text-text-muted hover:text-primary hover:bg-primary/10 transition-colors"
              title={t('edit')}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536M9 13l6.5-6.5a2 2 0 012.828 2.828L11.828 15.828a2 2 0 01-1.415.586H8v-2.414A2 2 0 019 13z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => onDelete(gradeLevel)}
              className="p-1.5 rounded-md text-text-muted hover:text-red-600 hover:bg-red-50 transition-colors"
              title={t('delete')}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        )}
      </div>

      <div className="text-sm text-text-secondary">
        <span className="font-medium text-text-primary">{sectionCount}</span>{' '}
        {sectionCount === 1 ? t('sectionSingular') : t('sectionPlural')}
        {selectedYearId ? ` ${t('thisYear')}` : ''}
      </div>

      <Link
        href={detailHref}
        className="text-sm font-medium text-primary hover:underline mt-auto"
      >
        {t('manageSections')} →
      </Link>
    </div>
  );
}
