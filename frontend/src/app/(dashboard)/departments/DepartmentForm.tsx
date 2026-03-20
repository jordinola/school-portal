'use client';

import { useForm, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import type { Department } from '@/types/department';

export interface SchoolLevel { schoolLevelId: number; name: string; type: string }
export interface Teacher { teacherId: number; user: { firstName: string; lastName: string } }

interface FormValues {
  departmentName: string;
  description?: string;
  schoolLevelIds: number[];
  departmentHead?: number;
}

const schema = yup.object({
  departmentName: yup.string().required('Department name is required'),
  description: yup.string().optional(),
  schoolLevelIds: yup.array().of(yup.number().required()).default([]),
  departmentHead: yup.number().optional(),
});

interface Props {
  department?: Department;
  schoolLevels: SchoolLevel[];
  teachers: Teacher[];
  onSuccess: () => void;
  onClose: () => void;
}

export default function DepartmentForm({ department, schoolLevels, teachers, onSuccess, onClose }: Props) {
  const { t } = useTranslation('departments');
  const isEdit = !!department;
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      departmentName: department?.departmentName ?? '',
      description: department?.description ?? '',
      schoolLevelIds: department?.schoolLevels.map((sl) => sl.schoolLevelId) ?? [],
      departmentHead: department?.head?.teacherId,
    },
  });

  const selectedIds = watch('schoolLevelIds');

  const toggleSchoolLevel = (id: number) => {
    if (selectedIds.includes(id)) {
      setValue('schoolLevelIds', selectedIds.filter((v) => v !== id));
    } else {
      setValue('schoolLevelIds', [...selectedIds, id]);
    }
  };

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    try {
      if (isEdit) {
        await apiClient.put(`/api/departments/${department!.departmentId}`, values);
      } else {
        await apiClient.post('/api/departments', values);
      }
      onSuccess();
    } catch {
      setSubmitError(t('saveError'));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-bg-surface rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">
            {isEdit ? t('editDepartment') : t('addDepartment')}
          </h2>
          <button type="button" onClick={onClose} className="text-text-secondary hover:text-text-primary">✕</button>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="px-6 py-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">{t('departmentName')}</label>
            <input
              {...register('departmentName')}
              className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {errors.departmentName && <p className="mt-1 text-xs text-red-500">{errors.departmentName.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">{t('description')}</label>
            <textarea
              {...register('description')}
              rows={3}
              className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-2">{t('schoolLevel')}</label>
            <div className="flex flex-wrap gap-2">
              {schoolLevels.map((sl) => {
                const checked = selectedIds.includes(sl.schoolLevelId);
                return (
                  <label
                    key={sl.schoolLevelId}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer transition-colors ${
                      checked
                        ? 'border-primary bg-primary/5'
                        : 'border-border-subtle bg-bg-subtle'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSchoolLevel(sl.schoolLevelId)}
                      className="accent-primary"
                    />
                    <span className="text-sm text-text-primary">{sl.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">{t('head')}</label>
            <select
              {...register('departmentHead', { setValueAs: (v) => v === '' ? undefined : Number(v) })}
              defaultValue={department?.head?.teacherId ?? ''}
              className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">— {t('noHead')} —</option>
              {teachers.map((tc) => (
                <option key={tc.teacherId} value={tc.teacherId}>
                  {tc.user.firstName} {tc.user.lastName}
                </option>
              ))}
            </select>
          </div>

          {submitError && <p className="text-sm text-red-500">{submitError}</p>}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-bg-subtle transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50 transition-colors"
            >
              {isEdit ? t('saveChanges') : t('addDepartment')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
