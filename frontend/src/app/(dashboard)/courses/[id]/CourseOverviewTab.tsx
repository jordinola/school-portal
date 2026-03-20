import type { Course } from '@/types/course';

interface Props { course: Course }

export default function CourseOverviewTab({ course }: Props) {
  const deptName = typeof course.department === 'object' && course.department !== null
    ? course.department.departmentName
    : (course.department as string | undefined) ?? '—';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <InfoTile label="Code" value={course.courseCode} />
        <InfoTile label="Credits" value={course.credits !== undefined ? String(course.credits) : '—'} />
        <InfoTile label="Mandatory" value={course.isMandatory ? 'Yes' : 'No'} />
        <InfoTile label="Status" value={course.status} />
      </div>
      {course.description && (
        <div className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted mb-2">Description</p>
          <p className="text-sm text-text-secondary leading-relaxed">{course.description}</p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <InfoTile label="Department" value={deptName} />
        <InfoTile
          label="School Levels"
          value={course.schoolLevels.length > 0 ? course.schoolLevels.map((sl) => sl.name).join(', ') : '—'}
        />
      </div>
    </div>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border-subtle bg-bg-surface p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-text-muted">{label}</p>
      <p className="mt-1 text-lg font-semibold text-text-primary">{value}</p>
    </div>
  );
}
