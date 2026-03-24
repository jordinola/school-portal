'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import type { AssignmentGradesResponse } from '@/types/grade';

type SchoolLevelType = 'Initial' | 'Primary' | 'Secondary';

const LETTER_GRADES = ['AD', 'A', 'B', 'C'] as const;

interface StudentRow {
  enrollmentId: number;
  studentName: string;
  gradeId: number | null;
  score: string;
  feedback: string;
  dirty: boolean;
  saving: boolean;
  saved: boolean;
  error: string | null;
}

function LetterGradeInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex gap-1">
      {LETTER_GRADES.map((grade) => (
        <button
          key={grade}
          type="button"
          aria-pressed={value === grade}
          aria-label={`Grade ${grade}`}
          onClick={() => onChange(grade)}
          className={[
            'rounded px-2.5 py-1 text-xs font-semibold border transition-colors',
            value === grade
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50',
          ].join(' ')}
        >
          {grade}
        </button>
      ))}
    </div>
  );
}

function NumericGradeInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <input
      type="number"
      min={0}
      max={20}
      step={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-20 rounded border border-gray-300 px-2 py-1 text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-500"
    />
  );
}

export default function AssignmentGradePage() {
  const { t } = useTranslation('classes');
  const params = useParams<{
    classId: string;
    sessionId: string;
    assignmentId: string;
  }>();

  const classId = params.classId;
  const sessionId = params.sessionId;
  const assignmentId = params.assignmentId;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [assignmentInfo, setAssignmentInfo] = useState<
    AssignmentGradesResponse['assignment'] | null
  >(null);
  const [schoolLevelType, setSchoolLevelType] = useState<SchoolLevelType>('Primary');
  const [rows, setRows] = useState<StudentRow[]>([]);
  const [saveAllLoading, setSaveAllLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    setLoadError(null);
    apiClient
      .get<{ data: AssignmentGradesResponse }>(`/api/assignments/${assignmentId}/grades`)
      .then((res) => {
        const { assignment, schoolLevelType: slt, students } = res.data.data;
        setAssignmentInfo(assignment);
        setSchoolLevelType(slt as SchoolLevelType);
        setRows(
          students.map((s) => ({
            enrollmentId: s.enrollmentId,
            studentName: s.studentName,
            gradeId: s.gradeId,
            score: s.score ?? '',
            feedback: s.feedback ?? '',
            dirty: false,
            saving: false,
            saved: false,
            error: null,
          }))
        );
      })
      .catch(() => setLoadError(t('gradePage.loadError')))
      .finally(() => setLoading(false));
  }, [assignmentId, t]);

  const updateRow = useCallback(
    (enrollmentId: number, field: 'score' | 'feedback', value: string) => {
      setRows((prev) =>
        prev.map((r) =>
          r.enrollmentId === enrollmentId
            ? { ...r, [field]: value, dirty: true, saved: false, error: null }
            : r
        )
      );
    },
    []
  );

  const saveRow = useCallback(
    async (row: StudentRow) => {
      if (!row.score) return;

      setRows((prev) =>
        prev.map((r) =>
          r.enrollmentId === row.enrollmentId ? { ...r, saving: true, error: null } : r
        )
      );

      try {
        let gradeId = row.gradeId;

        if (gradeId) {
          const res = await apiClient.put<{ data: { gradeId: number } }>(
            `/api/grades/${gradeId}`,
            { score: row.score, feedback: row.feedback || undefined }
          );
          gradeId = res.data.data.gradeId;
        } else {
          const res = await apiClient.post<{ data: { gradeId: number } }>('/api/grades', {
            enrollmentId: row.enrollmentId,
            assignmentId: Number(assignmentId),
            score: row.score,
            feedback: row.feedback || undefined,
          });
          gradeId = res.data.data.gradeId;
        }

        setRows((prev) =>
          prev.map((r) =>
            r.enrollmentId === row.enrollmentId
              ? { ...r, gradeId, saving: false, dirty: false, saved: true, error: null }
              : r
          )
        );
      } catch {
        setRows((prev) =>
          prev.map((r) =>
            r.enrollmentId === row.enrollmentId
              ? { ...r, saving: false, error: t('gradePage.saveError') }
              : r
          )
        );
      }
    },
    [assignmentId, t]
  );

  const saveAll = useCallback(async () => {
    setSaveAllLoading(true);
    await Promise.all(rows.filter((r) => r.dirty && r.score).map((r) => saveRow(r)));
    setSaveAllLoading(false);
  }, [rows, saveRow]);

  const gradedCount = rows.filter((r) => r.gradeId !== null || r.saved).length;
  const totalCount = rows.length;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="p-6 text-sm text-red-600">{loadError}</div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      {/* Back link */}
      <Link
        href={`/classes/${classId}`}
        className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline"
      >
        ← {t('gradePage.backToSession')}
      </Link>

      {/* Assignment header */}
      {assignmentInfo && (
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg font-bold text-gray-900">{assignmentInfo.title}</h1>
            {assignmentInfo.assignmentType && (
              <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
                {t(`assignmentTypes.${assignmentInfo.assignmentType}`)}
              </span>
            )}
          </div>
          {assignmentInfo.dueDate && (
            <p className="text-sm text-gray-500">
              {t('dueDate')} {new Date(assignmentInfo.dueDate).toLocaleDateString()}
            </p>
          )}
        </div>
      )}

      {/* Progress stats */}
      <div className="flex gap-4">
        <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 text-center min-w-[80px]">
          <div className="text-2xl font-bold text-blue-600">{gradedCount}</div>
          <div className="text-xs text-gray-500 mt-0.5">{t('gradePage.graded')}</div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 text-center min-w-[80px]">
          <div className="text-2xl font-bold text-gray-700">{totalCount}</div>
          <div className="text-xs text-gray-500 mt-0.5">{t('gradePage.total')}</div>
        </div>
      </div>

      {/* Save all button */}
      {rows.some((r) => r.dirty) && (
        <div>
          <button
            onClick={saveAll}
            disabled={saveAllLoading}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saveAllLoading ? t('gradePage.saving') : t('gradePage.saveAll')}
          </button>
        </div>
      )}

      {/* Student grade table */}
      {rows.length === 0 ? (
        <p className="text-sm text-gray-400">{t('noEnrolledStudents')}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                  {t('gradePage.studentName')}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                  {t('gradePage.grade')}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                  {t('gradePage.feedback')}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                  {t('gradePage.status')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {rows.map((row) => {
                const isGraded = row.gradeId !== null || row.saved;
                return (
                  <tr key={row.enrollmentId} className="hover:bg-gray-50">
                    {/* Student name */}
                    <td className="px-4 py-3 font-medium text-gray-900">{row.studentName}</td>

                    {/* Grade input */}
                    <td className="px-4 py-3">
                      {schoolLevelType === 'Secondary' ? (
                        <NumericGradeInput
                          value={row.score}
                          onChange={(v) => updateRow(row.enrollmentId, 'score', v)}
                        />
                      ) : (
                        <LetterGradeInput
                          value={row.score}
                          onChange={(v) => updateRow(row.enrollmentId, 'score', v)}
                        />
                      )}
                    </td>

                    {/* Feedback */}
                    <td className="px-4 py-3">
                      <textarea
                        rows={1}
                        aria-label={`${t('gradePage.feedback')} — ${row.studentName}`}
                        value={row.feedback}
                        placeholder={t('gradePage.feedbackPlaceholder')}
                        onChange={(e) => updateRow(row.enrollmentId, 'feedback', e.target.value)}
                        className="w-full min-w-[160px] rounded border border-gray-300 px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                      />
                      {row.error && (
                        <p className="text-xs text-red-500 mt-0.5">{row.error}</p>
                      )}
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3">
                      <span
                        className={[
                          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
                          isGraded
                            ? 'bg-green-100 text-green-700'
                            : 'bg-yellow-50 text-yellow-700',
                        ].join(' ')}
                      >
                        {isGraded ? (
                          <>✓ {t('gradePage.statusGraded')}</>
                        ) : (
                          <>○ {t('gradePage.statusPending')}</>
                        )}
                      </span>
                      {row.dirty && !row.saving && (
                        <button
                          onClick={() => saveRow(row)}
                          className="ml-2 text-xs text-blue-600 hover:underline"
                        >
                          {t('save')}
                        </button>
                      )}
                      {row.saving && (
                        <span className="ml-2 text-xs text-gray-400">{t('saving')}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
