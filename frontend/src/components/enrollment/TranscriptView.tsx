import type { TranscriptEntry } from '@/types/enrollment';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';

interface TranscriptViewProps {
  entries: TranscriptEntry[];
}

type BadgeVariant = 'green' | 'blue' | 'yellow' | 'red' | 'gray';

/** Map a letter grade to a semantic Badge colour. */
function gradeVariant(grade: string | null): BadgeVariant {
  if (!grade) return 'gray';
  if (grade.startsWith('A')) return 'green';
  if (grade.startsWith('B')) return 'blue';
  if (grade.startsWith('C')) return 'yellow';
  return 'red';
}

/** Map an enrollment status to a Badge colour. */
function statusVariant(status: string): BadgeVariant {
  switch (status) {
    case 'Completed':
      return 'green';
    case 'Enrolled':
      return 'blue';
    case 'Dropped':
      return 'gray';
    default:
      return 'gray';
  }
}

/**
 * TranscriptView — renders a full academic transcript table for a student.
 * Accepts an array of TranscriptEntry objects (from GET /api/enrollments/transcript/:studentId).
 */
export function TranscriptView({ entries }: TranscriptViewProps) {
  if (entries.length === 0) {
    return (
      <EmptyState
        title="No transcript data"
        description="No completed courses yet."
      />
    );
  }

  const totalCredits = entries.reduce(
    (sum, entry) => sum + (entry.class.course.credits ?? 0),
    0,
  );

  const completedEntries = entries.filter((e) => e.status === 'Completed' && e.finalPercentage !== null);
  const gpa =
    completedEntries.length > 0
      ? (
          completedEntries.reduce((sum, e) => sum + (e.finalPercentage ?? 0), 0) /
          completedEntries.length /
          10
        ).toFixed(2)
      : null;

  return (
    <div className="space-y-4">
      {/* Summary row */}
      {gpa && (
        <div className="flex flex-wrap gap-4 rounded-lg border border-border-subtle bg-bg-subtle px-4 py-3 text-sm">
          <span className="text-text-muted">
            GPA:{' '}
            <span className="font-semibold text-text-primary">{gpa}</span>
          </span>
          <span className="text-text-muted">
            Total credits:{' '}
            <span className="font-semibold text-text-primary">{totalCredits}</span>
          </span>
          <span className="text-text-muted">
            Courses:{' '}
            <span className="font-semibold text-text-primary">{entries.length}</span>
          </span>
        </div>
      )}

      {/* Transcript table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border-subtle bg-bg-subtle">
              {(['Course', 'Class', 'Term', 'Credits', 'Grade', 'Score', 'Status'] as const).map(
                (heading) => (
                  <th
                    key={heading}
                    className="px-4 py-2 text-left text-xs font-medium uppercase tracking-wider text-text-muted"
                  >
                    {heading}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr
                key={entry.enrollmentId}
                className="border-b border-border-subtle transition-colors hover:bg-bg-subtle"
              >
                {/* Course */}
                <td className="px-4 py-3">
                  <p className="font-medium text-text-primary">{entry.class.course.courseName}</p>
                  <p className="text-xs text-text-muted">{entry.class.course.courseCode}</p>
                </td>

                {/* Class name */}
                <td className="px-4 py-3 text-text-secondary">{entry.class.className}</td>

                {/* Term */}
                <td className="px-4 py-3 text-text-muted">{entry.class.academicYear.yearName}</td>

                {/* Credits */}
                <td className="px-4 py-3 text-text-secondary">
                  {entry.class.course.credits ?? '—'}
                </td>

                {/* Letter grade */}
                <td className="px-4 py-3">
                  {entry.finalGrade ? (
                    <Badge variant={gradeVariant(entry.finalGrade)} label={entry.finalGrade} />
                  ) : (
                    <span className="text-text-muted">—</span>
                  )}
                </td>

                {/* Percentage score */}
                <td className="px-4 py-3 text-text-secondary">
                  {entry.finalPercentage !== null ? `${entry.finalPercentage}%` : '—'}
                </td>

                {/* Enrollment status */}
                <td className="px-4 py-3">
                  <Badge variant={statusVariant(entry.status)} label={entry.status} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-border bg-bg-subtle">
              <td colSpan={3} className="px-4 py-2 text-sm font-medium text-text-secondary">
                Total
              </td>
              <td className="px-4 py-2 text-sm font-semibold text-text-primary">{totalCredits}</td>
              <td colSpan={3} />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
