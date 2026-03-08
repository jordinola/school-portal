'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import apiClient from '@/lib/axios';
import { Badge } from '@/components/common/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { ClassRoster } from '@/components/enrollment/ClassRoster';
import type { Course, ClassSection } from '@/types/course';
import { format } from 'date-fns';

interface CourseDetailResponse {
  data: Course & {
    classSections?: ClassSection[];
  };
}

interface CourseDetailPageProps {
  params: Promise<{ id: string }>;
}

/** Format a time string (HH:MM:SS or HH:MM) to 12-hour display */
function formatTime(time?: string): string {
  if (!time) return '—';
  const [hours, minutes] = time.split(':').map(Number);
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 || 12;
  return `${displayHour}:${String(minutes).padStart(2, '0')} ${period}`;
}

/** Format an ISO date string to a readable date */
function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  try {
    return format(new Date(dateStr), 'MMM d, yyyy');
  } catch {
    return dateStr;
  }
}

export default function CourseDetailPage({ params }: CourseDetailPageProps) {
  const { id } = use(params);

  const [course, setCourse] = useState<(Course & { classSections?: ClassSection[] }) | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** classId of the section whose roster is currently expanded, or null if none. */
  const [openRosterId, setOpenRosterId] = useState<number | null>(null);

  useEffect(() => {
    const fetchCourse = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await apiClient.get<CourseDetailResponse>(`/api/courses/${id}`);
        setCourse(response.data.data);
      } catch {
        setError('Failed to load course details. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchCourse();
  }, [id]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="max-w-4xl mx-auto space-y-4">
        <Alert variant="error" message={error ?? 'Course not found.'} />
        <Link
          href="/courses"
          className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 font-medium"
        >
          &larr; Back to Courses
        </Link>
      </div>
    );
  }

  const sections = course.classSections ?? [];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back link */}
      <Link
        href="/courses"
        className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 font-medium"
      >
        &larr; Back to Courses
      </Link>

      {/* Course header card */}
      <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-block rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-semibold tracking-wide text-blue-700">
              {course.courseCode}
            </span>
            <h1 className="mt-2 text-2xl font-bold text-gray-900">{course.courseName}</h1>
            {course.department && (
              <p className="mt-1 text-sm text-gray-500">{course.department}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {course.isMandatory && <Badge variant="yellow" label="Mandatory" />}
            <Badge
              variant={course.status === 'Active' ? 'green' : 'gray'}
              label={course.status}
            />
          </div>
        </div>

        {course.description && (
          <p className="mt-4 text-sm leading-relaxed text-gray-600">{course.description}</p>
        )}
      </div>

      {/* Info grid */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <InfoTile label="Credits" value={course.credits !== undefined ? String(course.credits) : '—'} />
        <InfoTile label="Grade Level" value={course.gradeLevel ?? '—'} />
        <InfoTile label="Mandatory" value={course.isMandatory ? 'Yes' : 'No'} />
        <InfoTile label="Status" value={course.status} />
      </div>

      {/* Class sections */}
      <div className="rounded-xl border border-gray-100 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="text-base font-semibold text-gray-900">Class Sections</h2>
        </div>

        {sections.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-gray-500">No class sections are assigned to this course yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50">
                <tr>
                  {['Class', 'Section', 'Room', 'Schedule', 'Time', 'Teacher', 'Term', 'Enrollment', 'Roster'].map(
                    (heading) => (
                      <th
                        key={heading}
                        className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500"
                      >
                        {heading}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {sections.map((section) => {
                  const isRosterOpen = openRosterId === section.classId;
                  return (
                    <>
                      <tr key={section.classId} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">
                          {section.className}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">{section.section ?? '—'}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{section.roomNumber ?? '—'}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{section.scheduleDays ?? '—'}</td>
                        <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">
                          {formatTime(section.startTime)} – {formatTime(section.endTime)}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {section.teacher
                            ? `${section.teacher.firstName} ${section.teacher.lastName}`
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">
                          <div>{section.term?.termName ?? '—'}</div>
                          {section.term && (
                            <div className="text-xs text-gray-400">
                              {formatDate(section.term.startDate)} – {formatDate(section.term.endDate)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {section.currentEnrollment !== undefined && section.maxCapacity !== undefined
                            ? `${section.currentEnrollment} / ${section.maxCapacity}`
                            : '—'}
                        </td>
                        {/* Roster toggle */}
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenRosterId(isRosterOpen ? null : section.classId)
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-blue-700"
                          >
                            {isRosterOpen ? 'Hide' : 'View Roster'}
                          </button>
                        </td>
                      </tr>

                      {/* Inline roster expansion row */}
                      {isRosterOpen && (
                        <tr key={`roster-${section.classId}`}>
                          <td
                            colSpan={9}
                            className="bg-blue-50/40 px-6 py-4"
                          >
                            <div className="mb-2 text-sm font-semibold text-gray-700">
                              Roster — {section.className}
                            </div>
                            <ClassRoster classId={section.classId} />
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/** Simple labeled value tile for the info grid */
function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-400">{label}</p>
      <p className="mt-1 text-lg font-semibold text-gray-900">{value}</p>
    </div>
  );
}
