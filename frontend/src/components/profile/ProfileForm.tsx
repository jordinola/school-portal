'use client';

import { useEffect, useState } from 'react';
import { useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import apiClient from '@/lib/axios';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';

/** Shape returned by GET /api/users/profile */
interface UserProfile {
  userId: number;
  username: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  profilePictureUrl?: string;
  roles: string[];
}

interface ProfileFormValues {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

const schema = yup.object({
  firstName: yup.string().default(''),
  lastName: yup.string().default(''),
  phoneNumber: yup.string().default(''),
  address: yup.string().default(''),
  city: yup.string().default(''),
  state: yup.string().default(''),
  postalCode: yup.string().default(''),
  country: yup.string().default(''),
});

/** Input field with label — extracted inline to avoid prop drilling */
function FormField({
  id,
  label,
  error,
  type = 'text',
  registration,
}: {
  id: string;
  label: string;
  error?: string;
  type?: string;
  registration: UseFormRegisterReturn;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-text-secondary">
        {label}
      </label>
      <input
        id={id}
        type={type}
        {...registration}
        className="w-full rounded-lg border border-border px-3 py-2 text-sm bg-bg-surface text-text-primary focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function ProfileForm() {
  const [isFetching, setIsFetching] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [submitMessage, setSubmitMessage] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: yupResolver(schema),
    defaultValues: {
      firstName: '',
      lastName: '',
      phoneNumber: '',
      address: '',
      city: '',
      state: '',
      postalCode: '',
      country: '',
    },
  });

  /** Pre-fill form from the profile endpoint */
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await apiClient.get<{ data: UserProfile }>('/api/users/profile');
        const { firstName, lastName, phoneNumber, address, city, state, postalCode, country } =
          response.data.data;
        reset({
          firstName: firstName ?? '',
          lastName: lastName ?? '',
          phoneNumber: phoneNumber ?? '',
          address: address ?? '',
          city: city ?? '',
          state: state ?? '',
          postalCode: postalCode ?? '',
          country: country ?? '',
        });
      } catch {
        setFetchError('Failed to load profile data. Please refresh and try again.');
      } finally {
        setIsFetching(false);
      }
    };

    fetchProfile();
  }, [reset]);

  const onSubmit = async (values: ProfileFormValues) => {
    setSubmitStatus('loading');
    setSubmitMessage('');
    try {
      await apiClient.put('/api/users/profile', values);
      setSubmitStatus('success');
      setSubmitMessage('Profile updated successfully.');
    } catch (err: unknown) {
      setSubmitStatus('error');
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to update profile. Please try again.';
      setSubmitMessage(message);
    }
  };

  if (isFetching) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  if (fetchError) {
    return <Alert variant="error" message={fetchError} />;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          id="firstName"
          label="First Name"
          error={errors.firstName?.message}
          registration={register('firstName')}
        />
        <FormField
          id="lastName"
          label="Last Name"
          error={errors.lastName?.message}
          registration={register('lastName')}
        />
        <FormField
          id="phoneNumber"
          label="Phone Number"
          type="tel"
          error={errors.phoneNumber?.message}
          registration={register('phoneNumber')}
        />
        <FormField
          id="address"
          label="Address"
          error={errors.address?.message}
          registration={register('address')}
        />
        <FormField
          id="city"
          label="City"
          error={errors.city?.message}
          registration={register('city')}
        />
        <FormField
          id="state"
          label="State"
          error={errors.state?.message}
          registration={register('state')}
        />
        <FormField
          id="postalCode"
          label="Postal Code"
          error={errors.postalCode?.message}
          registration={register('postalCode')}
        />
        <FormField
          id="country"
          label="Country"
          error={errors.country?.message}
          registration={register('country')}
        />
      </div>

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
          {submitStatus === 'loading' ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}
