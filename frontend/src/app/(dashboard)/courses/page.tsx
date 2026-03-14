'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { CourseCard } from '@/components/courses/CourseCard';
import { CourseFilters } from '@/components/courses/CourseFilters';
import { CourseForm } from '@/components/courses/CourseForm';
import { SkeletonCard } from '@/components/common/SkeletonCard';
import { EmptyState } from '@/components/common/EmptyState';
import { Alert } from '@/components/ui/Alert';
import type { Course } from '@/types/course';

type StatusFilter = 'All' | 'Active' | 'Inactive';

const SKELETON_COUNT = 6;

export default function CoursesPage() {
  const { t } = useTranslation('courses');
  const { user } = useAuthStore();
  const isAdministrator = user?.roles?.includes('Administrator') ?? false;

  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');

  useEffect(() => {
    const fetchCourses = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const params: Record<string, string> = {};
        if (statusFilter !== 'All') {
          params.status = statusFilter;
        }
        const response = await apiClient.get<{ data: Course[] }>('/api/courses', { params });
        setCourses(response.data.data);
      } catch {
        setError(t('loadError'));
      } finally {
        setIsLoading(false);
      }
    };

    fetchCourses();
  }, [statusFilter, t, refreshKey]);

  /** Client-side name filter applied on top of the server status filter */
  const filteredCourses = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return courses;
    return courses.filter(
      (c) =>
        c.courseName.toLowerCase().includes(term) ||
        c.courseCode.toLowerCase().includes(term)
    );
  }, [courses, search]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>
        {isAdministrator && (
          <button
            type="button"
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
            onClick={() => setShowForm(true)}
          >
            + {t('addCourse')}
          </button>
        )}
      </div>

      {/* Filters */}
      <CourseFilters
        search={search}
        status={statusFilter}
        onSearchChange={setSearch}
        onStatusChange={setStatusFilter}
      />

      {/* Error */}
      {error && <Alert variant="error" message={error} />}

      {/* Loading skeletons */}
      {isLoading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: SKELETON_COUNT }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      )}

      {/* Course grid */}
      {!isLoading && !error && filteredCourses.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCourses.map((course) => (
            <CourseCard key={course.courseId} course={course} />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && filteredCourses.length === 0 && (
        <EmptyState
          title={t('noCourses')}
          description={
            search
              ? `No courses match "${search}". Try a different search term.`
              : 'No courses are available for the selected status.'
          }
        />
      )}

      {/* Add Course modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowForm(false)}
          />
          <div className="relative z-10 w-full max-w-lg max-h-[90vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
              <h2 className="text-lg font-semibold text-text-primary">{t('addCourse')}</h2>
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
              <CourseForm
                onSuccess={() => {
                  setShowForm(false);
                  setRefreshKey((k) => k + 1);
                }}
                onCancel={() => setShowForm(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
