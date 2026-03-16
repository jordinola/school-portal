'use client';

import type { Term } from '@/types/academicYear';

interface Props {
  terms: Term[];
  isEditable: boolean;
  onEdit: (term: Term) => void;
  onDelete: (term: Term) => void;
}

export default function TermList({ terms, isEditable, onEdit, onDelete }: Props) {
  if (terms.length === 0) {
    return (
      <div className="bg-bg-surface rounded-xl border border-border-subtle p-10 text-center">
        <p className="text-text-muted text-sm">No terms yet.{isEditable ? ' Add the first term below.' : ''}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {terms.map((term) => (
        <div key={term.termId} className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-medium text-text-primary">{term.termName}</span>
            {term.isCurrent && (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-green-100 text-green-700">Current</span>
            )}
            <span className="text-sm text-text-secondary">
              {new Date(term.startDate).toLocaleDateString()} — {new Date(term.endDate).toLocaleDateString()}
            </span>
          </div>
          {isEditable && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onEdit(term)}
                className="text-xs px-2 py-1 rounded text-text-secondary hover:bg-bg-subtle transition-colors"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => onDelete(term)}
                className="text-xs px-2 py-1 rounded text-red-500 hover:bg-red-50 transition-colors"
              >
                Delete
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
