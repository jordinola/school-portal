'use client';

import { useForm, type Resolver, type UseFormRegisterReturn } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import type { Assignment, GradeFormValues } from '@/types/grade';

interface GradeFormProps {
  /** The assignment being graded */
  assignment: Assignment;
  /** The enrollment ID of the student being graded */
  enrollmentId: number;
  /** Student display name shown in the form header */
  studentName: string;
  /** Called when a grade is successfully submitted */
  onSuccess: () => void;
  /** Called when the user cancels */
  onCancel: () => void;
}

function FormField({
  id,
  label,
  error,
  registration,
  type = 'text',
  hint,
}: {
  id: string;
  label: string;
  error?: string;
  registration: UseFormRegisterReturn;
  type?: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-text-secondary">
        {label}
        {hint && <span className="ml-1 text-xs text-text-muted font-normal">{hint}</span>}
      </label>
      <input
        id={id}
        type={type}
        {...registration}
        className="w-full rounded-lg border border-border px-3 py-2 text-sm bg-bg-surface text-text-primary focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function GradeForm({
  assignment,
  enrollmentId,
  studentName,
  onSuccess,
  onCancel,
}: GradeFormProps) {
  const { t } = useTranslation('grades');
  const { t: tCommon } = useTranslation('common');
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  /** Dynamic schema: pointsEarned must be 0–totalPoints */
  const schema = yup.object({
    pointsEarned: yup
      .number()
      .typeError('Must be a number')
      .min(0, 'Cannot be negative')
      .max(
        assignment.totalPoints,
        `Cannot exceed total points (${assignment.totalPoints})`
      )
      .required('Points earned is required'),
    feedback: yup.string().optional(),
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Pick<GradeFormValues, 'pointsEarned' | 'feedback'>>({
    resolver: yupResolver(schema) as unknown as Resolver<Pick<GradeFormValues, 'pointsEarned' | 'feedback'>>,
    defaultValues: { pointsEarned: 0, feedback: '' },
  });

  const onSubmit = async (values: Pick<GradeFormValues, 'pointsEarned' | 'feedback'>) => {
    setStatus('loading');
    setErrorMessage('');
    try {
      await apiClient.post('/api/grades', {
        enrollmentId,
        assignmentId: assignment.assignmentId,
        pointsEarned: values.pointsEarned,
        feedback: values.feedback || undefined,
      });
      onSuccess();
    } catch (err: unknown) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setErrorMessage(
        axiosError.response?.data?.error ?? t('gradeError')
      );
      setStatus('error');
    }
  };

  return (
    <div className="rounded-xl border border-border bg-bg-surface p-6 shadow-sm space-y-5">
      {/* Header */}
      <div className="space-y-1">
        <h3 className="text-base font-semibold text-text-primary">{t('gradeSubmission')}</h3>
        <p className="text-sm text-text-muted">
          {t('student')} <span className="font-medium text-text-secondary">{studentName}</span>
        </p>
        <div className="mt-2 rounded-lg bg-bg-subtle border border-border-subtle px-4 py-3 text-sm space-y-1">
          <p>
            <span className="text-text-muted">{t('assignment')}:</span>{' '}
            <span className="font-medium text-text-primary">{assignment.title}</span>
          </p>
          <p>
            <span className="text-text-muted">{t('totalPoints')}:</span>{' '}
            <span className="font-medium text-text-primary">{assignment.totalPoints}</span>
          </p>
          {assignment.weightPercentage !== undefined && (
            <p>
              <span className="text-text-muted">{t('weight')}:</span>{' '}
              <span className="font-medium text-text-primary">{assignment.weightPercentage}%</span>
            </p>
          )}
          <p>
            <span className="text-text-muted">{tCommon('type')}:</span>{' '}
            <span className="font-medium text-text-primary">{assignment.assignmentType}</span>
          </p>
        </div>
      </div>

      {status === 'error' && <Alert variant="error" message={errorMessage} />}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField
          id="pointsEarned"
          label={t('pointsEarned')}
          hint={`(0 – ${assignment.totalPoints})`}
          type="number"
          registration={register('pointsEarned', { valueAsNumber: true })}
          error={errors.pointsEarned?.message}
        />

        <div className="flex flex-col gap-1">
          <label htmlFor="feedback" className="text-sm font-medium text-text-secondary">
            {t('feedback')} <span className="text-xs text-text-muted font-normal">({tCommon('optional')})</span>
          </label>
          <textarea
            id="feedback"
            rows={3}
            {...register('feedback')}
            placeholder={t('feedbackOptional')}
            className="w-full rounded-lg border border-border px-3 py-2 text-sm bg-bg-surface text-text-primary focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
          />
          {errors.feedback && (
            <p className="text-xs text-red-600">{errors.feedback.message}</p>
          )}
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={status === 'loading'}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60 transition-colors"
          >
            {status === 'loading' && <Spinner size="sm" />}
            {status === 'loading' ? t('submitting') : t('submitGrade')}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-border px-5 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors"
          >
            {tCommon('cancel')}
          </button>
        </div>
      </form>
    </div>
  );
}
