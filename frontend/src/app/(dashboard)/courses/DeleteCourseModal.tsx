'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import type { Course } from '@/types/course';

interface Props {
  course: Pick<Course, 'courseId' | 'courseName'>;
  onSuccess: () => void;
  onClose: () => void;
}

export default function DeleteCourseModal({ course, onSuccess, onClose }: Props) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await apiClient.delete(`/api/courses/${course.courseId}`);
      onSuccess();
    } catch {
      setError('Failed to delete course.');
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm bg-bg-surface rounded-xl shadow-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-text-primary">Delete Course</h2>
        <p className="text-sm text-text-secondary">
          Are you sure you want to delete <strong>{course.courseName}</strong>?
        </p>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-bg-subtle transition-colors">
            Cancel
          </button>
          <button type="button" onClick={handleDelete} disabled={isDeleting} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50 transition-colors">
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
