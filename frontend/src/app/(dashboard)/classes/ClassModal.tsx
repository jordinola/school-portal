'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import type { ClassRecord } from '@/types/class';

interface GradeLevel { gradeLevelId: number; levelName: string }
interface Section { sectionId: number; sectionName: string }
interface Course { courseId: number; courseName: string; courseCode: string }
interface Teacher { teacherId: number; user: { firstName: string; lastName: string } }

interface Props {
  academicYearId: number;
  editTarget?: ClassRecord | null;
  onSuccess: () => void;
  onClose: () => void;
}

export default function ClassModal({ academicYearId, editTarget, onSuccess, onClose }: Props) {
  const { t } = useTranslation('classes');
  const isEdit = !!editTarget;

  const [gradeLevels, setGradeLevels] = useState<GradeLevel[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  const [selectedGl, setSelectedGl] = useState<number | ''>(
    editTarget?.section.gradeLevel.gradeLevelId ?? ''
  );
  const [sectionId, setSectionId] = useState<number | ''>(editTarget?.section.sectionId ?? '');
  const [courseId, setCourseId] = useState<number | ''>(editTarget?.course.courseId ?? '');
  const [teacherId, setTeacherId] = useState<number | ''>(editTarget?.teacher.teacherId ?? '');
  const [className, setClassName] = useState(editTarget?.className ?? '');
  const [maxCapacity, setMaxCapacity] = useState<string>(
    editTarget?.maxCapacity != null ? String(editTarget.maxCapacity) : ''
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load reference data on mount
  useEffect(() => {
    Promise.all([
      apiClient.get<{ data: GradeLevel[] }>('/api/grade-levels'),
      apiClient.get<{ data: Course[] }>('/api/courses'),
      apiClient.get<{ data: Teacher[] }>('/api/teachers'),
    ]).then(([glRes, courseRes, teacherRes]) => {
      setGradeLevels(glRes.data.data);
      setCourses(courseRes.data.data);
      setTeachers(teacherRes.data.data);
    }).catch(() => {});
  }, []);

  // Load sections when grade level changes
  useEffect(() => {
    if (!selectedGl) { setSections([]); setSectionId(''); return; }
    apiClient
      .get<{ data: Section[] }>(`/api/sections?gradeLevelId=${selectedGl}&academicYearId=${academicYearId}`)
      .then((res) => setSections(res.data.data))
      .catch(() => setSections([]));
  }, [selectedGl, academicYearId]);

  // Auto-suggest class name when course and section are both selected
  useEffect(() => {
    if (isEdit) return; // don't overwrite when editing
    const course = courses.find((c) => c.courseId === courseId);
    const section = sections.find((s) => s.sectionId === sectionId);
    if (course && section) {
      setClassName(`${course.courseName} - ${section.sectionName}`);
    }
  }, [courseId, sectionId, courses, sections, isEdit]);

  const handleSave = useCallback(async () => {
    if (!courseId || !sectionId || !teacherId || !className) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        courseId: Number(courseId),
        sectionId: Number(sectionId),
        teacherId: Number(teacherId),
        academicYearId,
        className,
        maxCapacity: maxCapacity ? Number(maxCapacity) : null,
      };
      if (isEdit) {
        await apiClient.put(`/api/classes/${editTarget!.classId}`, payload);
      } else {
        await apiClient.post('/api/classes', payload);
      }
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string }; status?: number } };
      if (e.response?.status === 409) {
        setError(t('duplicateError'));
      } else {
        setError(t('saveError'));
      }
    } finally {
      setSaving(false);
    }
  }, [courseId, sectionId, teacherId, className, maxCapacity, academicYearId, isEdit, editTarget, onSuccess, onClose, t]);

  const canSave = !!courseId && !!sectionId && !!teacherId && !!className;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-4">
        <h2 className="text-base font-semibold">
          {isEdit ? t('editClass') : t('addClass')}
        </h2>

        {/* Course */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('course')}</label>
          <select
            value={courseId}
            onChange={(e) => setCourseId(Number(e.target.value) || '')}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">{t('selectCourse')}</option>
            {courses.map((c) => (
              <option key={c.courseId} value={c.courseId}>
                {c.courseName} ({c.courseCode})
              </option>
            ))}
          </select>
        </div>

        {/* Grade Level → Section (cascading) */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('gradeLevel')}</label>
            <select
              value={selectedGl}
              onChange={(e) => { setSelectedGl(Number(e.target.value) || ''); setSectionId(''); }}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">{t('selectGradeLevel')}</option>
              {gradeLevels.map((gl) => (
                <option key={gl.gradeLevelId} value={gl.gradeLevelId}>{gl.levelName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('section')}</label>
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
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('teacher')}</label>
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
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('className')}</label>
          <input
            type="text"
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          />
        </div>

        {/* Max capacity */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {t('maxCapacity')} <span className="text-gray-400 font-normal">(optional)</span>
          </label>
          <input
            type="number"
            min={1}
            value={maxCapacity}
            onChange={(e) => setMaxCapacity(e.target.value)}
            placeholder="e.g. 30"
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="text-sm text-gray-600 hover:underline">
            {t('cancel')}
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !canSave}
            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? t('saving') : t('save')}
          </button>
        </div>
      </div>
    </div>
  );
}
