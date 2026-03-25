'use client';

import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import apiClient from '@/lib/axios';
import type { ClassDetail } from '@/types/classSession';

interface GradeLevel { gradeLevelId: number; levelName: string }
interface Section { sectionId: number; sectionName: string }
interface Course { courseId: number; courseName: string; courseCode: string }
interface Teacher { teacherId: number; user: { firstName: string; lastName: string } }

interface Props {
  classId: number;
  classDetail: ClassDetail | null;
  isAdmin: boolean;
  onUpdated: () => void;
}

export default function ClassDetailsTab({ classId, classDetail, isAdmin, onUpdated }: Props) {
  const { t } = useTranslation('classes');
  const router = useRouter();

  const [mode, setMode] = useState<'read' | 'edit'>('read');

  // Reference data (loaded on first Edit click)
  const [gradeLevels, setGradeLevels] = useState<GradeLevel[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  // Edit form fields
  const [selectedGl, setSelectedGl] = useState<number | ''>('');
  const [sectionId, setSectionId] = useState<number | ''>('');
  const [courseId, setCourseId] = useState<number | ''>('');
  const [teacherId, setTeacherId] = useState<number | ''>('');
  const [className, setClassName] = useState('');
  const [maxCapacity, setMaxCapacity] = useState('');

  const [refLoading, setRefLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Delete state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleEnterEdit = useCallback(async () => {
    if (!classDetail) return;
    setRefLoading(true);
    try {
      const glId = classDetail.section.gradeLevel.gradeLevelId;
      const [glRes, courseRes, teacherRes, secRes] = await Promise.all([
        apiClient.get<{ data: GradeLevel[] }>('/api/grade-levels'),
        apiClient.get<{ data: Course[] }>('/api/courses'),
        apiClient.get<{ data: Teacher[] }>('/api/teachers'),
        apiClient.get<{ data: Section[] }>(
          `/api/sections?gradeLevelId=${glId}&academicYearId=${classDetail.academicYear.academicYearId}`
        ),
      ]);
      setGradeLevels(glRes.data.data);
      setCourses(courseRes.data.data);
      setTeachers(teacherRes.data.data);
      setSections(secRes.data.data);
      setSelectedGl(glId);
      setSectionId(classDetail.section.sectionId);
      setCourseId(classDetail.course.courseId);
      setTeacherId(classDetail.teacher.teacherId);
      setClassName(classDetail.className);
      setMaxCapacity(classDetail.maxCapacity != null ? String(classDetail.maxCapacity) : '');
      setSaveMsg(null);
      setMode('edit');
    } catch {
      // silently stay in read mode on reference data fetch failure
    } finally {
      setRefLoading(false);
    }
  }, [classDetail]);

  const handleGlChange = useCallback(async (glId: number | '') => {
    setSelectedGl(glId);
    setSectionId('');
    if (!glId || !classDetail) { setSections([]); return; }
    try {
      const res = await apiClient.get<{ data: Section[] }>(
        `/api/sections?gradeLevelId=${glId}&academicYearId=${classDetail.academicYear.academicYearId}`
      );
      setSections(res.data.data);
    } catch {
      setSections([]);
    }
  }, [classDetail]);

  const handleSave = useCallback(async () => {
    if (!classDetail || !courseId || !sectionId || !teacherId || !className) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      await apiClient.put(`/api/classes/${classId}`, {
        courseId: Number(courseId),
        sectionId: Number(sectionId),
        teacherId: Number(teacherId),
        academicYearId: classDetail.academicYear.academicYearId,
        className,
        maxCapacity: maxCapacity ? Number(maxCapacity) : null,
      });
      onUpdated();
      setMode('read');
      setSaveMsg({ type: 'success', text: t('saveSuccess') });
    } catch (err: unknown) {
      const e = err as { response?: { status?: number } };
      setSaveMsg({
        type: 'error',
        text: e.response?.status === 409 ? t('duplicateError') : t('saveError'),
      });
    } finally {
      setSaving(false);
    }
  }, [classDetail, classId, courseId, sectionId, teacherId, className, maxCapacity, onUpdated, t]);

  const handleDelete = useCallback(async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiClient.delete(`/api/classes/${classId}`);
      router.push('/classes');
    } catch (err: unknown) {
      const e = err as { response?: { status?: number } };
      setDeleteError(e.response?.status === 422 ? t('deleteBlocked') : t('deleteError'));
    } finally {
      setDeleting(false);
    }
  }, [classId, router, t]);

  if (!classDetail) {
    return <p className="text-sm text-gray-400">Loading…</p>;
  }

  if (mode === 'edit') {
    return (
      <div className="max-w-md space-y-4">
        <h3 className="text-sm font-semibold text-gray-900">{t('editDetails')}</h3>

        {/* Course */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">{t('course')}</label>
          <select
            value={courseId}
            onChange={(e) => setCourseId(Number(e.target.value) || '')}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">{t('selectCourse')}</option>
            {courses.map((c) => (
              <option key={c.courseId} value={c.courseId}>{c.courseName} ({c.courseCode})</option>
            ))}
          </select>
        </div>

        {/* Grade level → Section */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">{t('gradeLevel')}</label>
            <select
              value={selectedGl}
              onChange={(e) => handleGlChange(Number(e.target.value) || '')}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">{t('selectGradeLevel')}</option>
              {gradeLevels.map((gl) => (
                <option key={gl.gradeLevelId} value={gl.gradeLevelId}>{gl.levelName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">{t('section')}</label>
            <select
              value={sectionId}
              onChange={(e) => setSectionId(Number(e.target.value) || '')}
              disabled={!sections.length}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm disabled:opacity-50"
            >
              <option value="">{t('selectSection')}</option>
              {sections.map((s) => (
                <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Teacher */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">{t('teacher')}</label>
          <select
            value={teacherId}
            onChange={(e) => setTeacherId(Number(e.target.value) || '')}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">{t('selectTeacher')}</option>
            {teachers.map((tc) => (
              <option key={tc.teacherId} value={tc.teacherId}>
                {tc.user.firstName} {tc.user.lastName}
              </option>
            ))}
          </select>
        </div>

        {/* Class name */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">{t('className')}</label>
          <input
            type="text"
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          />
        </div>

        {/* Max capacity */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            {t('maxCapacity')} <span className="text-gray-400 font-normal">(optional)</span>
          </label>
          <input
            type="number"
            min={1}
            value={maxCapacity}
            onChange={(e) => setMaxCapacity(e.target.value)}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          />
        </div>

        {saveMsg && (
          <p className={`text-sm ${saveMsg.type === 'error' ? 'text-red-600' : 'text-green-600'}`}>
            {saveMsg.text}
          </p>
        )}

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !courseId || !sectionId || !teacherId || !className}
            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? t('saving') : t('save')}
          </button>
          <button
            type="button"
            onClick={() => setMode('read')}
            className="text-sm text-gray-600 hover:underline"
          >
            {t('cancel')}
          </button>
        </div>
      </div>
    );
  }

  // Read mode
  return (
    <div className="max-w-md space-y-5">
      {isAdmin && (
        <div className="flex gap-2 justify-end">
          <button
            type="button"
            onClick={handleEnterEdit}
            disabled={refLoading}
            className="rounded border border-blue-300 px-3 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 disabled:opacity-50"
          >
            {refLoading ? t('saving') : t('editDetails')}
          </button>
          <button
            type="button"
            onClick={() => { setShowDeleteConfirm(true); setDeleteError(null); }}
            className="rounded border border-red-300 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
          >
            {t('deleteClass')}
          </button>
        </div>
      )}

      {saveMsg?.type === 'success' && (
        <p className="text-sm text-green-600">{saveMsg.text}</p>
      )}

      <dl className="space-y-4">
        <DetailRow label={t('className')} value={classDetail.className} />
        <DetailRow label={t('course')} value={classDetail.course.courseName} />
        <DetailRow
          label={t('teacher')}
          value={`${classDetail.teacher.user.firstName} ${classDetail.teacher.user.lastName}`}
        />
        <DetailRow
          label={t('gradeLevel')}
          value={`${classDetail.section.gradeLevel.levelName} — ${classDetail.section.sectionName}`}
        />
        <DetailRow label={t('academicYear')} value={classDetail.academicYear.yearName} />
        {classDetail.scheduleSlots.length > 0 && (
          <div>
            <dt className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('schedule')}</dt>
            <dd className="mt-1 space-y-0.5">
              {classDetail.scheduleSlots.map((s) => (
                <p key={s.scheduleSlotId} className="text-sm text-gray-800">
                  {s.dayOfWeek} · {s.startTime}–{s.endTime}{s.roomNumber ? ` · ${s.roomNumber}` : ''}
                </p>
              ))}
            </dd>
          </div>
        )}
      </dl>

      {/* Delete confirmation modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl space-y-4">
            <p className="text-sm text-gray-700">{t('deleteConfirm')}</p>
            <p className="text-sm font-medium">{classDetail.className}</p>
            {deleteError && <p className="text-sm text-red-600">{deleteError}</p>}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => { setShowDeleteConfirm(false); setDeleteError(null); }}
                className="text-sm text-gray-600 hover:underline"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="rounded bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {t('deleteClass')}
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
      <dt className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</dt>
      <dd className="mt-1 text-sm text-gray-800">{value}</dd>
    </div>
  );
}
