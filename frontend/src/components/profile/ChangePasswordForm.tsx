'use client';

import { useState } from 'react';
import { useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import apiClient from '@/lib/axios';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';

interface ChangePasswordValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

const schema = yup.object({
  currentPassword: yup.string().required('Current password is required.'),
  newPassword: yup
    .string()
    .min(8, 'New password must be at least 8 characters.')
    .required('New password is required.'),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('newPassword')], 'Passwords do not match.')
    .required('Please confirm your new password.'),
});

interface PasswordFieldProps {
  id: string;
  label: string;
  error?: string;
  registration: UseFormRegisterReturn;
}

/** Password input with show/hide toggle */
function PasswordField({ id, label, error, registration }: PasswordFieldProps) {
  const [show, setShow] = useState(false);

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-text-secondary">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          {...registration}
          className="w-full rounded-lg border border-border px-3 py-2 pr-10 text-sm bg-bg-surface text-text-primary focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        <button
          type="button"
          onClick={() => setShow((prev) => !prev)}
          className="absolute inset-y-0 right-0 flex items-center pr-3 text-text-muted hover:text-text-secondary"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
              />
            </svg>
          ) : (
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
              />
            </svg>
          )}
        </button>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function ChangePasswordForm() {
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [submitMessage, setSubmitMessage] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: yupResolver(schema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ChangePasswordValues) => {
    setSubmitStatus('loading');
    setSubmitMessage('');
    try {
      await apiClient.put('/api/users/change-password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      setSubmitStatus('success');
      setSubmitMessage('Password changed successfully.');
      reset();
    } catch (err: unknown) {
      setSubmitStatus('error');
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to change password. Please try again.';
      setSubmitMessage(message);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <PasswordField
        id="currentPassword"
        label="Current Password"
        error={errors.currentPassword?.message}
        registration={register('currentPassword')}
      />
      <PasswordField
        id="newPassword"
        label="New Password"
        error={errors.newPassword?.message}
        registration={register('newPassword')}
      />
      <PasswordField
        id="confirmPassword"
        label="Confirm New Password"
        error={errors.confirmPassword?.message}
        registration={register('confirmPassword')}
      />

      {submitStatus === 'success' && (
        <Alert variant="success" message={submitMessage} />
      )}
      {submitStatus === 'error' && (
        <Alert variant="error" message={submitMessage} />
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitStatus === 'loading'}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 transition-colors"
        >
          {submitStatus === 'loading' && <Spinner size="sm" />}
          {submitStatus === 'loading' ? 'Changing...' : 'Change Password'}
        </button>
      </div>
    </form>
  );
}
