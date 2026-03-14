'use client';

import { useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import apiClient from '@/lib/axios';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';

interface SchoolLevel {
  schoolLevelId: number;
  name: string;
  type?: string;
}

interface Department {
  departmentId: number;
  departmentName: string;
  schoolLevelId?: number | null;
}

const schema = yup.object({
  courseCode: yup.string().required('Course code is required'),
  courseName: yup.string().required('Course name is required'),
  description: yup.string().optional(),
  credits: yup
    .number()
    .typeError('Credits must be a number')
    .min(0)
    .optional()
    .nullable(),
  schoolLevelId: yup.number().nullable().optional(),
  departmentId: yup.number().nullable().optional(),
  isMandatory: yup.boolean().optional(),
  status: yup.string().oneOf(['Active', 'Inactive']).optional(),
});

type CourseFormValues = {
  courseCode: string;
  courseName: string;
  description?: string;
  credits?: number | null;
  schoolLevelId?: number | null;
  departmentId?: number | null;
  isMandatory?: boolean;
  status?: 'Active' | 'Inactive';
};

interface CourseFormProps {
  /** When provided the form acts as an edit form, otherwise it creates a new course */
  courseId?: number;
  /** Initial values used when editing */
  defaultValues?: Partial<CourseFormValues>;
  onSuccess: () => void;
  onCancel: () => void;
}

export function CourseForm({ courseId, defaultValues, onSuccess, onCancel }: CourseFormProps) {
  const isEdit = courseId !== undefined;

  const [schoolLevels, setSchoolLevels] = useState<SchoolLevel[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    apiClient
      .get<{ data: SchoolLevel[] }>('/api/school-levels')
      .then((r) => setSchoolLevels(r.data.data))
      .catch(() => {/* non-critical */});

    apiClient
      .get<{ data: Department[] }>('/api/departments')
      .then((r) => setDepartments(r.data.data))
      .catch(() => {/* non-critical */});
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CourseFormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<CourseFormValues>,
    defaultValues: {
      courseCode: '',
      courseName: '',
      description: '',
      credits: null,
      schoolLevelId: null,
      departmentId: null,
      isMandatory: false,
      status: 'Active',
      ...defaultValues,
    },
  });

  const selectedSchoolLevelId = watch('schoolLevelId');

  // Filter departments by selected school level when one is chosen
  const filteredDepartments =
    selectedSchoolLevelId != null && selectedSchoolLevelId !== 0
      ? departments.filter(
          (d) => d.schoolLevelId == null || d.schoolLevelId === Number(selectedSchoolLevelId)
        )
      : departments;

  const onSubmit = async (values: CourseFormValues) => {
    setStatus('loading');
    setErrorMessage('');
    try {
      const payload = {
        courseCode: values.courseCode,
        courseName: values.courseName,
        description: values.description || undefined,
        credits: values.credits ?? undefined,
        schoolLevelId: values.schoolLevelId ? Number(values.schoolLevelId) : undefined,
        departmentId: values.departmentId ? Number(values.departmentId) : undefined,
        isMandatory: values.isMandatory ?? false,
        status: values.status ?? 'Active',
      };

      if (isEdit) {
        await apiClient.put(`/api/courses/${courseId}`, payload);
      } else {
        await apiClient.post('/api/courses', payload);
      }
      onSuccess();
    } catch (err: unknown) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setErrorMessage(axiosError.response?.data?.error ?? 'An error occurred. Please try again.');
      setStatus('error');
    }
  };

  const inputClass =
    'w-full rounded-lg border border-border px-3 py-2 text-sm bg-bg-surface text-text-primary focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500';

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {status === 'error' && <Alert variant="error" message={errorMessage} />}

      {/* Course Code */}
      <div className="flex flex-col gap-1">
        <label htmlFor="courseCode" className="text-sm font-medium text-text-secondary">
          Course Code <span className="text-red-500">*</span>
        </label>
        <input id="courseCode" type="text" {...register('courseCode')} className={inputClass} />
        {errors.courseCode && (
          <p className="text-xs text-red-600">{errors.courseCode.message}</p>
        )}
      </div>

      {/* Course Name */}
      <div className="flex flex-col gap-1">
        <label htmlFor="courseName" className="text-sm font-medium text-text-secondary">
          Course Name <span className="text-red-500">*</span>
        </label>
        <input id="courseName" type="text" {...register('courseName')} className={inputClass} />
        {errors.courseName && (
          <p className="text-xs text-red-600">{errors.courseName.message}</p>
        )}
      </div>

      {/* Description */}
      <div className="flex flex-col gap-1">
        <label htmlFor="description" className="text-sm font-medium text-text-secondary">
          Description
        </label>
        <textarea
          id="description"
          rows={3}
          {...register('description')}
          className={`${inputClass} resize-none`}
        />
      </div>

      {/* Credits */}
      <div className="flex flex-col gap-1">
        <label htmlFor="credits" className="text-sm font-medium text-text-secondary">
          Credits
        </label>
        <input
          id="credits"
          type="number"
          min={0}
          step={0.5}
          {...register('credits', { valueAsNumber: true })}
          className={inputClass}
        />
        {errors.credits && (
          <p className="text-xs text-red-600">{errors.credits.message}</p>
        )}
      </div>

      {/* School Level */}
      <div className="flex flex-col gap-1">
        <label htmlFor="schoolLevelId" className="text-sm font-medium text-text-secondary">
          School Level
        </label>
        <select
          id="schoolLevelId"
          {...register('schoolLevelId', { valueAsNumber: true })}
          className={inputClass}
        >
          <option value="">— Select school level —</option>
          {schoolLevels.map((sl) => (
            <option key={sl.schoolLevelId} value={sl.schoolLevelId}>
              {sl.name}
            </option>
          ))}
        </select>
      </div>

      {/* Department */}
      <div className="flex flex-col gap-1">
        <label htmlFor="departmentId" className="text-sm font-medium text-text-secondary">
          Department
        </label>
        <select
          id="departmentId"
          {...register('departmentId', { valueAsNumber: true })}
          className={inputClass}
        >
          <option value="">— Select department —</option>
          {filteredDepartments.map((d) => (
            <option key={d.departmentId} value={d.departmentId}>
              {d.departmentName}
            </option>
          ))}
        </select>
      </div>

      {/* Mandatory + Status row */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex items-center gap-2">
          <input
            id="isMandatory"
            type="checkbox"
            {...register('isMandatory')}
            className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
          />
          <label htmlFor="isMandatory" className="text-sm font-medium text-text-secondary">
            Mandatory
          </label>
        </div>

        <div className="flex flex-col gap-1 flex-1">
          <label htmlFor="courseStatus" className="text-sm font-medium text-text-secondary">
            Status
          </label>
          <select id="courseStatus" {...register('status')} className={inputClass}>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={status === 'loading'}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60 transition-colors"
        >
          {status === 'loading' && <Spinner size="sm" />}
          {status === 'loading' ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Course'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-border px-5 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
