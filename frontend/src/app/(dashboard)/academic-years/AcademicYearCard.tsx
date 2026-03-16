'use client';

import Link from 'next/link';
import type { AcademicYear } from '@/types/academicYear';

const STATUS_BADGE: Record<AcademicYear['status'], string> = {
  Active: 'bg-green-100 text-green-700',
  Planned: 'bg-gray-100 text-gray-600',
  Completed: 'bg-blue-100 text-blue-700',
};

interface Props {
  year: AcademicYear;
  isAdmin: boolean;
  onEdit: (year: AcademicYear) => void;
  onActivate: (year: AcademicYear) => void;
  onDelete: (year: AcademicYear) => void;
}

export default function AcademicYearCard({ year, isAdmin, onEdit, onActivate, onDelete }: Props) {
  const startDate = new Date(year.startDate).toLocaleDateString();
  const endDate = new Date(year.endDate).toLocaleDateString();

  return (
    <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-lg font-semibold text-text-primary">{year.yearName}</span>
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_BADGE[year.status]}`}>
            {year.status}
          </span>
        </div>
        {isAdmin && year.status !== 'Completed' && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(year)}
              className="text-xs px-2 py-1 rounded text-text-secondary hover:bg-bg-subtle transition-colors"
            >
              Edit
            </button>
            {year.status === 'Planned' && (
              <>
                <button
                  type="button"
                  onClick={() => onActivate(year)}
                  className="text-xs px-2 py-1 rounded text-green-600 hover:bg-green-50 transition-colors font-medium"
                >
                  Activate
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(year)}
                  className="text-xs px-2 py-1 rounded text-red-500 hover:bg-red-50 transition-colors"
                >
                  Delete
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="text-sm text-text-secondary">
        {startDate} — {endDate}
      </div>

      <div className="text-sm text-text-secondary">
        <span className="font-medium text-text-primary">{year._count.terms}</span>{' '}
        {year._count.terms === 1 ? 'term' : 'terms'}
      </div>

      <Link
        href={`/academic-years/${year.academicYearId}`}
        className="text-sm font-medium text-primary hover:underline mt-auto"
      >
        Manage terms →
      </Link>
    </div>
  );
}
