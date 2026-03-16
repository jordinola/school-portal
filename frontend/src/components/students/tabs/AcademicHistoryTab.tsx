'use client';
import { Badge } from '@/components/common/Badge';
import { Spinner } from '@/components/ui/Spinner';

type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray' | 'purple';

const HISTORY_STATUS_COLORS: Record<string, BadgeVariant> = {
  InProgress: 'blue',
  Promoted: 'green',
  Retained: 'yellow',
  Transferred: 'gray',
  Graduated: 'purple',
};

interface GradeHistoryEntry {
  historyId: number;
  status: string;
  academicYear: { yearName: string };
  section: {
    sectionName: string;
    gradeLevel: {
      levelName: string;
      schoolLevel: { name: string };
    };
    tutor: { user: { firstName: string; lastName: string } } | null;
  } | null;
}

interface Props {
  gradeHistory: GradeHistoryEntry[];
  loading: boolean;
  error: string | null;
}

export function AcademicHistoryTab({ gradeHistory, loading, error }: Props) {
  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error) {
    return <p className="text-center text-red-500 py-8">{error}</p>;
  }

  if (gradeHistory.length === 0) {
    return (
      <p className="text-center text-text-muted py-8">No academic history found.</p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-border-subtle">
        <thead className="bg-bg-subtle">
          <tr>
            {[
              'Academic Year',
              'School Level',
              'Grade Level',
              'Section',
              'Tutor',
              'Status',
            ].map((h) => (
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
          {gradeHistory.map((entry) => {
            const histVariant: BadgeVariant =
              HISTORY_STATUS_COLORS[entry.status] ?? 'gray';
            return (
              <tr
                key={entry.historyId}
                className="hover:bg-bg-subtle transition-colors"
              >
                <td className="px-4 py-3 text-sm text-text-primary">
                  {entry.academicYear.yearName}
                </td>
                <td className="px-4 py-3 text-sm text-text-secondary">
                  {entry.section?.gradeLevel?.schoolLevel?.name ?? '—'}
                </td>
                <td className="px-4 py-3 text-sm text-text-primary">
                  {entry.section?.gradeLevel?.levelName ?? '—'}
                </td>
                <td className="px-4 py-3 text-sm text-text-secondary">
                  {entry.section?.sectionName ?? '—'}
                </td>
                <td className="px-4 py-3 text-sm text-text-secondary">
                  {entry.section?.tutor
                    ? `${entry.section.tutor.user.firstName} ${entry.section.tutor.user.lastName}`
                    : '—'}
                </td>
                <td className="px-4 py-3">
                  <Badge variant={histVariant} label={entry.status} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
