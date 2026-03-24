'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import ClassModal from './ClassModal';
import type { ClassRecord } from '@/types/class';

// ---------------------------------------------------------------------------
// Student card view
// ---------------------------------------------------------------------------

interface StudentClassCardsProps {
  classes: StudentClass[];
  loading: boolean;
  error: string | null;
}

function StudentClassCards({ classes, loading, error }: StudentClassCardsProps) {
  const { t } = useTranslation('classes');
  const [detailClass, setDetailClass] = useState<StudentClass | null>(null);

  if (loading) return <div className="p-6 py-12 text-center text-gray-400 text-sm">Loading…</div>;
  if (error) return <div className="p-6 text-sm text-red-500">{error}</div>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-xl font-bold text-gray-900">{t('title')}</h1>

      {classes.length === 0 ? (
        <div className="py-12 text-center text-gray-400 text-sm">{t('noClasses')}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {classes.map((sc) => {
            const scheduleLabel = sc.scheduleSlots
              .map((s) => `${s.dayOfWeek.slice(0, 3)} ${s.startTime}–${s.endTime}`)
              .join(', ');

            return (
              <div
                key={sc.classId}
                className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm flex flex-col gap-3"
              >
                {/* Header */}
                <div>
                  <p className="text-sm font-bold text-gray-900 leading-snug">
                    {sc.course.courseName}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">{sc.course.courseCode}</p>
                </div>

                {/* Meta */}
                <div className="space-y-1 text-xs text-gray-600">
                  <p>
                    <span className="font-medium text-gray-700">{t('teacher')}:</span>{' '}
                    {sc.teacher.user.firstName} {sc.teacher.user.lastName}
                  </p>
                  <p>
                    <span className="font-medium text-gray-700">{t('gradeLevel')}:</span>{' '}
                    {sc.section.gradeLevel.levelName} — {sc.section.sectionName}
                  </p>
                  <p>
                    <span className="font-medium text-gray-700">{t('academicYear')}:</span>{' '}
                    {sc.academicYear.yearName}
                  </p>
                  {scheduleLabel && (
                    <p>
                      <span className="font-medium text-gray-700">{t('schedule')}:</span>{' '}
                      {scheduleLabel}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="mt-auto flex gap-3 pt-2 border-t border-gray-100">
                  <button
                    onClick={() => setDetailClass(sc)}
                    className="text-xs font-medium text-gray-600 hover:text-gray-900 hover:underline"
                  >
                    {t('courseDetail')}
                  </button>
                  <Link
                    href={`/classes/${sc.classId}`}
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    {t('viewSessions')}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Course detail modal */}
      {detailClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl overflow-hidden">
            {/* Modal header */}
            <div className="bg-indigo-700 text-white px-6 py-4">
              <p className="text-xs font-medium opacity-70">{detailClass.course.courseCode}</p>
              <h2 className="text-base font-bold mt-0.5">{detailClass.course.courseName}</h2>
            </div>

            {/* Modal body */}
            <div className="px-6 py-5 space-y-4">
              <DetailRow label={t('className')} value={detailClass.className} />
              <DetailRow
                label={t('teacher')}
                value={`${detailClass.teacher.user.firstName} ${detailClass.teacher.user.lastName}`}
              />
              <DetailRow
                label={t('gradeLevel')}
                value={`${detailClass.section.gradeLevel.levelName} — ${detailClass.section.sectionName}`}
              />
              <DetailRow label={t('academicYear')} value={detailClass.academicYear.yearName} />
              {detailClass.scheduleSlots.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                    {t('schedule')}
                  </p>
                  <ul className="space-y-0.5">
                    {detailClass.scheduleSlots.map((s) => (
                      <li key={s.scheduleSlotId} className="text-sm text-gray-800">
                        {s.dayOfWeek} · {s.startTime}–{s.endTime}
                        {s.roomNumber ? ` · ${s.roomNumber}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Modal footer */}
            <div className="px-6 pb-5 flex justify-end gap-3">
              <Link
                href={`/classes/${detailClass.classId}`}
                className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                {t('viewSessions')}
              </Link>
              <button
                onClick={() => setDetailClass(null)}
                className="rounded border border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
              >
                {t('close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</p>
      <p className="text-sm text-gray-800 mt-0.5">{value}</p>
    </div>
  );
}

interface AcademicYear { academicYearId: number; yearName: string; isCurrent: boolean }
interface GradeLevel { gradeLevelId: number; levelName: string }
interface Section { sectionId: number; sectionName: string }

interface StudentClass {
  enrollmentId: number;
  classId: number;
  className: string;
  course: { courseId: number; courseName: string; courseCode: string };
  teacher: { teacherId: number; user: { firstName: string; lastName: string } };
  section: { sectionId: number; sectionName: string; gradeLevel: { levelName: string } };
  academicYear: { academicYearId: number; yearName: string };
  scheduleSlots: Array<{
    scheduleSlotId: number;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    roomNumber: string | null;
  }>;
  currentEnrollment: number;
}

export default function ClassesPage() {
  const { t } = useTranslation('classes');
  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;
  const isStudent = user?.roles?.includes('Student') ?? false;

  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<number | null>(null);
  const [gradeLevels, setGradeLevels] = useState<GradeLevel[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);

  const [filterGl, setFilterGl] = useState<number | ''>('');
  const [filterSection, setFilterSection] = useState<number | ''>('');

  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [studentClasses, setStudentClasses] = useState<StudentClass[]>([]);
  const [studentClassesLoading, setStudentClassesLoading] = useState(false);
  const [studentClassesError, setStudentClassesError] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<ClassRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClassRecord | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Load academic years on mount; default to current
  useEffect(() => {
    apiClient.get<{ data: AcademicYear[] }>('/api/academic-years').then((res) => {
      const years = res.data.data;
      setAcademicYears(years);
      const current = years.find((y) => y.isCurrent);
      if (current) setSelectedYearId(current.academicYearId);
    }).catch(() => {});

    apiClient.get<{ data: GradeLevel[] }>('/api/grade-levels').then((res) => {
      setGradeLevels(res.data.data);
    }).catch(() => {});
  }, []);

  // Load sections when grade level filter changes
  useEffect(() => {
    if (!filterGl || !selectedYearId) { setSections([]); setFilterSection(''); return; }
    apiClient
      .get<{ data: Section[] }>(`/api/sections?gradeLevelId=${filterGl}&academicYearId=${selectedYearId}`)
      .then((res) => setSections(res.data.data))
      .catch(() => setSections([]));
  }, [filterGl, selectedYearId]);

  const load = useCallback(() => {
    if (!selectedYearId) return;
    setLoading(true);
    const params: Record<string, string> = { academicYearId: String(selectedYearId) };
    if (filterSection) params['sectionId'] = String(filterSection);
    apiClient
      .get<{ data: ClassRecord[] }>('/api/classes', { params })
      .then((res) => {
        let data = res.data.data;
        if (filterGl && !filterSection) {
          data = data.filter((c) => c.section.gradeLevel.gradeLevelId === Number(filterGl));
        }
        setClasses(data);
      })
      .catch(() => setClasses([]))
      .finally(() => setLoading(false));
  }, [selectedYearId, filterGl, filterSection]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!isStudent) return;
    setStudentClassesLoading(true);
    setStudentClassesError(null);
    apiClient
      .get<{ data: StudentClass[] }>('/api/students/me/classes')
      .then((res) => setStudentClasses(res.data.data))
      .catch(() => setStudentClassesError(t('loadError')))
      .finally(() => setStudentClassesLoading(false));
  }, [isStudent, t]);

  const handleDelete = useCallback(async (cls: ClassRecord) => {
    setDeleteError(null);
    try {
      await apiClient.delete(`/api/classes/${cls.classId}`);
      setDeleteTarget(null);
      load();
    } catch (err: unknown) {
      const e = err as { response?: { status?: number } };
      if (e.response?.status === 422) {
        setDeleteError(t('deleteBlocked'));
      } else {
        setDeleteError(t('deleteError'));
      }
    }
  }, [load, t]);

  if (isStudent) {
    return (
      <StudentClassCards
        classes={studentClasses}
        loading={studentClassesLoading}
        error={studentClassesError}
      />
    );
  }

  return (
    <div className="p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-xl font-bold text-gray-900">{t('title')}</h1>
        {isAdmin && (
          <button
            onClick={() => { setEditTarget(null); setShowModal(true); }}
            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + {t('addClass')}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        {/* Academic year */}
        <select
          value={selectedYearId ?? ''}
          onChange={(e) => { setSelectedYearId(Number(e.target.value)); setFilterGl(''); setFilterSection(''); }}
          className="rounded border border-gray-300 px-3 py-1.5 text-sm"
        >
          {academicYears.map((y) => (
            <option key={y.academicYearId} value={y.academicYearId}>
              {y.yearName}{y.isCurrent ? ' ★' : ''}
            </option>
          ))}
        </select>

        {/* Grade level */}
        <select
          value={filterGl}
          onChange={(e) => { setFilterGl(Number(e.target.value) || ''); setFilterSection(''); }}
          className="rounded border border-gray-300 px-3 py-1.5 text-sm"
        >
          <option value="">{t('gradeLevel')}: All</option>
          {gradeLevels.map((gl) => (
            <option key={gl.gradeLevelId} value={gl.gradeLevelId}>{gl.levelName}</option>
          ))}
        </select>

        {/* Section (only when grade level is selected) */}
        {filterGl && (
          <select
            value={filterSection}
            onChange={(e) => setFilterSection(Number(e.target.value) || '')}
            className="rounded border border-gray-300 px-3 py-1.5 text-sm"
          >
            <option value="">{t('section')}: All</option>
            {sections.map((s) => (
              <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
            ))}
          </select>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-8 text-center text-gray-400 text-sm">Loading…</div>
      ) : classes.length === 0 ? (
        <div className="py-8 text-center text-gray-400 text-sm">{t('noClasses')}</div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3">{t('course')}</th>
                <th className="px-4 py-3">{t('teacher')}</th>
                <th className="px-4 py-3">{t('gradeLevel')}</th>
                <th className="px-4 py-3">{t('section')}</th>
                <th className="px-4 py-3">{t('className')}</th>
                <th className="px-4 py-3">{t('enrolled')}</th>
                <th className="px-4 py-3" />
                {isAdmin && <th className="px-4 py-3" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {classes.map((cls) => (
                <tr key={cls.classId} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{cls.course.courseName}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {cls.teacher.user.firstName} {cls.teacher.user.lastName}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{cls.section.gradeLevel.levelName}</td>
                  <td className="px-4 py-3 text-gray-600">{cls.section.sectionName}</td>
                  <td className="px-4 py-3 text-gray-600">{cls.className}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {cls.currentEnrollment}
                    {cls.maxCapacity ? ` / ${cls.maxCapacity}` : ''}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/classes/${cls.classId}`}
                      className="text-blue-600 hover:underline text-xs font-medium"
                    >
                      {t('viewSessions')}
                    </Link>
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => { setEditTarget(cls); setShowModal(true); }}
                          className="text-blue-600 hover:underline text-xs"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => { setDeleteTarget(cls); setDeleteError(null); }}
                          disabled={cls._count.enrollments > 0}
                          title={cls._count.enrollments > 0 ? t('deleteBlocked') : undefined}
                          className="text-red-600 hover:underline text-xs disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl space-y-4">
            <p className="text-sm text-gray-700">{t('deleteConfirm')}</p>
            <p className="text-sm font-medium">{deleteTarget.className}</p>
            {deleteError && <p className="text-sm text-red-600">{deleteError}</p>}
            <div className="flex justify-end gap-3">
              <button onClick={() => setDeleteTarget(null)} className="text-sm text-gray-600 hover:underline">
                {t('cancel')}
              </button>
              <button
                onClick={() => handleDelete(deleteTarget)}
                className="rounded bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                {t('deleteClass')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / edit modal */}
      {showModal && selectedYearId && (
        <ClassModal
          academicYearId={selectedYearId}
          editTarget={editTarget}
          onSuccess={() => { setShowModal(false); setEditTarget(null); load(); }}
          onClose={() => { setShowModal(false); setEditTarget(null); }}
        />
      )}
    </div>
  );
}
