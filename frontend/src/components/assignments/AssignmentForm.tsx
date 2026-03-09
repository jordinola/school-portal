'use client';

import { useForm, type Resolver, type UseFormRegisterReturn } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import type { AssignmentFormValues, AssignmentType } from '@/types/grade';

interface AssignmentFormProps {
  classId: number;
  /** Called after the assignment is created successfully */
  onSuccess: () => void;
  /** Called when the user cancels */
  onCancel: () => void;
}

const ASSIGNMENT_TYPES: AssignmentType[] = [
  'Homework',
  'Quiz',
  'Exam',
  'Project',
  'Presentation',
  'Other',
];

const schema = yup.object({
  title: yup.string().required('Title is required').trim(),
  description: yup.string().optional(),
  assignmentType: yup
    .mixed<AssignmentType>()
    .oneOf(ASSIGNMENT_TYPES, 'Select a valid type')
    .required('Assignment type is required'),
  totalPoints: yup
    .number()
    .typeError('Must be a number')
    .positive('Must be greater than 0')
    .required('Total points is required'),
  weightPercentage: yup
    .number()
    .typeError('Must be a number')
    .min(0, 'Cannot be negative')
    .max(100, 'Cannot exceed 100')
    .optional()
    .nullable()
    .transform((v) => (isNaN(v) ? undefined : v)),
  dueDate: yup.string().optional(),
});

function FormField({
  id,
  label,
  error,
  registration,
  type = 'text',
  required,
}: {
  id: string;
  label: string;
  error?: string;
  registration: UseFormRegisterReturn;
  type?: string;
  required?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-text-secondary">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      <input
        id={id}
        type={type}
        {...registration}
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function AssignmentForm({ classId, onSuccess, onCancel }: AssignmentFormProps) {
  const { t } = useTranslation('grades');
  const { t: tCommon } = useTranslation('common');
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AssignmentFormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<AssignmentFormValues>,
    defaultValues: {
      title: '',
      description: '',
      assignmentType: 'Homework',
      totalPoints: 100,
      weightPercentage: undefined,
      dueDate: '',
    },
  });

  const onSubmit = async (values: AssignmentFormValues) => {
    setStatus('loading');
    setErrorMessage('');
    try {
      await apiClient.post(`/api/classes/${classId}/assignments`, {
        title: values.title,
        description: values.description || undefined,
        assignmentType: values.assignmentType,
        totalPoints: values.totalPoints,
        weightPercentage: values.weightPercentage ?? undefined,
        dueDate: values.dueDate || undefined,
      });
      onSuccess();
    } catch (err: unknown) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setErrorMessage(
        axiosError.response?.data?.error ?? t('assignmentError')
      );
      setStatus('error');
    }
  };

  return (
    <div className="rounded-xl border border-border bg-bg-surface p-6 shadow-sm space-y-5">
      <h3 className="text-base font-semibold text-text-primary">{t('newAssignment')}</h3>

      {status === 'error' && <Alert variant="error" message={errorMessage} />}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField
          id="title"
          label={tCommon('title')}
          required
          registration={register('title')}
          error={errors.title?.message}
        />

        {/* Description */}
        <div className="flex flex-col gap-1">
          <label htmlFor="description" className="text-sm font-medium text-text-secondary">
            {tCommon('description')}
          </label>
          <textarea
            id="description"
            rows={3}
            {...register('description')}
            placeholder={tCommon('description')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
          />
        </div>

        {/* Assignment type select */}
        <div className="flex flex-col gap-1">
          <label htmlFor="assignmentType" className="text-sm font-medium text-text-secondary">
            {t('assignmentType')} <span className="text-red-500">*</span>
          </label>
          <select
            id="assignmentType"
            {...register('assignmentType')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            {ASSIGNMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`types.${type}`)}
              </option>
            ))}
          </select>
          {errors.assignmentType && (
            <p className="text-xs text-red-600">{errors.assignmentType.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            id="totalPoints"
            label={t('totalPoints')}
            required
            type="number"
            registration={register('totalPoints', { valueAsNumber: true })}
            error={errors.totalPoints?.message}
          />
          <FormField
            id="weightPercentage"
            label={t('weight')}
            type="number"
            registration={register('weightPercentage', { valueAsNumber: true })}
            error={errors.weightPercentage?.message}
          />
        </div>

        <FormField
          id="dueDate"
          label={t('dueDate')}
          type="datetime-local"
          registration={register('dueDate')}
          error={errors.dueDate?.message}
        />

        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={status === 'loading'}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60 transition-colors"
          >
            {status === 'loading' && <Spinner size="sm" />}
            {status === 'loading' ? t('creating') : t('createAssignment')}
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
