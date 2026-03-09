'use client';

import { useCallback, useEffect, useState } from 'react';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import type { Enrollment } from '@/types/enrollment';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';

interface ClassRosterProps {
  classId: number;
}

/** Derive the initials (up to 2 characters) from a full name. */
function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0] ?? '')
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

/** Map enrollment status to a Badge variant. */
function statusVariant(
  status: Enrollment['status'],
): 'green' | 'blue' | 'yellow' | 'gray' | 'red' {
  switch (status) {
    case 'Enrolled':
      return 'blue';
    case 'Completed':
      return 'green';
    case 'Dropped':
      return 'gray';
    default:
      return 'gray';
  }
}

/**
 * ClassRoster — fetches and displays the enrolled students for a given classId.
 * Administrators and Teachers may drop students inline.
 */
export function ClassRoster({ classId }: ClassRosterProps) {
  const user = useAuthStore((s) => s.user);
  const canDrop = user?.roles?.some((r) => ['Administrator', 'Teacher'].includes(r)) ?? false;

  const [roster, setRoster] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dropping, setDropping] = useState<number | null>(null);

  const fetchRoster = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{ data: Enrollment[] }>(
        `/api/enrollments/class/${classId}`,
      );
      setRoster(res.data.data);
    } catch {
      setError('Failed to load roster. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    fetchRoster();
  }, [fetchRoster]);

  const handleDrop = async (enrollmentId: number, studentName: string) => {
    if (!confirm(`Drop ${studentName} from this class?`)) return;

    setDropping(enrollmentId);
    setError(null);
    try {
      await apiClient.put(`/api/enrollments/${enrollmentId}/drop`);
      await fetchRoster();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } } };
      setError(err.response?.data?.error ?? 'Failed to drop student. Please try again.');
    } finally {
      setDropping(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Spinner size="md" />
      </div>
    );
  }

  if (error) {
    return <Alert variant="error" message={error} />;
  }

  if (roster.length === 0) {
    return <EmptyState title="No enrolled students" description="No students are currently enrolled in this class." />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border-subtle bg-bg-subtle">
            {(['Student', 'Student #', 'Email', 'Enrolled On', 'Status'] as const).map((h) => (
              <th
                key={h}
                className="px-4 py-2 text-left text-xs font-medium uppercase tracking-wider text-text-muted"
              >
                {h}
              </th>
            ))}
            {canDrop && (
              <th className="px-4 py-2 text-left text-xs font-medium uppercase tracking-wider text-text-muted">
                Actions
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {roster.map((enrollment) => {
            const studentName = enrollment.student
              ? `${enrollment.student.user.firstName} ${enrollment.student.user.lastName}`
              : '—';
            const initials = studentName !== '—' ? getInitials(studentName) : '?';

            return (
              <tr
                key={enrollment.enrollmentId}
                className="border-b border-border-subtle transition-colors hover:bg-bg-subtle"
              >
                {/* Student name + avatar */}
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="relative h-7 w-7 flex-shrink-0 overflow-hidden rounded-full bg-primary-subtle">
                      {enrollment.student?.user.profilePictureUrl ? (
                        // eslint-disable-next-line @next/next-eslint/no-img-element
                        <img
                          src={enrollment.student.user.profilePictureUrl}
                          alt=""
                          className="h-7 w-7 rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-xs font-medium text-primary-text">
                          {initials}
                        </span>
                      )}
                    </div>
                    <span className="font-medium text-text-primary">{studentName}</span>
                  </div>
                </td>

                {/* Student number */}
                <td className="px-4 py-3 text-text-muted">
                  {enrollment.student?.studentNumber ?? '—'}
                </td>

                {/* Email */}
                <td className="px-4 py-3 text-text-muted">
                  {enrollment.student?.user.email ?? '—'}
                </td>

                {/* Enrolled date */}
                <td className="px-4 py-3 text-text-muted">
                  {new Date(enrollment.enrollmentDate).toLocaleDateString()}
                </td>

                {/* Status badge */}
                <td className="px-4 py-3">
                  <Badge variant={statusVariant(enrollment.status)} label={enrollment.status} />
                </td>

                {/* Drop action — admin/teacher only */}
                {canDrop && (
                  <td className="px-4 py-3">
                    {enrollment.status !== 'Dropped' ? (
                      <button
                        type="button"
                        onClick={() => handleDrop(enrollment.enrollmentId, studentName)}
                        disabled={dropping === enrollment.enrollmentId}
                        className="text-xs font-medium text-red-600 transition-colors hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {dropping === enrollment.enrollmentId ? 'Dropping…' : 'Drop'}
                      </button>
                    ) : (
                      <span className="text-xs text-text-muted">Dropped</span>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
