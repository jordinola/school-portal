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
  firstName: yup.string().required('First name is required'),
  lastName: yup.string().required('Last name is required'),
  email: yup.string().email('Invalid email').required('Email is required'),
  phoneNumber: yup.string().optional(),
  employeeNumber: yup.string().required('Employee number is required'),
  hireDate: yup.string().required('Hire date is required'),
  schoolLevelId: yup.number().nullable().optional(),
  departmentId: yup.number().nullable().optional(),
  specialization: yup.string().optional(),
  qualification: yup.string().optional(),
  yearsOfExperience: yup
    .number()
    .typeError('Must be a number')
    .min(0)
    .nullable()
    .optional(),
  employmentType: yup
    .string()
    .oneOf(['FullTime', 'PartTime', 'Contract', ''])
    .optional(),
  status: yup.string().oneOf(['Active', 'Inactive']).optional(),
});

type TeacherFormValues = {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  employeeNumber: string;
  hireDate: string;
  schoolLevelId?: number | null;
  departmentId?: number | null;
  specialization?: string;
  qualification?: string;
  yearsOfExperience?: number | null;
  employmentType?: 'FullTime' | 'PartTime' | 'Contract' | '';
  status?: 'Active' | 'Inactive';
};

interface TeacherFormProps {
  teacherId?: number;
  defaultValues?: Partial<TeacherFormValues>;
  onSuccess: () => void;
  onCancel: () => void;
}

export function TeacherForm({ teacherId, defaultValues, onSuccess, onCancel }: TeacherFormProps) {
  const isEdit = teacherId !== undefined;

  const [schoolLevels, setSchoolLevels] = useState<SchoolLevel[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [formStatus, setFormStatus] = useState<'idle' | 'loading' | 'error'>('idle');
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
  } = useForm<TeacherFormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<TeacherFormValues>,
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phoneNumber: '',
      employeeNumber: '',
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
        employeeNumber: values.employeeNumber,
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
      } else {
        await apiClient.post('/api/teachers', payload);
      }
      onSuccess();
    } catch (err: unknown) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setErrorMessage(axiosError.response?.data?.error ?? 'An error occurred. Please try again.');
      setFormStatus('error');
    }
  };

  const inputClass =
    'w-full rounded-lg border border-border px-3 py-2 text-sm bg-bg-surface text-text-primary focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500';

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {formStatus === 'error' && <Alert variant="error" message={errorMessage} />}

      {/* Name row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="firstName" className="text-sm font-medium text-text-secondary">
            First Name <span className="text-red-500">*</span>
          </label>
          <input id="firstName" type="text" {...register('firstName')} className={inputClass} />
          {errors.firstName && (
            <p className="text-xs text-red-600">{errors.firstName.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="lastName" className="text-sm font-medium text-text-secondary">
            Last Name <span className="text-red-500">*</span>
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
          Email <span className="text-red-500">*</span>
        </label>
        <input id="teacherEmail" type="email" {...register('email')} className={inputClass} />
        {errors.email && (
          <p className="text-xs text-red-600">{errors.email.message}</p>
        )}
      </div>

      {/* Phone + Employee Number row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="phoneNumber" className="text-sm font-medium text-text-secondary">
            Phone Number
          </label>
          <input id="phoneNumber" type="text" {...register('phoneNumber')} className={inputClass} />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="employeeNumber" className="text-sm font-medium text-text-secondary">
            Employee Number <span className="text-red-500">*</span>
          </label>
          <input
            id="employeeNumber"
            type="text"
            {...register('employeeNumber')}
            className={inputClass}
          />
          {errors.employeeNumber && (
            <p className="text-xs text-red-600">{errors.employeeNumber.message}</p>
          )}
        </div>
      </div>

      {/* Hire Date */}
      <div className="flex flex-col gap-1">
        <label htmlFor="hireDate" className="text-sm font-medium text-text-secondary">
          Hire Date <span className="text-red-500">*</span>
        </label>
        <input id="hireDate" type="date" {...register('hireDate')} className={inputClass} />
        {errors.hireDate && (
          <p className="text-xs text-red-600">{errors.hireDate.message}</p>
        )}
      </div>

      {/* School Level */}
      <div className="flex flex-col gap-1">
        <label htmlFor="teacherSchoolLevelId" className="text-sm font-medium text-text-secondary">
          School Level
        </label>
        <select
          id="teacherSchoolLevelId"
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

      {/* Department (optional) */}
      <div className="flex flex-col gap-1">
        <label htmlFor="teacherDepartmentId" className="text-sm font-medium text-text-secondary">
          Department <span className="text-xs text-text-muted font-normal">(optional)</span>
        </label>
        <select
          id="teacherDepartmentId"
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

      {/* Specialization + Qualification */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="specialization" className="text-sm font-medium text-text-secondary">
            Specialization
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
            Qualification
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
          Years of Experience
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
            Employment Type
          </label>
          <select id="employmentType" {...register('employmentType')} className={inputClass}>
            <option value="">— Select —</option>
            <option value="FullTime">Full-time</option>
            <option value="PartTime">Part-time</option>
            <option value="Contract">Contract</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="teacherStatus" className="text-sm font-medium text-text-secondary">
            Status
          </label>
          <select id="teacherStatus" {...register('status')} className={inputClass}>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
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
          {formStatus === 'loading' ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Teacher'}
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
