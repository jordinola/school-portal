'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { GradeTable } from '@/components/grades/GradeTable';
import { GradeForm } from '@/components/grades/GradeForm';
import { AssignmentForm } from '@/components/assignments/AssignmentForm';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { EmptyState } from '@/components/common/EmptyState';
import { Badge } from '@/components/common/Badge';
import { SkeletonCard } from '@/components/common/SkeletonCard';
import { format, parseISO, isPast } from 'date-fns';
import type { ClassSection } from '@/types/course';
import type { Assignment, AssignmentType, Grade } from '@/types/grade';

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray';

const typeBadgeVariant: Record<AssignmentType, BadgeVariant> = {
  Homework: 'gray',
  Quiz: 'blue',
  Exam: 'red',
  Project: 'gray',
  Presentation: 'yellow',
  Other: 'gray',
};

// ---------------------------------------------------------------------------
// Teacher / Admin view
// ---------------------------------------------------------------------------

/**
 * Roster entry fetched from GET /api/enrollments/class/:classId
 */
interface RosterStudent {
  enrollmentId: number;
  studentId: number;
  name: string;
  studentNumber: string;
}

function TeacherGradesView() {
  const { t } = useTranslation('grades');

  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [classesLoading, setClassesLoading] = useState(true);
  const [classesError, setClassesError] = useState<string | null>(null);

  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [assignmentsLoading, setAssignmentsLoading] = useState(false);
  const [assignmentsError, setAssignmentsError] = useState<string | null>(null);
  const [showAssignmentForm, setShowAssignmentForm] = useState(false);

  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [selectedEnrollmentId, setSelectedEnrollmentId] = useState<number | null>(null);

  const [classGrades, setClassGrades] = useState<Grade[]>([]);
  const [gradesLoading, setGradesLoading] = useState(false);

  /** Currently open grade form target */
  const [gradeTarget, setGradeTarget] = useState<{
    assignment: Assignment;
    enrollmentId: number;
    studentName: string;
  } | null>(null);

  // Load all classes for the selector
  useEffect(() => {
    const fetchClasses = async () => {
      setClassesLoading(true);
      try {
        const res = await apiClient.get<{ data: ClassSection[] }>('/api/classes');
        setClasses(res.data.data);
      } catch {
        setClassesError(t('loadClassesError'));
      } finally {
        setClassesLoading(false);
      }
    };
    fetchClasses();
  }, [t]);

  // Load assignments + roster + grades when class changes
  const loadClassData = useCallback(async (classId: number) => {
    setAssignmentsLoading(true);
    setAssignmentsError(null);
    setGradesLoading(true);
    setShowAssignmentForm(false);
    setGradeTarget(null);

    try {
      const [assignRes, rosterRes, gradesRes] = await Promise.all([
        apiClient.get<{ data: Assignment[] }>(`/api/classes/${classId}/assignments`),
        apiClient.get<{ data: unknown[] }>(`/api/enrollments/class/${classId}`),
        apiClient.get<{ data: Grade[] }>(`/api/grades/class/${classId}`),
      ]);
      setAssignments(assignRes.data.data);

      const rosterData = (rosterRes.data.data as Array<{
        enrollmentId: number;
        student: {
          studentId: number;
          studentNumber: string;
          user: { firstName: string; lastName: string };
        };
      }>).map((e) => ({
        enrollmentId: e.enrollmentId,
        studentId: e.student.studentId,
        name: `${e.student.user.firstName} ${e.student.user.lastName}`,
        studentNumber: e.student.studentNumber,
      }));
      setRoster(rosterData);
      setSelectedEnrollmentId(rosterData[0]?.enrollmentId ?? null);
      setClassGrades(gradesRes.data.data);
    } catch {
      setAssignmentsError(t('loadClassError'));
    } finally {
      setAssignmentsLoading(false);
      setGradesLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (selectedClassId) loadClassData(selectedClassId);
  }, [selectedClassId, loadClassData]);

  const refreshGrades = useCallback(async () => {
    if (!selectedClassId) return;
    try {
      const res = await apiClient.get<{ data: Grade[] }>(`/api/grades/class/${selectedClassId}`);
      setClassGrades(res.data.data);
    } catch {
      // Non-critical refresh failure — silently ignore
    }
  }, [selectedClassId]);

  const selectedStudent = roster.find((s) => s.enrollmentId === selectedEnrollmentId);

  return (
    <div className="space-y-6">
      {/* Class selector */}
      <div className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm space-y-3">
        <h2 className="text-sm font-semibold text-text-secondary">{t('selectClass')}</h2>
        {classesError && <Alert variant="error" message={classesError} />}
        {classesLoading ? (
          <div className="flex items-center gap-2 text-sm text-text-muted">
            <Spinner size="sm" />
            {t('loadingClasses')}
          </div>
        ) : (
          <select
            value={selectedClassId ?? ''}
            onChange={(e) => setSelectedClassId(Number(e.target.value) || null)}
            className="w-full max-w-sm rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">{t('chooseClass')}</option>
            {classes.map((c) => (
              <option key={c.classId} value={c.classId}>
                {c.course.courseName} ({c.className})
              </option>
            ))}
          </select>
        )}
      </div>

      {selectedClassId && (
        <>
          {/* Assignments section */}
          <div className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-text-secondary">{t('assignments')}</h2>
              <button
                type="button"
                onClick={() => setShowAssignmentForm((v) => !v)}
                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover transition-colors"
              >
                {showAssignmentForm ? t('creating') : `+ ${t('newAssignment')}`}
              </button>
            </div>

            {showAssignmentForm && (
              <AssignmentForm
                classId={selectedClassId}
                onSuccess={() => {
                  setShowAssignmentForm(false);
                  loadClassData(selectedClassId);
                }}
                onCancel={() => setShowAssignmentForm(false)}
              />
            )}

            {assignmentsError && <Alert variant="error" message={assignmentsError} />}

            {assignmentsLoading ? (
              <div className="flex justify-center py-6">
                <Spinner size="md" />
              </div>
            ) : assignments.length === 0 ? (
              <EmptyState
                title={t('noAssignments')}
                description={t('noAssignmentsDescription')}
              />
            ) : (
              <>
                {/* Student selector for grading */}
                {roster.length > 0 && (
                  <div className="flex items-center gap-3">
                    <label className="text-xs font-medium text-text-secondary">
                      {t('gradeStudent')}
                    </label>
                    <select
                      value={selectedEnrollmentId ?? ''}
                      onChange={(e) =>
                        setSelectedEnrollmentId(Number(e.target.value) || null)
                      }
                      className="rounded-lg border border-gray-300 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                    >
                      {roster.map((s) => (
                        <option key={s.enrollmentId} value={s.enrollmentId}>
                          {s.name} (#{s.studentNumber})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Inline grade form */}
                {gradeTarget && (
                  <GradeForm
                    assignment={gradeTarget.assignment}
                    enrollmentId={gradeTarget.enrollmentId}
                    studentName={gradeTarget.studentName}
                    onSuccess={() => {
                      setGradeTarget(null);
                      refreshGrades();
                    }}
                    onCancel={() => setGradeTarget(null)}
                  />
                )}

                {/* Assignments table */}
                <div className="overflow-x-auto rounded-xl border border-border-subtle bg-bg-surface">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-bg-subtle border-b border-border-subtle">
                        <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
                          {t('assignment')}
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
                          {t('type')}
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-text-muted uppercase tracking-wider">
                          {t('points')}
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-text-muted uppercase tracking-wider">
                          {t('weight')}
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
                          {t('dueDate')}
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
                          {t('actions')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {assignments.map((assignment) => {
                        const isOverdue = assignment.dueDate
                          ? isPast(parseISO(assignment.dueDate))
                          : false;
                        return (
                          <tr
                            key={assignment.assignmentId}
                            className="hover:bg-bg-subtle/50 transition-colors"
                          >
                            <td className="px-4 py-3 font-medium text-text-primary">
                              {assignment.title}
                              {assignment.description && (
                                <p className="text-xs text-text-muted font-normal mt-0.5 truncate max-w-xs">
                                  {assignment.description}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <Badge
                                variant={typeBadgeVariant[assignment.assignmentType]}
                                label={assignment.assignmentType}
                              />
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums text-text-secondary">
                              {assignment.totalPoints}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums text-text-secondary">
                              {assignment.weightPercentage !== undefined
                                ? `${assignment.weightPercentage}%`
                                : '—'}
                            </td>
                            <td className="px-4 py-3">
                              {assignment.dueDate ? (
                                <span
                                  className={
                                    isOverdue
                                      ? 'text-red-600 font-medium'
                                      : 'text-text-secondary'
                                  }
                                >
                                  {format(
                                    parseISO(assignment.dueDate),
                                    'MMM d, yyyy h:mm a'
                                  )}
                                  {isOverdue && (
                                    <span className="ml-1.5 inline-flex items-center rounded-full bg-red-100 px-1.5 py-0.5 text-xs text-red-700">
                                      {t('overdue')}
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="text-text-muted">{t('noDueDate')}</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                disabled={!selectedEnrollmentId || !selectedStudent}
                                onClick={() => {
                                  if (selectedEnrollmentId && selectedStudent) {
                                    setGradeTarget({
                                      assignment,
                                      enrollmentId: selectedEnrollmentId,
                                      studentName: selectedStudent.name,
                                    });
                                  }
                                }}
                                className="rounded-md bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-40 transition-colors"
                              >
                                {t('grade')}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Class grades table */}
          <div className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-semibold text-text-secondary">{t('allGradesForClass')}</h2>
            {gradesLoading ? (
              <div className="flex justify-center py-6">
                <Spinner size="md" />
              </div>
            ) : (
              <GradeTable grades={classGrades} showStudent />
            )}
          </div>
        </>
      )}

      {!selectedClassId && !classesLoading && (
        <EmptyState
          title={t('selectClassToView')}
          description={t('selectClassDescription')}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Student view
// ---------------------------------------------------------------------------

interface StudentEnrollmentSummary {
  enrollmentId: number;
  class: {
    classId: number;
    className: string;
    course: { courseCode: string; courseName: string };
  };
}

function StudentGradesView() {
  const { t } = useTranslation('grades');

  const [enrollments, setEnrollments] = useState<StudentEnrollmentSummary[]>([]);
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(true);
  const [enrollmentsError, setEnrollmentsError] = useState<string | null>(null);

  const [selectedEnrollmentId, setSelectedEnrollmentId] = useState<number | null>(null);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [gradesLoading, setGradesLoading] = useState(false);
  const [gradesError, setGradesError] = useState<string | null>(null);

  useEffect(() => {
    const fetchEnrollments = async () => {
      try {
        const res = await apiClient.get<{ data: StudentEnrollmentSummary[] }>(
          '/api/enrollments/my'
        );
        setEnrollments(res.data.data);
        if (res.data.data[0]) {
          setSelectedEnrollmentId(res.data.data[0].enrollmentId);
        }
      } catch {
        setEnrollmentsError(t('loadEnrollmentsError'));
      } finally {
        setEnrollmentsLoading(false);
      }
    };
    fetchEnrollments();
  }, [t]);

  useEffect(() => {
    if (!selectedEnrollmentId) return;
    const fetchGrades = async () => {
      setGradesLoading(true);
      setGradesError(null);
      try {
        const res = await apiClient.get<{ data: Grade[] }>(
          `/api/grades/enrollment/${selectedEnrollmentId}`
        );
        setGrades(res.data.data);
      } catch {
        setGradesError(t('loadError'));
      } finally {
        setGradesLoading(false);
      }
    };
    fetchGrades();
  }, [selectedEnrollmentId, t]);

  if (enrollmentsLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  if (enrollmentsError) {
    return <Alert variant="error" message={enrollmentsError} />;
  }

  if (!enrollments.length) {
    return (
      <EmptyState
        title={t('noEnrollments')}
        description={t('noEnrollmentsDescription')}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Enrollment tabs */}
      <div className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm space-y-3">
        <h2 className="text-sm font-semibold text-text-secondary">{t('enrolledClasses')}</h2>
        <select
          value={selectedEnrollmentId ?? ''}
          onChange={(e) => setSelectedEnrollmentId(Number(e.target.value) || null)}
          className="w-full max-w-sm rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          {enrollments.map((e) => (
            <option key={e.enrollmentId} value={e.enrollmentId}>
              {e.class.course.courseName} ({e.class.className})
            </option>
          ))}
        </select>
      </div>

      {/* Grades table */}
      <div className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm space-y-4">
        <h2 className="text-sm font-semibold text-text-secondary">{t('title')}</h2>
        {gradesError && <Alert variant="error" message={gradesError} />}
        {gradesLoading ? (
          <div className="flex justify-center py-6">
            <Spinner size="md" />
          </div>
        ) : (
          <GradeTable grades={grades} showStudent={false} />
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function GradesPage() {
  const { t } = useTranslation('grades');
  const user = useAuthStore((s) => s.user);
  const isTeacherOrAdmin = user?.roles?.some((r) =>
    ['Teacher', 'Administrator'].includes(r)
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>
      {isTeacherOrAdmin ? <TeacherGradesView /> : <StudentGradesView />}
    </div>
  );
}
