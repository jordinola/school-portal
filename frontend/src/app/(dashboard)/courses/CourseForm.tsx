'use client';

import { useForm, Controller, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import type { Course } from '@/types/course';

export interface Department {
  departmentId: number;
  departmentName: string;
  schoolLevels: { schoolLevelId: number; name: string; type: string }[];
}

interface FormValues {
  courseCode: string;
  courseName: string;
  description?: string;
  credits?: number;
  isMandatory: boolean;
  status: 'Active' | 'Inactive';
  schoolLevelIds: number[];
  departmentId?: number;
}

const schema = yup.object({
  courseCode: yup.string().required('Course code is required'),
  courseName: yup.string().required('Course name is required'),
  description: yup.string().optional(),
  credits: yup.number().min(0).optional(),
  isMandatory: yup.boolean().required(),
  status: yup.string().oneOf(['Active', 'Inactive']).required(),
  schoolLevelIds: yup.array().of(yup.number().required()).default([]),
  departmentId: yup.number().optional(),
});

interface Props {
  course?: Pick<Course, 'courseId' | 'courseCode' | 'courseName' | 'description' | 'credits' | 'isMandatory' | 'status' | 'schoolLevels' | 'departmentId'>;
  defaultDepartmentId?: number;
  departments: Department[];
  onSuccess: () => void;
  onCancel: () => void;
}

export default function CourseForm({ course, defaultDepartmentId, departments, onSuccess, onCancel }: Props) {
  const { t } = useTranslation('courses');
  const isEdit = !!course;
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { register, handleSubmit, control, watch, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      courseCode: course?.courseCode ?? '',
      courseName: course?.courseName ?? '',
      description: course?.description ?? '',
      credits: course?.credits,
      isMandatory: course?.isMandatory ?? false,
      status: course?.status ?? 'Active',
      schoolLevelIds: course?.schoolLevels.map((sl) => sl.schoolLevelId) ?? [],
      departmentId: course?.departmentId ?? defaultDepartmentId,
    },
  });

  const selectedDeptId = watch('departmentId');
  const selectedSchoolLevelIds = watch('schoolLevelIds');

  const selectedDept = departments.find((d) => d.departmentId === selectedDeptId);
  const availableSchoolLevels = selectedDept?.schoolLevels ?? [];

  const toggleSchoolLevel = (id: number) => {
    if (selectedSchoolLevelIds.includes(id)) {
      setValue('schoolLevelIds', selectedSchoolLevelIds.filter((v) => v !== id));
    } else {
      setValue('schoolLevelIds', [...selectedSchoolLevelIds, id]);
    }
  };

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    try {
      if (isEdit) {
        await apiClient.put(`/api/courses/${course!.courseId}`, values);
      } else {
        await apiClient.post('/api/courses', values);
      }
      onSuccess();
    } catch {
      setSubmitError(t('saveError'));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">{t('courseCode')}</label>
          <input {...register('courseCode')} className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
          {errors.courseCode && <p className="mt-1 text-xs text-red-500">{errors.courseCode.message}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">{t('courseName')}</label>
          <input {...register('courseName')} className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
          {errors.courseName && <p className="mt-1 text-xs text-red-500">{errors.courseName.message}</p>}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">{t('description')}</label>
        <textarea {...register('description')} rows={3} className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none" />
      </div>

      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">{t('department')}</label>
        <Controller
          name="departmentId"
          control={control}
          render={({ field }) => (
            <select
              value={field.value ?? ''}
              onChange={(e) => {
                field.onChange(e.target.value === '' ? undefined : Number(e.target.value));
                setValue('schoolLevelIds', []); // clear school levels on dept change
              }}
              className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">— None —</option>
              {departments.map((d) => (
                <option key={d.departmentId} value={d.departmentId}>{d.departmentName}</option>
              ))}
            </select>
          )}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-text-primary mb-2">{t('schoolLevel')}</label>
        {!selectedDeptId ? (
          <div className="rounded-lg border border-border-subtle bg-bg-subtle px-3 py-3 text-sm text-text-muted text-center opacity-60">
            Select a department first
          </div>
        ) : availableSchoolLevels.length === 0 ? (
          <div className="rounded-lg border border-border-subtle bg-bg-subtle px-3 py-3 text-sm text-text-muted text-center">
            No school levels assigned to this department
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {availableSchoolLevels.map((sl) => {
              const checked = selectedSchoolLevelIds.includes(sl.schoolLevelId);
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
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">{t('credits')}</label>
          <input
            {...register('credits', { setValueAs: (v) => v === '' ? undefined : Number(v) })}
            type="number" min="0"
            className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">{t('status')}</label>
          <select {...register('status')} className="w-full rounded-lg border border-border-subtle bg-bg-subtle px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input {...register('isMandatory')} type="checkbox" id="isMandatory" className="rounded" />
        <label htmlFor="isMandatory" className="text-sm text-text-primary">{t('mandatory')}</label>
      </div>

      {submitError && <p className="text-sm text-red-500">{submitError}</p>}

      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onCancel} className="rounded-lg border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-bg-subtle transition-colors">
          {t('cancel')}
        </button>
        <button type="submit" disabled={isSubmitting} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50 transition-colors">
          {isEdit ? t('saveChanges') : t('addCourse')}
        </button>
      </div>
    </form>
  );
}
