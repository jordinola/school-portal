'use client';

import Link from 'next/link';
import { Teacher } from '@/types/teacher';
import { Badge } from '@/components/common/Badge';

type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray';

const EMPLOYMENT_COLORS: Record<string, BadgeVariant> = {
  FullTime: 'green',
  PartTime: 'blue',
  Contract: 'yellow',
};

const EMPLOYMENT_LABELS: Record<string, string> = {
  FullTime: 'Full-time',
  PartTime: 'Part-time',
  Contract: 'Contract',
};

interface TeacherCardProps {
  teacher: Teacher;
}

export function TeacherCard({ teacher }: TeacherCardProps) {
  const initials =
    `${teacher.user.firstName[0]}${teacher.user.lastName[0]}`.toUpperCase();

  return (
    <Link
      href={`/teachers/${teacher.teacherId}`}
      className="block bg-bg-surface rounded-xl border border-border-subtle shadow-sm hover:shadow-md transition-shadow p-5 space-y-3"
    >
      {/* Avatar + name */}
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0">
          {teacher.user.profilePictureUrl ? (
            <img
              src={teacher.user.profilePictureUrl}
              className="h-12 w-12 rounded-full object-cover"
              alt={`${teacher.user.firstName} ${teacher.user.lastName}`}
            />
          ) : (
            <div className="h-12 w-12 rounded-full bg-indigo-100 text-indigo-700 text-sm font-bold flex items-center justify-center">
              {initials}
            </div>
          )}
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-text-primary truncate">
            {teacher.user.firstName} {teacher.user.lastName}
          </p>
          <p className="text-xs text-text-muted">#{teacher.employeeNumber}</p>
        </div>
      </div>

      {/* Department / specialization */}
      <div className="space-y-0.5">
        {teacher.department && (
          <p className="text-sm text-text-secondary truncate">{teacher.department}</p>
        )}
        {teacher.specialization && (
          <p className="text-xs text-text-muted truncate">
            {teacher.specialization}
          </p>
        )}
      </div>

      {/* Badges */}
      <div className="flex flex-wrap items-center gap-2">
        {teacher.employmentType && (
          <Badge
            variant={EMPLOYMENT_COLORS[teacher.employmentType] ?? 'gray'}
            label={EMPLOYMENT_LABELS[teacher.employmentType] ?? teacher.employmentType}
          />
        )}
        <Badge
          variant={teacher.status === 'Active' ? 'green' : 'gray'}
          label={teacher.status}
        />
      </div>
    </Link>
  );
}
