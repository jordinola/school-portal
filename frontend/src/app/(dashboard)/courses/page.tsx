'use client';

import { useEffect, useMemo, useState, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'next/navigation';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import CourseForm, { type Department } from './CourseForm';
import DeleteCourseModal from './DeleteCourseModal';
import type { Course } from '@/types/course';

interface SchoolLevel { schoolLevelId: number; name: string; type: string }

interface StudentCourse {
  enrollmentId: number;
  classId: number;
  className: string;
  course: { courseId: number; courseName: string; courseCode: string };
  teacher: { teacherId: number; user: { firstName: string; lastName: string } };
  section: { sectionId: number; sectionName: string; gradeLevel: { levelName: string } };
  academicYear: { academicYearId: number; yearName: string };
}

function CoursesPageContent() {
  const { t } = useTranslation('courses');
  const { user } = useAuthStore();
  const isAdmin = user?.roles?.includes('Administrator') ?? false;
  const isStudent = user?.roles?.includes('Student') ?? false;
  const searchParams = useSearchParams();

  const [courses, setCourses] = useState<Course[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [schoolLevels, setSchoolLevels] = useState<SchoolLevel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [schoolLevelFilter, setSchoolLevelFilter] = useState('');
  const [gradeLevelFilter, setGradeLevelFilter] = useState(searchParams.get('gradeLevelId') ?? '');

  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Course | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);

  const [studentCourses, setStudentCourses] = useState<StudentCourse[]>([]);
  const [studentCoursesLoading, setStudentCoursesLoading] = useState(false);
  const [studentCoursesError, setStudentCoursesError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {};
      if (deptFilter) params.departmentId = deptFilter;
      if (statusFilter) params.status = statusFilter;
      if (schoolLevelFilter) params.schoolLevelId = schoolLevelFilter;
      if (gradeLevelFilter) params.gradeLevelId = gradeLevelFilter;

      const [coursesRes, deptRes, slRes] = await Promise.all([
        apiClient.get<{ data: Course[] }>('/api/courses', { params }),
        apiClient.get<{ data: Department[] }>('/api/departments'),
        apiClient.get<{ data: SchoolLevel[] }>('/api/school-levels'),
      ]);
      setCourses(coursesRes.data.data);
      setDepartments(deptRes.data.data);
      setSchoolLevels(slRes.data.data);
    } catch {
      setError(t('loadError'));
    } finally {
      setIsLoading(false);
    }
  }, [deptFilter, statusFilter, schoolLevelFilter, gradeLevelFilter, t]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!isStudent) return;
    setStudentCoursesLoading(true);
    setStudentCoursesError(null);
    apiClient
      .get<{ data: StudentCourse[] }>('/api/students/me/classes')
      .then((res) => setStudentCourses(res.data.data))
      .catch(() => setStudentCoursesError(t('loadError')))
      .finally(() => setStudentCoursesLoading(false));
  }, [isStudent, t]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return courses;
    return courses.filter(
      (c) => c.courseName.toLowerCase().includes(term) || c.courseCode.toLowerCase().includes(term)
    );
  }, [courses, search]);

  if (isStudent) {
    return (
      <div className="max-w-7xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>
        {studentCoursesError && <p className="text-sm text-red-500">{studentCoursesError}</p>}
        {studentCoursesLoading ? (
          <div className="flex justify-center py-20"><p className="text-text-muted">Loading...</p></div>
        ) : studentCourses.length === 0 ? (
          <div className="bg-bg-surface rounded-xl border border-border-subtle p-12 text-center">
            <p className="text-text-muted">{t('noCourses')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {studentCourses.map((sc) => (
              <div
                key={sc.enrollmentId}
                className="rounded-xl border border-border-subtle bg-bg-surface shadow-sm p-5 space-y-2 hover:shadow-md transition-shadow"
              >
                <div className="text-xs font-mono text-text-muted">{sc.course.courseCode}</div>
                <div className="text-base font-semibold text-text-primary">{sc.course.courseName}</div>
                <div className="text-sm text-text-secondary">
                  {sc.teacher.user.firstName} {sc.teacher.user.lastName}
                </div>
                <div className="text-xs text-text-muted">
                  {sc.section.gradeLevel.levelName} — {sc.section.sectionName}
                </div>
                <div className="text-xs text-text-muted">{sc.academicYear.yearName}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => { setEditTarget(null); setShowForm(true); }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
          >
            + {t('addCourse')}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search courses..."
          className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary w-64"
        />
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.departmentId} value={d.departmentId}>{d.departmentName}</option>
          ))}
        </select>
        <select
          value={schoolLevelFilter}
          onChange={(e) => setSchoolLevelFilter(e.target.value)}
          className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="">All School Levels</option>
          {schoolLevels.map((sl) => (
            <option key={sl.schoolLevelId} value={sl.schoolLevelId}>{sl.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {isLoading ? (
        <div className="flex justify-center py-20"><p className="text-text-muted">Loading...</p></div>
      ) : filtered.length === 0 ? (
        <div className="bg-bg-surface rounded-xl border border-border-subtle p-12 text-center">
          <p className="text-text-muted">{t('noCourses')}</p>
        </div>
      ) : (
        <div className="rounded-xl border border-border-subtle bg-bg-surface shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border-subtle">
              <thead className="bg-bg-subtle">
                <tr>
                  {['Code', 'Course', 'Department', 'Credits', 'Status', ''].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-text-muted">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle bg-bg-surface">
                {filtered.map((course) => {
                  const deptName = typeof course.department === 'object' && course.department !== null
                    ? course.department.departmentName
                    : (course.department as string | undefined) ?? '—';
                  return (
                    <tr key={course.courseId} className="hover:bg-bg-subtle transition-colors">
                      <td className="px-4 py-3 text-sm font-mono text-text-muted">{course.courseCode}</td>
                      <td className="px-4 py-3 text-sm font-medium text-text-primary">
                        <Link href={`/courses/${course.courseId}`} className="hover:text-primary-text transition-colors">
                          {course.courseName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-sm text-text-secondary">{deptName}</td>
                      <td className="px-4 py-3 text-sm text-text-secondary">{course.credits ?? '—'}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${course.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                          {course.status}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => { setEditTarget(course); setShowForm(true); }}
                            className="text-xs text-text-secondary hover:text-primary-text mr-3 transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(course)}
                            className="text-xs text-red-500 hover:text-red-700 transition-colors"
                          >
                            Delete
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => { setShowForm(false); setEditTarget(null); }} />
          <div className="relative z-10 w-full max-w-lg max-h-[90vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
              <h2 className="text-lg font-semibold text-text-primary">{editTarget ? 'Edit Course' : t('addCourse')}</h2>
              <button type="button" onClick={() => { setShowForm(false); setEditTarget(null); }} className="text-text-secondary hover:text-text-primary">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <CourseForm
                course={editTarget ?? undefined}
                departments={departments}
                onSuccess={() => { setShowForm(false); setEditTarget(null); load(); }}
                onCancel={() => { setShowForm(false); setEditTarget(null); }}
              />
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <DeleteCourseModal
          course={deleteTarget}
          onSuccess={() => { setDeleteTarget(null); load(); }}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

export default function CoursesPage() {
  return <Suspense><CoursesPageContent /></Suspense>;
}
