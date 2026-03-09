'use client';

import { TeacherClass } from '@/types/teacher';
import { EmptyState } from '@/components/common/EmptyState';

interface TeacherScheduleProps {
  schedule: TeacherClass[];
}

/**
 * Renders a schedule table for a teacher's assigned classes.
 * Each row shows: Days | Start | End | Room | Class | Course.
 */
export function TeacherSchedule({ schedule }: TeacherScheduleProps) {
  if (schedule.length === 0) {
    return (
      <EmptyState
        title="No schedule found"
        description="There are no scheduled classes for this teacher at the moment."
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-border-subtle">
        <thead className="bg-bg-subtle">
          <tr>
            {['Days', 'Start', 'End', 'Room', 'Class', 'Course'].map((h) => (
              <th
                key={h}
                className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {schedule.map((item) => (
            <tr key={item.classId} className="hover:bg-bg-subtle transition-colors">
              <td className="px-4 py-3 text-sm text-text-secondary">
                {item.scheduleDays ?? '—'}
              </td>
              <td className="px-4 py-3 text-sm text-text-secondary">
                {item.startTime ?? '—'}
              </td>
              <td className="px-4 py-3 text-sm text-text-secondary">
                {item.endTime ?? '—'}
              </td>
              <td className="px-4 py-3 text-sm text-text-secondary">
                {item.roomNumber ?? '—'}
              </td>
              <td className="px-4 py-3 text-sm font-medium text-text-primary">
                {item.className}
              </td>
              <td className="px-4 py-3">
                <p className="text-sm font-medium text-text-primary">
                  {item.course.courseName}
                </p>
                <p className="text-xs text-text-muted">{item.course.courseCode}</p>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
