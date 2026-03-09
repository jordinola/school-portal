'use client';

import Link from 'next/link';
import { Student } from '@/types/student';
import { Badge } from '@/components/common/Badge';

type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray';

const STATUS_BADGE: Record<Student['status'], { variant: BadgeVariant; label: string }> = {
  Active: { variant: 'green', label: 'Active' },
  Graduated: { variant: 'blue', label: 'Graduated' },
  Transferred: { variant: 'yellow', label: 'Transferred' },
  Dropped: { variant: 'red', label: 'Dropped' },
};

function Avatar({ name, url }: { name: string; url?: string | null }) {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  if (url) {
    return (
      <img
        src={url}
        className="h-8 w-8 rounded-full object-cover"
        alt={name}
      />
    );
  }

  return (
    <div className="h-8 w-8 rounded-full bg-blue-100 text-blue-700 text-xs font-medium flex items-center justify-center flex-shrink-0">
      {initials}
    </div>
  );
}

/** Skeleton row for loading state */
export function StudentTableSkeleton() {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <table className="min-w-full divide-y divide-gray-100">
        <thead className="bg-gray-50">
          <tr>
            {['Student', 'Student #', 'Grade', 'Section', 'Status', ''].map((h) => (
              <th
                key={h}
                className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {Array.from({ length: 5 }).map((_, i) => (
            <tr key={i} className="animate-pulse">
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-gray-200" />
                  <div className="space-y-1">
                    <div className="h-3 bg-gray-200 rounded w-28" />
                    <div className="h-3 bg-gray-200 rounded w-36" />
                  </div>
                </div>
              </td>
              <td className="px-4 py-3"><div className="h-3 bg-gray-200 rounded w-20" /></td>
              <td className="px-4 py-3"><div className="h-3 bg-gray-200 rounded w-16" /></td>
              <td className="px-4 py-3"><div className="h-3 bg-gray-200 rounded w-12" /></td>
              <td className="px-4 py-3"><div className="h-5 bg-gray-200 rounded-full w-16" /></td>
              <td className="px-4 py-3"><div className="h-7 bg-gray-200 rounded-lg w-14" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface StudentTableProps {
  students: Student[];
}

export function StudentTable({ students }: StudentTableProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-100">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Student
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Student #
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Grade
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Section
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Status
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {students.map((student) => {
            const fullName = `${student.user.firstName} ${student.user.lastName}`;
            const statusMeta = STATUS_BADGE[student.status] ?? { variant: 'gray' as BadgeVariant, label: student.status };

            return (
              <tr
                key={student.studentId}
                className="hover:bg-gray-50 transition-colors"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar
                      name={fullName}
                      url={student.user.profilePictureUrl}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {fullName}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {student.user.email}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-gray-700">
                  {student.studentNumber}
                </td>
                <td className="px-4 py-3 text-sm text-gray-700">
                  {student.currentGradeLevel ?? '—'}
                </td>
                <td className="px-4 py-3 text-sm text-gray-700">
                  {student.section ?? '—'}
                </td>
                <td className="px-4 py-3">
                  <Badge variant={statusMeta.variant} label={statusMeta.label} />
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/students/${student.studentId}`}
                    className="inline-flex items-center rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    View
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
