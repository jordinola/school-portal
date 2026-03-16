'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import TermList from './TermList';
import TermForm from './TermForm';
import DeleteTermModal from './DeleteTermModal';
import ActivateYearModal from '../ActivateYearModal';
import type { AcademicYearDetail, Term } from '@/types/academicYear';

const STATUS_BADGE: Record<AcademicYearDetail['status'], string> = {
  Active: 'bg-green-100 text-green-700',
  Planned: 'bg-gray-100 text-gray-600',
  Completed: 'bg-blue-100 text-blue-700',
};

export default function AcademicYearDetailPage() {
  const { id } = useParams<{ id: string }>();
  const academicYearId = parseInt(id, 10);

  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;

  const [year, setYear] = useState<AcademicYearDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showTermForm, setShowTermForm] = useState(false);
  const [editTerm, setEditTerm] = useState<Term | null>(null);
  const [deleteTerm, setDeleteTerm] = useState<Term | null>(null);
  const [showActivate, setShowActivate] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: AcademicYearDetail }>(`/api/academic-years/${academicYearId}`);
      setYear(res.data.data);
    } catch {
      setError('Failed to load academic year. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [academicYearId]);

  useEffect(() => {
    load();
  }, [load]);

  const isEditable = isAdmin && year?.status !== 'Completed';

  if (isLoading) {
    return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;
  }

  if (error || !year) {
    return (
      <div className="max-w-7xl mx-auto">
        <Alert variant="error" message={error ?? 'Academic year not found'} />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <Link href="/academic-years" className="text-sm text-text-muted hover:text-primary transition-colors">
            ← Academic Years
          </Link>
          <div className="flex items-center gap-3 mt-1">
            <h1 className="text-2xl font-bold text-text-primary">{year.yearName}</h1>
            <span className={`text-sm font-medium px-2.5 py-0.5 rounded-full ${STATUS_BADGE[year.status]}`}>
              {year.status}
            </span>
          </div>
          <p className="text-sm text-text-secondary mt-1">
            {new Date(year.startDate).toLocaleDateString()} — {new Date(year.endDate).toLocaleDateString()}
          </p>
        </div>
        {isAdmin && year.status === 'Planned' && (
          <button
            type="button"
            onClick={() => setShowActivate(true)}
            className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 transition-colors"
          >
            Activate Year
          </button>
        )}
      </div>

      {/* Read-only banner for Completed years */}
      {year.status === 'Completed' && (
        <div className="rounded-lg bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-700">
          Viewing {year.yearName} — this year is read-only.
        </div>
      )}

      {/* Terms section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-text-primary">Terms</h2>
          {isEditable && (
            <button
              type="button"
              onClick={() => { setEditTerm(null); setShowTermForm(true); }}
              className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
            >
              + Add Term
            </button>
          )}
        </div>

        <TermList
          terms={year.terms}
          isEditable={!!isEditable}
          onEdit={(t) => { setEditTerm(t); setShowTermForm(true); }}
          onDelete={(t) => setDeleteTerm(t)}
        />
      </div>

      {showTermForm && (
        <TermForm
          academicYearId={academicYearId}
          term={editTerm ?? undefined}
          onSuccess={() => { setShowTermForm(false); setEditTerm(null); load(); }}
          onClose={() => { setShowTermForm(false); setEditTerm(null); }}
        />
      )}

      {deleteTerm && (
        <DeleteTermModal
          academicYearId={academicYearId}
          term={deleteTerm}
          onSuccess={() => { setDeleteTerm(null); load(); }}
          onClose={() => setDeleteTerm(null)}
        />
      )}

      {showActivate && (
        <ActivateYearModal
          year={year}
          onSuccess={() => { setShowActivate(false); load(); }}
          onClose={() => setShowActivate(false)}
        />
      )}
    </div>
  );
}
