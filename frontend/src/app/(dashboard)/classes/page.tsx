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
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  const [studentClasses, setStudentClasses] = useState<StudentClass[]>([]);
  const [studentClassesLoading, setStudentClassesLoading] = useState(false);
  const [studentClassesError, setStudentClassesError] = useState<string | null>(null);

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
    setLoadError(null);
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
      .catch(() => { setClasses([]); setLoadError(t('loadError')); })
      .finally(() => setLoading(false));
  }, [selectedYearId, filterGl, filterSection, t]);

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
            onClick={() => setShowModal(true)}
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

      {loadError && <p className="text-sm text-red-500">{loadError}</p>}

      {/* Card grid */}
      {loading ? (
        <div className="py-8 text-center text-gray-400 text-sm">Loading…</div>
      ) : classes.length === 0 ? (
        <div className="py-8 text-center text-gray-400 text-sm">{t('noClasses')}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {classes.map((cls) => (
            <div key={cls.classId} className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-sm">
              {/* Indigo header */}
              <div className="bg-indigo-700 text-white px-4 py-3">
                <p className="font-bold text-sm leading-snug">{cls.className}</p>
                <p className="text-xs opacity-75 mt-0.5">
                  {cls.section.gradeLevel.levelName} — {cls.section.sectionName}
                </p>
              </div>
              {/* Body */}
              <div className="px-4 py-3 space-y-1.5 text-xs text-gray-600">
                <p>
                  <span className="font-medium text-gray-700">{t('teacher')}:</span>{' '}
                  {cls.teacher.user.firstName} {cls.teacher.user.lastName}
                </p>
                <p>
                  <span className="font-medium text-gray-700">{t('academicYear')}:</span>{' '}
                  {cls.academicYear.yearName}
                </p>
                <div className="pt-1">
                  <span className="inline-block bg-violet-100 text-violet-700 rounded-full px-2.5 py-0.5 text-xs font-medium">
                    {cls.currentEnrollment} {t('enrolled')}
                  </span>
                </div>
              </div>
              {/* Footer */}
              <div className="px-4 py-3 border-t border-gray-100 flex justify-end">
                <Link
                  href={`/classes/${cls.classId}`}
                  className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  {t('view')} →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / edit modal */}
      {showModal && selectedYearId && (
        <ClassModal
          academicYearId={selectedYearId}
          editTarget={null}
          onSuccess={() => { setShowModal(false); load(); }}
          onClose={() => setShowModal(false)}
        />
      )}
    </div>
  );
}
