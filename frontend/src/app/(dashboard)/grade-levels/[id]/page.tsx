'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams, useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import SectionList from './SectionList';
import SectionForm from './SectionForm';
import GradeLevelCoursesSection from './GradeLevelCoursesSection';
import type { GradeLevelDetail, GradeLevelSection, AcademicYear } from '@/types/gradeLevel';

export default function GradeLevelDetailPage() {
  const { id } = useParams<{ id: string }>();
  const gradeLevelId = parseInt(id, 10);

  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [gradeLevel, setGradeLevel] = useState<GradeLevelDetail | null>(null);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [sections, setSections] = useState<GradeLevelSection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showSectionForm, setShowSectionForm] = useState(false);
  const [editSection, setEditSection] = useState<GradeLevelSection | null>(null);
  const [deleteSection, setDeleteSection] = useState<GradeLevelSection | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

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
      const [glRes, yearsRes] = await Promise.all([
        apiClient.get<{ data: GradeLevelDetail }>(`/api/grade-levels/${gradeLevelId}`),
        apiClient.get<{ data: AcademicYear[] }>('/api/academic-years'),
      ]);

      const gl = glRes.data.data;
      const years = yearsRes.data.data;
      setGradeLevel(gl);
      setAcademicYears(years);

      // Resolve year: URL param → current year → first year
      let resolvedYearId = yearId;
      if (!resolvedYearId) {
        const current = years.find((y) => y.isCurrent);
        resolvedYearId = current?.academicYearId ?? years[0]?.academicYearId ?? null;
        if (resolvedYearId) setYear(resolvedYearId);
      }

      // Fetch sections for the resolved year
      if (resolvedYearId) {
        const sectionsRes = await apiClient.get<{ data: GradeLevelSection[] }>('/api/sections', {
          params: { gradeLevelId, academicYearId: resolvedYearId },
        });
        setSections(sectionsRes.data.data);
      }
    } catch {
      setError('Failed to load grade level. Please try again.');
    } finally {
      setIsLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradeLevelId]);

  useEffect(() => {
    load(selectedYearId);
  }, [selectedYearId, load]);

  const refreshSections = useCallback(async () => {
    if (!selectedYearId) return;
    try {
      const res = await apiClient.get<{ data: GradeLevelSection[] }>('/api/sections', {
        params: { gradeLevelId, academicYearId: selectedYearId },
      });
      setSections(res.data.data);
    } catch {
      // non-critical refresh failure — silently ignore
    }
  }, [gradeLevelId, selectedYearId]);

  const handleSectionFormSuccess = () => {
    setShowSectionForm(false);
    setEditSection(null);
    refreshSections();
  };

  const handleDeleteSection = async () => {
    if (!deleteSection) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await apiClient.delete(`/api/sections/${deleteSection.sectionId}`);
      setDeleteSection(null);
      refreshSections();
    } catch (err) {
      const axiosError = err as { response?: { status?: number; data?: { error?: string } } };
      if (axiosError.response?.status === 409) {
        setDeleteError('Cannot delete — students are assigned to this section.');
      } else {
        setDeleteError(axiosError.response?.data?.error ?? 'Failed to delete section.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;
  }

  if (error || !gradeLevel) {
    return (
      <div className="max-w-7xl mx-auto">
        <Alert variant="error" message={error ?? 'Grade level not found'} />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <Link href="/grade-levels" className="text-sm text-text-muted hover:text-primary transition-colors">
            ← Grade Levels
          </Link>
          <div className="flex items-center gap-3 mt-1">
            <h1 className="text-2xl font-bold text-text-primary">{gradeLevel.levelName}</h1>
            <span className="text-sm font-medium px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
              {gradeLevel.schoolLevel.name}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedYearId ?? ''}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="">Select year</option>
            {academicYears.map((y) => (
              <option key={y.academicYearId} value={y.academicYearId}>
                {y.yearName}{y.isCurrent ? ' (Current)' : ''}
              </option>
            ))}
          </select>
          {isAdmin && selectedYearId && !isReadOnly && (
            <button
              type="button"
              onClick={() => { setEditSection(null); setShowSectionForm(true); }}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
            >
              + Add Section
            </button>
          )}
        </div>
      </div>

      {isReadOnly && selectedYear && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700">
          Viewing {selectedYear.yearName} — this year is read-only.
        </div>
      )}

      {/* Sections */}
      {selectedYearId ? (
        <SectionList
          gradeLevelId={gradeLevelId}
          academicYearId={selectedYearId}
          sections={sections}
          isAdmin={isAdmin && !isReadOnly}
          onEditSection={(s) => { setEditSection(s); setShowSectionForm(true); }}
          onDeleteSection={(s) => { setDeleteSection(s); setDeleteError(null); }}
          onRefresh={refreshSections}
        />
      ) : (
        <div className="bg-bg-surface rounded-xl border border-border-subtle p-10 text-center">
          <p className="text-text-muted text-sm">Select an academic year to manage sections.</p>
        </div>
      )}

      {/* Courses */}
      <GradeLevelCoursesSection
        gradeLevelId={gradeLevelId}
        schoolLevelId={gradeLevel.schoolLevel.schoolLevelId}
        isAdmin={isAdmin}
      />

      {/* Section form modal */}
      {showSectionForm && selectedYearId && !isReadOnly && (
        <SectionForm
          gradeLevelId={gradeLevelId}
          academicYearId={selectedYearId}
          section={editSection ?? undefined}
          occupiedTutorIds={sections
            .filter((s) => s.tutor !== null && s.sectionId !== editSection?.sectionId)
            .map((s) => s.tutor!.teacherId)}
          onSuccess={handleSectionFormSuccess}
          onClose={() => { setShowSectionForm(false); setEditSection(null); }}
        />
      )}

      {/* Delete section confirmation */}
      {deleteSection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDeleteSection(null)} />
          <div className="relative z-10 w-full max-w-sm bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-text-primary">Delete Section</h2>
            {deleteError && <Alert variant="error" message={deleteError} />}
            <p className="text-sm text-text-secondary">
              Are you sure you want to delete section <span className="font-semibold text-text-primary">{deleteSection.sectionName}</span>? This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setDeleteSection(null)} className="flex-1 rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors">
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteSection}
                disabled={isDeleting}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors disabled:opacity-50"
              >
                {isDeleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
