'use client';

import { useEffect, useState } from 'react';
import apiClient from '@/lib/axios';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';
import { EmptyState } from '@/components/common/EmptyState';

interface AttendanceReportRow {
  studentId: number;
  name: string;
  total: number;
  present: number;
  absent: number;
  excused: number;
  /** Attendance percentage 0-100 */
  percentage: number;
}

interface AttendanceReportProps {
  classId: number;
}

function percentVariant(pct: number): string {
  if (pct >= 90) return 'text-green-700 font-semibold';
  if (pct >= 75) return 'text-yellow-700 font-semibold';
  return 'text-red-700 font-semibold';
}

function percentBg(pct: number): string {
  if (pct >= 90) return 'bg-green-50';
  if (pct >= 75) return 'bg-yellow-50';
  return 'bg-red-50';
}

export function AttendanceReport({ classId }: AttendanceReportProps) {
  const [rows, setRows] = useState<AttendanceReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiClient.get<{ data: AttendanceReportRow[] }>(
          `/api/attendance/reports/class/${classId}`
        );
        setRows(res.data.data);
      } catch {
        setError('Failed to load attendance report. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [classId]);

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Spinner size="md" />
      </div>
    );
  }

  if (error) {
    return <Alert variant="error" message={error} />;
  }

  if (!rows.length) {
    return (
      <EmptyState
        title="No attendance data"
        description="No attendance records have been submitted for this class yet."
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border-subtle bg-bg-surface shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-bg-subtle border-b border-border-subtle">
            <th className="px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              Student
            </th>
            <th className="px-4 py-3 text-right text-xs font-medium text-text-muted uppercase tracking-wider">
              Present
            </th>
            <th className="px-4 py-3 text-right text-xs font-medium text-text-muted uppercase tracking-wider">
              Absent
            </th>
            <th className="px-4 py-3 text-right text-xs font-medium text-text-muted uppercase tracking-wider">
              Late
            </th>
            <th className="px-4 py-3 text-right text-xs font-medium text-text-muted uppercase tracking-wider">
              Excused
            </th>
            <th className="px-4 py-3 text-right text-xs font-medium text-text-muted uppercase tracking-wider">
              Total
            </th>
            <th className="px-4 py-3 text-right text-xs font-medium text-text-muted uppercase tracking-wider">
              %
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {rows.map((row) => (
            <tr
              key={row.studentId}
              className={`transition-colors hover:opacity-90 ${percentBg(row.percentage)}`}
            >
              <td className="px-4 py-3 font-medium text-text-primary">{row.name}</td>
              <td className="px-4 py-3 text-right tabular-nums text-text-secondary">
                {row.present}
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-text-secondary">
                {row.absent}
              </td>
              {/* The API contract includes total/present/absent/excused but not a separate 'late'.
                  late = total - present - absent - excused as a safe derivation. */}
              <td className="px-4 py-3 text-right tabular-nums text-text-secondary">
                {Math.max(0, row.total - row.present - row.absent - row.excused)}
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-text-secondary">
                {row.excused}
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-text-muted">
                {row.total}
              </td>
              <td className={`px-4 py-3 text-right tabular-nums ${percentVariant(row.percentage)}`}>
                {row.percentage}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
