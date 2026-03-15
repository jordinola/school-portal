'use client';
import { useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { Student } from '@/types/student';
import { updateStudent } from '@/lib/students.api';

interface EditStudentForm {
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  dateOfBirth?: string;
  gender?: 'Male' | 'Female' | 'Other';
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  nationality?: string;
  profilePictureUrl?: string;
  enrollmentDate: string;
  status: 'Active' | 'Inactive' | 'Graduated' | 'Transferred' | 'Dropped' | 'Suspended';
  bloodGroup?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelationship?: string;
  medicalConditions?: string;
  allergies?: string;
}

const schema = yup.object({
  firstName: yup.string().min(1).max(50).required(),
  lastName: yup.string().min(1).max(50).required(),
  phoneNumber: yup.string().optional(),
  dateOfBirth: yup.string().optional(),
  gender: yup.mixed<'Male' | 'Female' | 'Other'>().optional(),
  address: yup.string().optional(),
  city: yup.string().optional(),
  state: yup.string().optional(),
  postalCode: yup.string().optional(),
  country: yup.string().optional(),
  nationality: yup.string().optional(),
  profilePictureUrl: yup.string().optional(),
  enrollmentDate: yup.string().required(),
  status: yup.mixed<EditStudentForm['status']>().required(),
  bloodGroup: yup.string().optional(),
  emergencyContactName: yup.string().optional(),
  emergencyContactPhone: yup.string().optional(),
  emergencyContactRelationship: yup.string().optional(),
  medicalConditions: yup.string().optional(),
  allergies: yup.string().optional(),
});

interface Props {
  student: Student;
  onSuccess: (updated: Student) => void;
  onCancel: () => void;
}

function parseApiError(err: unknown): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const r = (err as { response?: { data?: { error?: string } } }).response;
    if (r?.data?.error) return r.data.error;
  }
  return 'Unknown error';
}

export function EditStudentModal({ student, onSuccess, onCancel }: Props) {
  const { t } = useTranslation('students');
  const [submitting, setSubmitting] = useState(false);

  const { register, handleSubmit, formState: { errors }, setError } = useForm<EditStudentForm>({
    resolver: yupResolver(schema) as unknown as Resolver<EditStudentForm>,
    defaultValues: {
      firstName: student.user.firstName,
      lastName: student.user.lastName,
      phoneNumber: student.user.phoneNumber ?? '',
      enrollmentDate: student.enrollmentDate.split('T')[0],
      status: student.status,
      bloodGroup: student.bloodGroup ?? '',
      emergencyContactName: student.emergencyContactName ?? '',
      emergencyContactPhone: student.emergencyContactPhone ?? '',
      emergencyContactRelationship: student.emergencyContactRelationship ?? '',
      medicalConditions: student.medicalConditions ?? '',
      allergies: student.allergies ?? '',
    },
  });

  const onSubmit = async (data: EditStudentForm) => {
    setSubmitting(true);
    try {
      const updated = await updateStudent(student.studentId, data);
      onSuccess(updated);
    } catch (err) {
      setError('root', { message: parseApiError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onCancel} />
      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">{t('editStudent')}</h2>
          <button type="button" onClick={onCancel} className="text-text-secondary hover:text-text-primary transition-colors">
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            {/* Username (read-only) */}
            <div>
              <p className="text-xs text-text-muted uppercase tracking-wider mb-1">{t('username')}</p>
              <code className="text-sm bg-bg-subtle px-3 py-1.5 rounded text-text-primary block">{student.user.username}</code>
            </div>

            {/* Personal */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">{t('form.firstName')}</label>
                <input {...register('firstName')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
                {errors.firstName && <p className="text-xs text-red-500 mt-1">{errors.firstName.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">{t('form.lastName')}</label>
                <input {...register('lastName')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
                {errors.lastName && <p className="text-xs text-red-500 mt-1">{errors.lastName.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">{t('form.phone')}</label>
                <input {...register('phoneNumber')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">{t('form.dateOfBirth')}</label>
                <input type="date" {...register('dateOfBirth')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">{t('enrollmentDate')}</label>
                <input type="date" {...register('enrollmentDate')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Status</label>
                <select {...register('status')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary">
                  {['Active','Inactive','Graduated','Transferred','Dropped','Suspended'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">{t('bloodGroup')}</label>
              <input {...register('bloodGroup')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">{t('emergencyContact')}</label>
                <input {...register('emergencyContactName')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">{t('emergencyPhone')}</label>
                <input {...register('emergencyContactPhone')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
            </div>

            {errors.root && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                <p className="text-sm text-red-700">{errors.root.message}</p>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 px-6 py-4 border-t border-border-subtle bg-bg-surface">
            <button type="button" onClick={onCancel} disabled={submitting}
              className="rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-primary hover:bg-bg-subtle disabled:opacity-40">
              {t('actions.cancel')}
            </button>
            <button type="submit" disabled={submitting}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60">
              {submitting ? '...' : t('actions.save', 'Save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
