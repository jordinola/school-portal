'use client';

import { Controller, Control, FieldErrors } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { CreateStudentPayload } from '@/types/student';

interface PersonalInfoStepProps {
  control: Control<CreateStudentPayload>;
  errors: FieldErrors<CreateStudentPayload>;
}

export function PersonalInfoStep({ control, errors }: PersonalInfoStepProps) {
  const { t } = useTranslation('students');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* First Name */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.firstName')} <span className="text-red-500">*</span>
          </label>
          <Controller
            name="firstName"
            control={control}
            rules={{ required: t('validation.firstNameRequired') }}
            render={({ field }) => (
              <input
                {...field}
                type="text"
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            )}
          />
          {errors.firstName && (
            <p className="mt-1 text-xs text-red-500">{errors.firstName.message}</p>
          )}
        </div>

        {/* Last Name */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.lastName')} <span className="text-red-500">*</span>
          </label>
          <Controller
            name="lastName"
            control={control}
            rules={{ required: t('validation.lastNameRequired') }}
            render={({ field }) => (
              <input
                {...field}
                type="text"
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            )}
          />
          {errors.lastName && (
            <p className="mt-1 text-xs text-red-500">{errors.lastName.message}</p>
          )}
        </div>
      </div>

      {/* Email */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          {t('form.email')} <span className="text-red-500">*</span>
        </label>
        <Controller
          name="email"
          control={control}
          rules={{
            required: t('validation.emailRequired'),
            pattern: { value: /^\S+@\S+\.\S+$/, message: t('validation.emailInvalid') },
          }}
          render={({ field }) => (
            <input
              {...field}
              type="email"
              placeholder={t('form.emailPlaceholder')}
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          )}
        />
        {errors.email && (
          <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Phone */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.phone')}
          </label>
          <Controller
            name="phoneNumber"
            control={control}
            render={({ field }) => (
              <input
                {...field}
                type="tel"
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            )}
          />
        </div>

        {/* Date of Birth */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.dateOfBirth')} <span className="text-red-500">*</span>
          </label>
          <Controller
            name="dateOfBirth"
            control={control}
            rules={{ required: t('validation.dateOfBirthRequired') }}
            render={({ field }) => (
              <input
                {...field}
                type="date"
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            )}
          />
          {errors.dateOfBirth && (
            <p className="mt-1 text-xs text-red-500">{errors.dateOfBirth.message}</p>
          )}
        </div>
      </div>

      {/* Gender */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          {t('form.gender')}
        </label>
        <Controller
          name="gender"
          control={control}
          render={({ field }) => (
            <select
              {...field}
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="">—</option>
              <option value="Male">{t('form.genderMale')}</option>
              <option value="Female">{t('form.genderFemale')}</option>
              <option value="Other">{t('form.genderOther')}</option>
            </select>
          )}
        />
      </div>

      {/* Address */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          {t('form.address')}
        </label>
        <Controller
          name="address"
          control={control}
          render={({ field }) => (
            <input
              {...field}
              type="text"
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          )}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* City */}
        <div className="col-span-2">
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.city')}
          </label>
          <Controller
            name="city"
            control={control}
            render={({ field }) => (
              <input
                {...field}
                type="text"
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            )}
          />
        </div>

        {/* State */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.state')}
          </label>
          <Controller
            name="state"
            control={control}
            render={({ field }) => (
              <input
                {...field}
                type="text"
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            )}
          />
        </div>

        {/* Postal Code */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.postalCode')}
          </label>
          <Controller
            name="postalCode"
            control={control}
            render={({ field }) => (
              <input
                {...field}
                type="text"
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            )}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Country */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.country')}
          </label>
          <Controller
            name="country"
            control={control}
            render={({ field }) => (
              <input
                {...field}
                type="text"
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            )}
          />
        </div>

        {/* Nationality */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.nationality')}
          </label>
          <Controller
            name="nationality"
            control={control}
            render={({ field }) => (
              <input
                {...field}
                type="text"
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            )}
          />
        </div>
      </div>

      {/* Profile Photo URL */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          {t('form.profilePhoto')}
        </label>
        <Controller
          name="profilePictureUrl"
          control={control}
          render={({ field }) => (
            <input
              {...field}
              type="url"
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          )}
        />
      </div>
    </div>
  );
}
