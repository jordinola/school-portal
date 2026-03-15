'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import type { SectionStudent, GradeLevelSection } from '@/types/gradeLevel';

interface Props {
  record: SectionStudent;
  currentSectionId: number;
  otherSections: GradeLevelSection[];
  isAdmin: boolean;
  onReassigned: () => void;
  onUnassigned: () => void;
}

export default function AssignedStudentRow({
  record,
  currentSectionId,
  otherSections,
  isAdmin,
  onReassigned,
  onUnassigned,
}: Props) {
  const [showReassign, setShowReassign] = useState(false);
  const [targetSectionId, setTargetSectionId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { student } = record;

  const handleReassign = async () => {
    if (!targetSectionId) return;
    setIsLoading(true);
    setError(null);
    try {
      await apiClient.put(`/api/sections/${currentSectionId}/students/${student.studentId}`, {
        newSectionId: targetSectionId,
      });
      setShowReassign(false);
      onReassigned();
    } catch (err) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setError(axiosError.response?.data?.error ?? 'Failed to reassign student');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUnassign = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await apiClient.delete(`/api/sections/${currentSectionId}/students/${student.studentId}`);
      onUnassigned();
    } catch (err) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setError(axiosError.response?.data?.error ?? 'Failed to unassign student');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <tr className="hover:bg-bg-subtle transition-colors">
      <td className="px-4 py-2.5 text-sm font-medium text-text-primary">
        {student.user.firstName} {student.user.lastName}
      </td>
      <td className="px-4 py-2.5 text-sm text-text-secondary">{student.studentNumber}</td>
      <td className="px-4 py-2.5 text-sm text-text-secondary">
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
          student.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
        }`}>
          {student.status}
        </span>
      </td>
      {isAdmin && (
        <td className="px-4 py-2.5 text-sm">
          {error && <p className="text-xs text-red-500 mb-1">{error}</p>}
          {showReassign ? (
            <div className="flex items-center gap-2">
              <select
                value={targetSectionId ?? ''}
                onChange={(e) => setTargetSectionId(Number(e.target.value))}
                className="rounded border border-border-subtle bg-bg-surface px-2 py-1 text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">Move to…</option>
                {otherSections.map((s) => (
                  <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleReassign}
                disabled={!targetSectionId || isLoading}
                className="text-xs px-2 py-1 rounded bg-primary text-white hover:bg-primary-hover transition-colors disabled:opacity-50"
              >
                Move
              </button>
              <button
                type="button"
                onClick={() => setShowReassign(false)}
                className="text-xs px-2 py-1 rounded border border-border-subtle text-text-secondary hover:bg-bg-subtle transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {otherSections.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowReassign(true)}
                  disabled={isLoading}
                  className="text-xs text-text-secondary hover:text-primary transition-colors"
                >
                  Reassign
                </button>
              )}
              <button
                type="button"
                onClick={handleUnassign}
                disabled={isLoading}
                className="text-xs text-red-500 hover:text-red-700 transition-colors"
              >
                Remove
              </button>
            </div>
          )}
        </td>
      )}
    </tr>
  );
}
