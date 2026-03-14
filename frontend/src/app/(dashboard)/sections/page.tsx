'use client';

import { useEffect, useState } from 'react';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';

interface AcademicYear {
  academicYearId: number;
  yearName: string;
  isCurrent: boolean;
}

interface GradeLevel {
  gradeLevelId: number;
  name: string;
  numericLevel: number;
  schoolLevel?: { name: string };
}

interface Teacher {
  teacherId: number;
  user: { firstName: string; lastName: string };
}

interface Section {
  sectionId: number;
  sectionName: string;
  academicYearId: number;
  gradeLevel: {
    gradeLevelId: number;
    name: string;
    numericLevel: number;
    schoolLevel?: { name: string };
  };
  tutor?: Teacher | null;
  _count?: { studentGradeLevelHistories: number };
}

interface SectionFormData {
  gradeLevelId: string;
  academicYearId: string;
  sectionName: string;
  tutorId: string;
}

const EMPTY_FORM: SectionFormData = {
  gradeLevelId: '',
  academicYearId: '',
  sectionName: '',
  tutorId: '',
};

export default function SectionsPage() {
  const { user } = useAuthStore();
  const isAdministrator = user?.roles?.includes('Administrator') ?? false;

  const [sections, setSections] = useState<Section[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [gradeLevels, setGradeLevels] = useState<GradeLevel[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<SectionFormData>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const currentYear = academicYears.find((y) => y.isCurrent);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [yearsRes, sectionsRes] = await Promise.all([
          apiClient.get<{ data: AcademicYear[] }>('/api/academic-years'),
          apiClient.get<{ data: Section[] }>('/api/sections'),
        ]);
        setAcademicYears(yearsRes.data.data);
        setSections(sectionsRes.data.data);
      } catch {
        setError('Failed to load sections. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [refreshKey]);

  const openForm = async () => {
    setFormData({
      ...EMPTY_FORM,
      academicYearId: currentYear ? String(currentYear.academicYearId) : '',
    });
    setFormError(null);
    setShowForm(true);

    try {
      const [glRes, teachersRes] = await Promise.all([
        apiClient.get<{ data: GradeLevel[] }>('/api/grade-levels'),
        apiClient.get<{ data: Teacher[] }>('/api/teachers'),
      ]);
      setGradeLevels(glRes.data.data);
      setTeachers(teachersRes.data.data);
    } catch {
      setFormError('Failed to load form data.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.gradeLevelId || !formData.academicYearId || !formData.sectionName.trim()) {
      setFormError('Grade level, academic year, and section name are required.');
      return;
    }
    setIsSubmitting(true);
    setFormError(null);
    try {
      await apiClient.post('/api/sections', {
        gradeLevelId: Number(formData.gradeLevelId),
        academicYearId: Number(formData.academicYearId),
        sectionName: formData.sectionName.trim(),
        tutorId: formData.tutorId ? Number(formData.tutorId) : undefined,
      });
      setShowForm(false);
      setRefreshKey((k) => k + 1);
    } catch {
      setFormError('Failed to create section. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredSections = currentYear
    ? sections.filter((s) => s.academicYearId === currentYear.academicYearId)
    : sections;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Sections</h1>
          {currentYear && (
            <p className="text-sm text-text-muted mt-0.5">
              Academic Year: {currentYear.yearName}
            </p>
          )}
        </div>
        {isAdministrator && (
          <button
            type="button"
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
            onClick={openForm}
          >
            + Add Section
          </button>
        )}
      </div>

      {error && <Alert variant="error" message={error} />}

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Spinner size="lg" />
        </div>
      ) : filteredSections.length === 0 ? (
        <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-12 text-center">
          <p className="text-text-muted">No sections found for the current academic year.</p>
        </div>
      ) : (
        <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border-subtle">
              <thead className="bg-bg-subtle">
                <tr>
                  {['Grade Level', 'Section Name', 'School Level', 'Tutor', 'Students'].map(
                    (h) => (
                      <th
                        key={h}
                        className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider"
                      >
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filteredSections.map((section) => (
                  <tr key={section.sectionId} className="hover:bg-bg-subtle transition-colors">
                    <td className="px-4 py-3 text-sm font-medium text-text-primary">
                      {section.gradeLevel.name}
                    </td>
                    <td className="px-4 py-3 text-sm text-text-primary">
                      {section.sectionName}
                    </td>
                    <td className="px-4 py-3 text-sm text-text-secondary">
                      {section.gradeLevel.schoolLevel?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-text-secondary">
                      {section.tutor
                        ? `${section.tutor.user.firstName} ${section.tutor.user.lastName}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-text-secondary">
                      {section._count?.studentGradeLevelHistories ?? 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Section modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowForm(false)}
          />
          <div className="relative z-10 w-full max-w-lg max-h-[90vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
              <h2 className="text-lg font-semibold text-text-primary">Add Section</h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-text-secondary hover:text-text-primary transition-colors"
                aria-label="Close"
              >
                <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <form onSubmit={handleSubmit} className="space-y-4">
                {formError && <Alert variant="error" message={formError} />}

                <div>
                  <label className="block text-sm font-medium text-text-primary mb-1">
                    Academic Year <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.academicYearId}
                    onChange={(e) =>
                      setFormData((f) => ({ ...f, academicYearId: e.target.value }))
                    }
                    className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">Select academic year</option>
                    {academicYears.map((y) => (
                      <option key={y.academicYearId} value={y.academicYearId}>
                        {y.yearName}
                        {y.isCurrent ? ' (Current)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-text-primary mb-1">
                    Grade Level <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.gradeLevelId}
                    onChange={(e) =>
                      setFormData((f) => ({ ...f, gradeLevelId: e.target.value }))
                    }
                    className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">Select grade level</option>
                    {gradeLevels.map((gl) => (
                      <option key={gl.gradeLevelId} value={gl.gradeLevelId}>
                        {gl.name}
                        {gl.schoolLevel ? ` (${gl.schoolLevel.name})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-text-primary mb-1">
                    Section Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.sectionName}
                    onChange={(e) =>
                      setFormData((f) => ({ ...f, sectionName: e.target.value }))
                    }
                    placeholder="e.g. A, B, Alpha"
                    className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-text-primary mb-1">
                    Tutor (optional)
                  </label>
                  <select
                    value={formData.tutorId}
                    onChange={(e) =>
                      setFormData((f) => ({ ...f, tutorId: e.target.value }))
                    }
                    className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">No tutor assigned</option>
                    {teachers.map((t) => (
                      <option key={t.teacherId} value={t.teacherId}>
                        {t.user.firstName} {t.user.lastName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="flex-1 rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors disabled:opacity-50"
                  >
                    {isSubmitting ? 'Creating…' : 'Create Section'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
