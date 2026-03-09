'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { Spinner } from '@/components/ui/Spinner';
import { Alert } from '@/components/ui/Alert';

const ROLE_OPTIONS = [
  { value: 'administrator' },
  { value: 'teacher' },
  { value: 'student' },
  { value: 'parent' },
  { value: 'staff' },
] as const;

type RoleValue = (typeof ROLE_OPTIONS)[number]['value'];

type FormData = {
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  password: string;
  confirmPassword: string;
  role: RoleValue;
};

interface RegisterApiResponse {
  data: {
    token: string;
    user: {
      id: number;
      username: string;
      email: string;
      name: string;
      roles: string[];
    };
  };
}

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const { t } = useTranslation(['auth', 'common']);

  const schema = useMemo(
    () =>
      yup.object({
        username: yup
          .string()
          .min(3, t('auth:register.validation.usernameMin'))
          .required(t('auth:register.validation.usernameRequired')),
        email: yup
          .string()
          .email(t('auth:register.validation.emailInvalid'))
          .required(t('auth:register.validation.emailRequired')),
        firstName: yup.string().required(t('auth:register.validation.firstNameRequired')),
        lastName: yup.string().required(t('auth:register.validation.lastNameRequired')),
        password: yup
          .string()
          .min(8, t('auth:register.validation.passwordMin'))
          .required(t('auth:register.validation.passwordRequired')),
        confirmPassword: yup
          .string()
          .oneOf([yup.ref('password')], t('auth:register.validation.passwordsMustMatch'))
          .required(t('auth:register.validation.confirmPasswordRequired')),
        role: yup
          .string()
          .oneOf(
            ROLE_OPTIONS.map((r) => r.value),
            t('auth:register.validation.roleInvalid')
          )
          .required(t('auth:register.validation.roleRequired')) as yup.StringSchema<RoleValue>,
      }),
    [t]
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: yupResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setError(null);
    setSuccessMessage(null);

    // Exclude confirmPassword before sending to API
    const { confirmPassword: _confirmPassword, ...payload } = data;

    try {
      await apiClient.post<RegisterApiResponse>('/api/auth/register', payload);
      setSuccessMessage(t('auth:register.successMessage'));
      setTimeout(() => {
        router.push('/login');
      }, 1500);
    } catch (err: unknown) {
      const message =
        err instanceof Error && 'response' in err
          ? (err as { response?: { data?: { error?: string } } }).response?.data?.error
          : undefined;
      setError(message ?? t('auth:register.errorFallback'));
    }
  };

  const getRoleLabel = (value: RoleValue): string => {
    const labelMap: Record<RoleValue, string> = {
      administrator: t('common:administrator'),
      teacher: t('common:teacher'),
      student: t('common:student'),
      parent: t('common:parent'),
      staff: t('common:staff'),
    };
    return labelMap[value];
  };

  return (
    <div className="w-full max-w-lg">
      <div className="bg-bg-surface rounded-2xl shadow-lg p-8 space-y-6">
        {/* Header */}
        <div className="text-center space-y-1">
          <div className="flex items-center justify-center mb-2">
            <div className="h-10 w-10 rounded-full bg-primary flex items-center justify-center">
              <span className="text-white font-bold text-lg">SP</span>
            </div>
          </div>
          <h1 className="text-2xl font-bold text-text-primary">{t('auth:appTitle')}</h1>
          <p className="text-sm text-text-muted">{t('auth:register.subtitle')}</p>
        </div>

        {/* Feedback */}
        {error && <Alert variant="error" message={error} />}
        {successMessage && <Alert variant="success" message={successMessage} />}

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {/* Username */}
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-text-secondary mb-1">
              {t('auth:register.usernameLabel')}
            </label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              {...register('username')}
              disabled={isSubmitting}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-bg-subtle disabled:text-text-muted"
            />
            {errors.username && (
              <p className="mt-1 text-xs text-red-600">{errors.username.message}</p>
            )}
          </div>

          {/* Email */}
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-text-secondary mb-1">
              {t('auth:register.emailLabel')}
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              {...register('email')}
              disabled={isSubmitting}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-bg-subtle disabled:text-text-muted"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
            )}
          </div>

          {/* First name + Last name side by side */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="firstName" className="block text-sm font-medium text-text-secondary mb-1">
                {t('auth:register.firstNameLabel')}
              </label>
              <input
                id="firstName"
                type="text"
                autoComplete="given-name"
                {...register('firstName')}
                disabled={isSubmitting}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-bg-subtle disabled:text-text-muted"
              />
              {errors.firstName && (
                <p className="mt-1 text-xs text-red-600">{errors.firstName.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="lastName" className="block text-sm font-medium text-text-secondary mb-1">
                {t('auth:register.lastNameLabel')}
              </label>
              <input
                id="lastName"
                type="text"
                autoComplete="family-name"
                {...register('lastName')}
                disabled={isSubmitting}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-bg-subtle disabled:text-text-muted"
              />
              {errors.lastName && (
                <p className="mt-1 text-xs text-red-600">{errors.lastName.message}</p>
              )}
            </div>
          </div>

          {/* Role */}
          <div>
            <label htmlFor="role" className="block text-sm font-medium text-text-secondary mb-1">
              {t('auth:register.roleLabel')}
            </label>
            <select
              id="role"
              {...register('role')}
              disabled={isSubmitting}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-bg-subtle disabled:text-text-muted bg-bg-surface"
            >
              <option value="">{t('auth:register.selectRole')}</option>
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {getRoleLabel(opt.value)}
                </option>
              ))}
            </select>
            {errors.role && (
              <p className="mt-1 text-xs text-red-600">{errors.role.message}</p>
            )}
          </div>

          {/* Password */}
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-text-secondary mb-1">
              {t('auth:register.passwordLabel')}
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              {...register('password')}
              disabled={isSubmitting}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-bg-subtle disabled:text-text-muted"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
            )}
          </div>

          {/* Confirm Password */}
          <div>
            <label
              htmlFor="confirmPassword"
              className="block text-sm font-medium text-text-secondary mb-1"
            >
              {t('auth:register.confirmPasswordLabel')}
            </label>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              {...register('confirmPassword')}
              disabled={isSubmitting}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-bg-subtle disabled:text-text-muted"
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-red-600">{errors.confirmPassword.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-hover focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmitting && <Spinner size="sm" />}
            {isSubmitting ? t('auth:register.submitting') : t('auth:register.submit')}
          </button>
        </form>

        <p className="text-center text-sm text-text-muted">
          {t('auth:register.hasAccount')}{' '}
          <Link
            href="/login"
            className="font-medium text-primary-text hover:text-primary-text transition-colors"
          >
            {t('auth:register.signIn')}
          </Link>
        </p>
      </div>
    </div>
  );
}
