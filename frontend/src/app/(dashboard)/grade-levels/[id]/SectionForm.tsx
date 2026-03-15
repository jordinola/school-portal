'use client';

import { useEffect, useState, useMemo } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import apiClient from '@/lib/axios';
import { Alert } from '@/components/ui/Alert';
import type { GradeLevelSection } from '@/types/gradeLevel';

interface Teacher {
  teacherId: number;
  user: { firstName: string; lastName: string };
}

type FormValues = {
  sectionName: string;
  tutorId?: number | null;
};

interface Props {
  gradeLevelId: number;
  academicYearId: number;
  section?: GradeLevelSection;
  occupiedTutorIds?: number[];
  onSuccess: () => void;
  onClose: () => void;
}

export default function SectionForm({ gradeLevelId, academicYearId, section, occupiedTutorIds, onSuccess, onClose }: Props) {
  const isEdit = !!section;
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      yup.object({
        sectionName: yup.string().required('Section name is required').trim(),
        tutorId: yup.number().nullable().optional(),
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
      sectionName: section?.sectionName ?? '',
      tutorId: section?.tutor?.teacherId ?? null,
    },
  });

  useEffect(() => {
    apiClient
      .get<{ data: Teacher[] }>('/api/teachers')
      .then((res) => setTeachers(res.data.data))
      .catch(() => setErrorMessage('Failed to load teachers'));
  }, []);

  const onSubmit = async (values: FormValues) => {
    setErrorMessage(null);
    try {
      if (isEdit) {
        await apiClient.put(`/api/sections/${section.sectionId}`, {
          sectionName: values.sectionName,
          tutorId: values.tutorId || null,
        });
      } else {
        await apiClient.post('/api/sections', {
          gradeLevelId,
          academicYearId,
          sectionName: values.sectionName,
          tutorId: values.tutorId || undefined,
        });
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
            {isEdit ? 'Edit Section' : 'Add Section'}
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
              Section Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              {...register('sectionName')}
              placeholder="e.g. A, B, Alpha"
              className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {errors.sectionName && <p className="text-xs text-red-500 mt-1">{errors.sectionName.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Tutor (optional)</label>
            <select
              {...register('tutorId', { valueAsNumber: true })}
              className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">No tutor assigned</option>
              {teachers
                .filter((t) => !occupiedTutorIds?.includes(t.teacherId))
                .map((t) => (
                  <option key={t.teacherId} value={t.teacherId}>
                    {t.user.firstName} {t.user.lastName}
                  </option>
                ))}
            </select>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors disabled:opacity-50">
              {isSubmitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Section'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
