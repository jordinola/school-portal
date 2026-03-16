'use client';

import { useEffect, useState, useMemo } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import apiClient from '@/lib/axios';
import { Alert } from '@/components/ui/Alert';
import type { GradeLevel } from '@/types/gradeLevel';

interface SchoolLevel {
  schoolLevelId: number;
  name: string;
}

type FormValues = {
  schoolLevelId: number;
  levelNumber: number;
  levelName: string;
};

interface Props {
  gradeLevel?: GradeLevel;
  onSuccess: () => void;
  onClose: () => void;
}

export default function GradeLevelForm({ gradeLevel, onSuccess, onClose }: Props) {
  const isEdit = !!gradeLevel;
  const [schoolLevels, setSchoolLevels] = useState<SchoolLevel[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      yup.object({
        schoolLevelId: yup.number().required('School level is required').positive(),
        levelNumber: yup.number().required('Level number is required').positive().integer(),
        levelName: yup.string().required('Level name is required').trim(),
      }),
    []
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      schoolLevelId: gradeLevel?.schoolLevel.schoolLevelId ?? undefined,
      levelNumber: gradeLevel?.levelNumber ?? undefined,
      levelName: gradeLevel?.levelName ?? '',
    },
  });

  useEffect(() => {
    if (isEdit) return;
    apiClient
      .get<{ data: SchoolLevel[] }>('/api/school-levels')
      .then((res) => setSchoolLevels(res.data.data))
      .catch(() => setErrorMessage('Failed to load school levels'));
  }, [isEdit]);

  const onSubmit = async (values: FormValues) => {
    setErrorMessage(null);
    try {
      if (isEdit) {
        await apiClient.put(`/api/grade-levels/${gradeLevel.gradeLevelId}`, values);
      } else {
        await apiClient.post('/api/grade-levels', values);
      }
      onSuccess();
    } catch (err) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setErrorMessage(axiosError.response?.data?.error ?? 'An error occurred. Please try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-bg-surface rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">
            {isEdit ? 'Edit Grade Level' : 'Add Grade Level'}
          </h2>
          <button type="button" onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors" aria-label="Close">
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="px-6 py-5 space-y-4">
          {errorMessage && <Alert variant="error" message={errorMessage} />}

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">
              School Level {!isEdit && <span className="text-red-500">*</span>}
            </label>
            {isEdit ? (
              <>
                <input type="hidden" {...register('schoolLevelId', { valueAsNumber: true })} />
                <p className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm text-text-secondary">
                  {gradeLevel.schoolLevel.name}
                </p>
              </>
            ) : (
              <>
                <select
                  {...register('schoolLevelId', { valueAsNumber: true })}
                  className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Select school level</option>
                  {schoolLevels.map((sl) => (
                    <option key={sl.schoolLevelId} value={sl.schoolLevelId}>{sl.name}</option>
                  ))}
                </select>
                {errors.schoolLevelId && <p className="text-xs text-red-500 mt-1">{errors.schoolLevelId.message}</p>}
              </>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">
              Level Number <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              {...register('levelNumber', { valueAsNumber: true })}
              placeholder="e.g. 1"
              className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {errors.levelNumber && <p className="text-xs text-red-500 mt-1">{errors.levelNumber.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">
              Level Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              {...register('levelName')}
              placeholder="e.g. 1st Grade"
              className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {errors.levelName && <p className="text-xs text-red-500 mt-1">{errors.levelName.message}</p>}
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors disabled:opacity-50">
              {isSubmitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
