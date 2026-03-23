'use client';

import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import AssignedStudentRow from './AssignedStudentRow';
import StudentAssignmentModal from './StudentAssignmentModal';
import type { GradeLevelSection, SectionStudent } from '@/types/gradeLevel';

function SyncEnrollmentsButton({ sectionId, sectionName }: { sectionId: number; sectionName: string }) {
  const { t } = useTranslation('sections');
  const [showModal, setShowModal] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const handleSync = useCallback(async () => {
    setSyncing(true);
    setResult(null);
    try {
      await apiClient.post(`/api/sections/${sectionId}/sync-enrollments`);
      setResult(t('syncSuccess'));
      setShowModal(false);
    } catch {
      setResult(t('syncError'));
    } finally {
      setSyncing(false);
    }
  }, [sectionId, t]);

  return (
    <>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setShowModal(true); }}
        className="rounded border border-gray-300 dark:border-gray-600 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
      >
        {t('syncEnrollments')}
      </button>

      {result && <span className="ml-2 text-xs text-green-600">{result}</span>}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={(e) => e.stopPropagation()}>
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="font-semibold mb-2">{t('syncModal.title')} — {sectionName}</h3>
            <p className="text-sm text-gray-600 mb-4">{t('syncModal.body')}</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowModal(false)} className="text-sm text-gray-600 hover:underline">
                {t('syncModal.cancel')}
              </button>
              <button
                onClick={handleSync}
                disabled={syncing}
                className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {syncing ? '...' : t('syncModal.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface Props {
  gradeLevelId: number;
  academicYearId: number;
  sections: GradeLevelSection[];
  isAdmin: boolean;
  onEditSection: (section: GradeLevelSection) => void;
  onDeleteSection: (section: GradeLevelSection) => void;
  onRefresh: () => void;
}

interface SectionStudentsState {
  [sectionId: number]: { students: SectionStudent[]; isLoading: boolean; error: string | null };
}

export default function SectionList({
  gradeLevelId,
  academicYearId,
  sections,
  isAdmin,
  onEditSection,
  onDeleteSection,
  onRefresh,
}: Props) {
  const [expandedSections, setExpandedSections] = useState<Set<number>>(new Set());
  const [sectionStudents, setSectionStudents] = useState<SectionStudentsState>({});
  const [assignModal, setAssignModal] = useState<{ sectionId: number } | null>(null);

  const loadStudents = useCallback(async (sectionId: number) => {
    setSectionStudents((prev) => ({
      ...prev,
      [sectionId]: { students: prev[sectionId]?.students ?? [], isLoading: true, error: null },
    }));
    try {
      const res = await apiClient.get<{ data: SectionStudent[] }>(`/api/sections/${sectionId}/students`);
      setSectionStudents((prev) => ({
        ...prev,
        [sectionId]: { students: res.data.data, isLoading: false, error: null },
      }));
    } catch {
      setSectionStudents((prev) => ({
        ...prev,
        [sectionId]: { students: [], isLoading: false, error: 'Failed to load students' },
      }));
    }
  }, []);

  const toggleSection = (sectionId: number) => {
    const next = new Set(expandedSections);
    if (next.has(sectionId)) {
      next.delete(sectionId);
    } else {
      next.add(sectionId);
      if (!sectionStudents[sectionId]) {
        loadStudents(sectionId);
      }
    }
    setExpandedSections(next);
  };

  const handleStudentAction = (sectionId: number) => {
    loadStudents(sectionId);
    onRefresh(); // refresh section counts
  };

  if (sections.length === 0) {
    return (
      <div className="bg-bg-surface rounded-xl border border-border-subtle p-10 text-center">
        <p className="text-text-muted text-sm">No sections for this year. Add one to get started.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {sections.map((section) => {
        const isExpanded = expandedSections.has(section.sectionId);
        const state = sectionStudents[section.sectionId];
        const otherSections = sections.filter((s) => s.sectionId !== section.sectionId);

        return (
          <div key={section.sectionId} className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm overflow-hidden">
            {/* Section header row */}
            <div
              className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-bg-subtle transition-colors"
              onClick={() => toggleSection(section.sectionId)}
            >
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-text-primary">{section.sectionName}</span>
                {section.tutor && (
                  <span className="text-xs text-text-muted">
                    Tutor: {section.tutor.user.firstName} {section.tutor.user.lastName}
                  </span>
                )}
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-bg-subtle text-text-secondary">
                  {section._count.studentHistories} students
                </span>
              </div>
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <>
                    <SyncEnrollmentsButton sectionId={section.sectionId} sectionName={section.sectionName} />
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onEditSection(section); }}
                      className="text-xs px-2 py-1 rounded text-text-secondary hover:bg-bg-surface border border-transparent hover:border-border-subtle transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onDeleteSection(section); }}
                      className="text-xs px-2 py-1 rounded text-red-500 hover:bg-red-50 border border-transparent hover:border-red-100 transition-colors"
                    >
                      Delete
                    </button>
                  </>
                )}
                <svg
                  className={`w-4 h-4 text-text-muted transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {/* Expanded student list */}
            {isExpanded && (
              <div className="border-t border-border-subtle">
                {state?.error && (
                  <div className="px-5 py-3"><Alert variant="error" message={state.error} /></div>
                )}
                {state?.isLoading ? (
                  <div className="flex justify-center py-6"><Spinner size="sm" /></div>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-border-subtle">
                        <thead className="bg-bg-subtle">
                          <tr>
                            {['Name', 'Student #', 'Status', ...(isAdmin ? ['Actions'] : [])].map((h) => (
                              <th key={h} className="px-4 py-2.5 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                          {(state?.students ?? []).length === 0 ? (
                            <tr>
                              <td colSpan={isAdmin ? 4 : 3} className="px-4 py-6 text-center text-sm text-text-muted">
                                No students assigned to this section.
                              </td>
                            </tr>
                          ) : (
                            (state?.students ?? []).map((record) => (
                              <AssignedStudentRow
                                key={record.historyId}
                                record={record}
                                currentSectionId={section.sectionId}
                                otherSections={otherSections}
                                isAdmin={isAdmin}
                                onReassigned={() => handleStudentAction(section.sectionId)}
                                onUnassigned={() => handleStudentAction(section.sectionId)}
                              />
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                    {isAdmin && (
                      <div className="px-5 py-3 border-t border-border-subtle">
                        <button
                          type="button"
                          onClick={() => setAssignModal({ sectionId: section.sectionId })}
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          + Assign Student
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}

      {assignModal && (
        <StudentAssignmentModal
          gradeLevelId={gradeLevelId}
          sectionId={assignModal.sectionId}
          academicYearId={academicYearId}
          onSuccess={() => {
            handleStudentAction(assignModal.sectionId);
            setAssignModal(null);
          }}
          onClose={() => setAssignModal(null)}
        />
      )}
    </div>
  );
}
