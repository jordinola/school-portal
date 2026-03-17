'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import DepartmentCoursesTable from './DepartmentCoursesTable';
import CourseForm from '../../courses/CourseForm';
import DeleteCourseModal from '../../courses/DeleteCourseModal';
import type { DepartmentDetail, DepartmentCourse } from '@/types/department';
import type { SchoolLevel, Department as DeptOption } from '../../courses/CourseForm';

interface Props { params: Promise<{ id: string }> }

const schoolLevelColors: Record<string, string> = {
  Secondary: 'bg-blue-100 text-blue-700',
  Primary: 'bg-green-100 text-green-700',
  Initial: 'bg-purple-100 text-purple-700',
};

export default function DepartmentDetailPage({ params }: Props) {
  const { id } = use(params);
  const { t } = useTranslation('departments');
  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;

  const [department, setDepartment] = useState<DepartmentDetail | null>(null);
  const [schoolLevels, setSchoolLevels] = useState<SchoolLevel[]>([]);
  const [deptOptions, setDeptOptions] = useState<DeptOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Course modal state
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [editCourse, setEditCourse] = useState<DepartmentCourse | null>(null);
  const [deleteCourse, setDeleteCourse] = useState<DepartmentCourse | null>(null);

  const load = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: DepartmentDetail }>(`/api/departments/${id}`);
      setDepartment(res.data.data);
    } catch {
      setError(t('loadError'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    apiClient.get<{ data: SchoolLevel[] }>('/api/school-levels').then((r) => setSchoolLevels(r.data.data)).catch(() => {});
    apiClient.get<{ data: DeptOption[] }>('/api/departments').then((r) => setDeptOptions(r.data.data)).catch(() => {});
  }, []);

  if (isLoading) return <div className="flex justify-center py-24"><p className="text-text-muted">Loading...</p></div>;
  if (error || !department) return (
    <div className="max-w-4xl mx-auto space-y-4">
      <p className="text-sm text-red-500">{error ?? t('notFound')}</p>
      <Link href="/departments" className="text-sm text-primary-text">&larr; {t('back')}</Link>
    </div>
  );

  const levelType = department.schoolLevel?.type ?? '';

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <Link href="/departments" className="text-sm text-primary-text hover:underline">&larr; {t('back')}</Link>

      <div className="rounded-xl border border-border-subtle bg-bg-surface p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">{department.departmentName}</h1>
            <div className="flex flex-wrap gap-2 mt-2">
              {department.schoolLevel && (
                <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${schoolLevelColors[levelType] ?? 'bg-gray-100 text-gray-600'}`}>
                  {department.schoolLevel.name}
                </span>
              )}
              {department.head && (
                <span className="text-sm text-text-muted">
                  Head: <span className="text-text-secondary">{department.head.user.firstName} {department.head.user.lastName}</span>
                </span>
              )}
            </div>
          </div>
        </div>
        {department.description && (
          <p className="mt-4 text-sm text-text-secondary">{department.description}</p>
        )}
      </div>

      <DepartmentCoursesTable
        courses={department.courses}
        isAdmin={isAdmin}
        onAddCourse={() => { setEditCourse(null); setShowCourseForm(true); }}
        onEditCourse={(c) => { setEditCourse(c); setShowCourseForm(true); }}
        onDeleteCourse={(c) => setDeleteCourse(c)}
      />

      {showCourseForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => { setShowCourseForm(false); setEditCourse(null); }} />
          <div className="relative z-10 w-full max-w-lg max-h-[90vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
              <h2 className="text-lg font-semibold text-text-primary">{editCourse ? 'Edit Course' : 'Add Course'}</h2>
              <button type="button" onClick={() => { setShowCourseForm(false); setEditCourse(null); }} className="text-text-secondary hover:text-text-primary">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <CourseForm
                course={editCourse ? {
                  courseId: editCourse.courseId,
                  courseCode: editCourse.courseCode,
                  courseName: editCourse.courseName,
                  status: editCourse.status,
                  credits: editCourse.credits,
                  isMandatory: editCourse.isMandatory,
                  schoolLevelId: undefined,
                  departmentId: department.departmentId,
                } : undefined}
                defaultDepartmentId={department.departmentId}
                schoolLevels={schoolLevels}
                departments={deptOptions}
                onSuccess={() => { setShowCourseForm(false); setEditCourse(null); load(); }}
                onCancel={() => { setShowCourseForm(false); setEditCourse(null); }}
              />
            </div>
          </div>
        </div>
      )}

      {deleteCourse && (
        <DeleteCourseModal
          course={deleteCourse}
          onSuccess={() => { setDeleteCourse(null); load(); }}
          onClose={() => setDeleteCourse(null)}
        />
      )}
    </div>
  );
}
