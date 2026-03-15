'use client';

import { useEffect, useState, useMemo } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useTranslation } from 'react-i18next';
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

type TeacherFormValues = {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  hireDate: string;
  schoolLevelId?: number | null;
  departmentId?: number | null;
  specialization?: string;
  qualification?: string;
  yearsOfExperience?: number | null;
  employmentType?: 'FullTime' | 'PartTime' | 'Contract' | '';
  status?: 'Active' | 'Inactive' | 'OnLeave' | 'Resigned';
};

interface TeacherFormProps {
  teacherId?: number;
  defaultValues?: Partial<TeacherFormValues>;
  onSuccess: () => void;
  onCancel: () => void;
}

export function TeacherForm({ teacherId, defaultValues, onSuccess, onCancel }: TeacherFormProps) {
  const isEdit = teacherId !== undefined;

  const { t } = useTranslation('teachers');

  const schema = useMemo(
    () =>
      yup.object({
        firstName: yup.string().required(t('firstNameRequired')),
        lastName: yup.string().required(t('lastNameRequired')),
        email: yup
          .string()
          .email(t('invalidEmail'))
          .required(t('emailRequired')),
        phoneNumber: yup.string().optional(),
        hireDate: yup.string().required(t('hireDateRequired')),
        schoolLevelId: yup.number().nullable().optional(),
        departmentId: yup.number().nullable().optional(),
        specialization: yup.string().optional(),
        qualification: yup.string().optional(),
        yearsOfExperience: yup
          .number()
          .typeError(t('mustBeNumber'))
          .min(0)
          .nullable()
          .optional(),
        employmentType: yup
          .string()
          .oneOf(['FullTime', 'PartTime', 'Contract', ''])
          .optional(),
        status: yup.string().oneOf(['Active', 'Inactive', 'OnLeave', 'Resigned']).optional(),
      }),
    [t],
  );

  const [schoolLevels, setSchoolLevels] = useState<SchoolLevel[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [formStatus, setFormStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [tempPassword, setTempPassword] = useState<string | null>(null);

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
  } = useForm<TeacherFormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<TeacherFormValues>,
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phoneNumber: '',
      hireDate: new Date().toISOString().split('T')[0],
      schoolLevelId: null,
      departmentId: null,
      specialization: '',
      qualification: '',
      yearsOfExperience: null,
      employmentType: 'FullTime',
      status: 'Active',
      ...defaultValues,
    },
  });

  const selectedSchoolLevelId = watch('schoolLevelId');

  const filteredDepartments =
    selectedSchoolLevelId != null && selectedSchoolLevelId !== 0
      ? departments.filter(
          (d) => d.schoolLevelId == null || d.schoolLevelId === Number(selectedSchoolLevelId)
        )
      : departments;

  const onSubmit = async (values: TeacherFormValues) => {
    setFormStatus('loading');
    setErrorMessage('');
    try {
      const payload = {
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phoneNumber: values.phoneNumber || undefined,
        hireDate: values.hireDate,
        schoolLevelId: values.schoolLevelId ? Number(values.schoolLevelId) : undefined,
        departmentId: values.departmentId ? Number(values.departmentId) : undefined,
        specialization: values.specialization || undefined,
        qualification: values.qualification || undefined,
        yearsOfExperience: values.yearsOfExperience ?? undefined,
        employmentType: values.employmentType || undefined,
        status: values.status ?? 'Active',
      };

      if (isEdit) {
        await apiClient.put(`/api/teachers/${teacherId}`, payload);
        onSuccess();
      } else {
        const res = await apiClient.post<{ tempPassword: string }>('/api/teachers', payload);
        setTempPassword(res.data.tempPassword);
        setFormStatus('idle');
      }
    } catch (err: unknown) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setErrorMessage(axiosError.response?.data?.error ?? t('loadError'));
      setFormStatus('error');
    }
  };

  const inputClass =
    'w-full rounded-lg border border-border px-3 py-2 text-sm bg-bg-surface text-text-primary focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500';

  if (tempPassword) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg bg-green-50 border border-green-200 p-4 space-y-3">
          <p className="text-sm font-semibold text-green-800">{t('teacherCreated')}</p>
          <p className="text-sm text-green-700">{t('tempPasswordInfo')}</p>
          <div className="flex items-center gap-3">
            <code className="flex-1 rounded bg-white border border-green-300 px-3 py-2 text-sm font-mono font-bold tracking-widest text-green-900 select-all">
              {tempPassword}
            </code>
          </div>
          <p className="text-xs text-green-600">{t('tempPasswordWarning')}</p>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onSuccess}
            className="rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-hover transition-colors"
          >
            {t('done')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {formStatus === 'error' && <Alert variant="error" message={errorMessage} />}

      {/* Name row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="firstName" className="text-sm font-medium text-text-secondary">
            {t('firstName')} <span className="text-red-500">*</span>
          </label>
          <input id="firstName" type="text" {...register('firstName')} className={inputClass} />
          {errors.firstName && (
            <p className="text-xs text-red-600">{errors.firstName.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="lastName" className="text-sm font-medium text-text-secondary">
            {t('lastName')} <span className="text-red-500">*</span>
          </label>
          <input id="lastName" type="text" {...register('lastName')} className={inputClass} />
          {errors.lastName && (
            <p className="text-xs text-red-600">{errors.lastName.message}</p>
          )}
        </div>
      </div>

      {/* Email */}
      <div className="flex flex-col gap-1">
        <label htmlFor="teacherEmail" className="text-sm font-medium text-text-secondary">
          {t('email')} <span className="text-red-500">*</span>
        </label>
        <input id="teacherEmail" type="email" {...register('email')} className={inputClass} />
        {errors.email && (
          <p className="text-xs text-red-600">{errors.email.message}</p>
        )}
      </div>

      {/* Phone Number */}
      <div className="flex flex-col gap-1">
        <label htmlFor="phoneNumber" className="text-sm font-medium text-text-secondary">
          {t('phoneNumber')}
        </label>
        <input id="phoneNumber" type="text" {...register('phoneNumber')} className={inputClass} />
      </div>

      {/* Hire Date */}
      <div className="flex flex-col gap-1">
        <label htmlFor="hireDate" className="text-sm font-medium text-text-secondary">
          {t('hireDate')} <span className="text-red-500">*</span>
        </label>
        <input id="hireDate" type="date" {...register('hireDate')} className={inputClass} />
        {errors.hireDate && (
          <p className="text-xs text-red-600">{errors.hireDate.message}</p>
        )}
      </div>

      {/* School Level */}
      <div className="flex flex-col gap-1">
        <label htmlFor="teacherSchoolLevelId" className="text-sm font-medium text-text-secondary">
          {t('schoolLevel')}
        </label>
        <select
          id="teacherSchoolLevelId"
          {...register('schoolLevelId', { valueAsNumber: true })}
          className={inputClass}
        >
          <option value="">{t('selectSchoolLevel')}</option>
          {schoolLevels.map((sl) => (
            <option key={sl.schoolLevelId} value={sl.schoolLevelId}>
              {sl.name}
            </option>
          ))}
        </select>
      </div>

      {/* Department (optional) */}
      <div className="flex flex-col gap-1">
        <label htmlFor="teacherDepartmentId" className="text-sm font-medium text-text-secondary">
          {t('department')} <span className="text-xs text-text-muted font-normal">({t('optional')})</span>
        </label>
        <select
          id="teacherDepartmentId"
          {...register('departmentId', { valueAsNumber: true })}
          className={inputClass}
        >
          <option value="">{t('selectDepartment')}</option>
          {filteredDepartments.map((d) => (
            <option key={d.departmentId} value={d.departmentId}>
              {d.departmentName}
            </option>
          ))}
        </select>
      </div>

      {/* Specialization + Qualification */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="specialization" className="text-sm font-medium text-text-secondary">
            {t('specialization')}
          </label>
          <input
            id="specialization"
            type="text"
            {...register('specialization')}
            className={inputClass}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="qualification" className="text-sm font-medium text-text-secondary">
            {t('qualification')}
          </label>
          <input
            id="qualification"
            type="text"
            {...register('qualification')}
            className={inputClass}
          />
        </div>
      </div>

      {/* Years of Experience */}
      <div className="flex flex-col gap-1">
        <label htmlFor="yearsOfExperience" className="text-sm font-medium text-text-secondary">
          {t('yearsOfExperience')}
        </label>
        <input
          id="yearsOfExperience"
          type="number"
          min={0}
          {...register('yearsOfExperience', { valueAsNumber: true })}
          className={inputClass}
        />
        {errors.yearsOfExperience && (
          <p className="text-xs text-red-600">{errors.yearsOfExperience.message}</p>
        )}
      </div>

      {/* Employment Type + Status */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="employmentType" className="text-sm font-medium text-text-secondary">
            {t('employmentType')}
          </label>
          <select id="employmentType" {...register('employmentType')} className={inputClass}>
            <option value="">{t('selectEmploymentType')}</option>
            <option value="FullTime">{t('fullTime')}</option>
            <option value="PartTime">{t('partTime')}</option>
            <option value="Contract">{t('contract')}</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="teacherStatus" className="text-sm font-medium text-text-secondary">
            {t('status')}
          </label>
          <select id="teacherStatus" {...register('status')} className={inputClass}>
            <option value="Active">{t('active')}</option>
            <option value="Inactive">{t('inactive')}</option>
            <option value="OnLeave">{t('onLeave')}</option>
            <option value="Resigned">{t('resigned')}</option>
          </select>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={formStatus === 'loading'}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60 transition-colors"
        >
          {formStatus === 'loading' && <Spinner size="sm" />}
          {formStatus === 'loading' ? t('saving') : isEdit ? t('saveChanges') : t('addTeacher')}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-border px-5 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors"
        >
          {t('cancel')}
        </button>
      </div>
    </form>
  );
}
