'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import apiClient from '@/lib/axios';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';

interface EnrollmentFormProps {
  /** Called after a successful enrollment so the parent can refresh related data. */
  onSuccess?: () => void;
}

interface FormData {
  studentId: string;
  classId: string;
}

/**
 * EnrollmentForm — allows admins and teachers to enroll a student in a class
 * by providing a student ID and a class ID.
 */
export function EnrollmentForm({ onSuccess }: EnrollmentFormProps) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting, errors },
  } = useForm<FormData>();

  const onSubmit = async (data: FormData) => {
    setError(null);
    setSuccess(false);

    try {
      await apiClient.post('/api/enrollments', {
        studentId: Number(data.studentId),
        classId: Number(data.classId),
      });

      setSuccess(true);
      reset();
      onSuccess?.();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } } };
      setError(err.response?.data?.error ?? 'Enrollment failed. Please try again.');
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {/* Feedback banners */}
      {error && <Alert variant="error" message={error} />}
      {success && <Alert variant="success" message="Student enrolled successfully." />}

      {/* Student ID field */}
      <div>
        <label htmlFor="enrollment-student-id" className="block text-sm font-medium text-text-secondary mb-1">
          Student ID
        </label>
        <input
          id="enrollment-student-id"
          type="number"
          min={1}
          {...register('studentId', {
            required: 'Student ID is required',
            min: { value: 1, message: 'Student ID must be a positive number' },
          })}
          className="w-full rounded-lg border border-border px-3 py-2 text-sm transition-colors focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:cursor-not-allowed disabled:bg-bg-subtle"
          placeholder="Enter student ID"
          disabled={isSubmitting}
        />
        {errors.studentId && (
          <p className="mt-1 text-xs text-red-600">{errors.studentId.message}</p>
        )}
      </div>

      {/* Class ID field */}
      <div>
        <label htmlFor="enrollment-class-id" className="block text-sm font-medium text-text-secondary mb-1">
          Class ID
        </label>
        <input
          id="enrollment-class-id"
          type="number"
          min={1}
          {...register('classId', {
            required: 'Class ID is required',
            min: { value: 1, message: 'Class ID must be a positive number' },
          })}
          className="w-full rounded-lg border border-border px-3 py-2 text-sm transition-colors focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:cursor-not-allowed disabled:bg-bg-subtle"
          placeholder="Enter class ID"
          disabled={isSubmitting}
        />
        {errors.classId && (
          <p className="mt-1 text-xs text-red-600">{errors.classId.message}</p>
        )}
      </div>

      {/* Submit button */}
      <button
        type="submit"
        disabled={isSubmitting}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting && <Spinner size="sm" />}
        {isSubmitting ? 'Enrolling…' : 'Enroll Student'}
      </button>
    </form>
  );
}
