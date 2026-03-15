'use client';

import { Controller, Control, FieldErrors, useFieldArray } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { CreateStudentPayload } from '@/types/student';

interface EmergencyContactsStepProps {
  control: Control<CreateStudentPayload>;
  errors: FieldErrors<CreateStudentPayload>;
}

export function EmergencyContactsStep({ control, errors }: EmergencyContactsStepProps) {
  const { t } = useTranslation('students');

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'emergencyContacts',
  });

  return (
    <div className="space-y-6">
      {fields.map((field, index) => (
        <div
          key={field.id}
          className="rounded-lg border border-border-subtle p-4 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text-primary">
              {t('form.primaryContact')} {index + 1}
            </h3>
            {fields.length > 1 && (
              <button
                type="button"
                onClick={() => remove(index)}
                className="text-xs text-red-500 hover:text-red-700 transition-colors"
              >
                {t('form.removeContact')}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Full Name */}
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1">
                {t('form.emergencyContactName')} <span className="text-red-500">*</span>
              </label>
              <Controller
                name={`emergencyContacts.${index}.fullName`}
                control={control}
                rules={{ required: t('validation.emergencyNameRequired') }}
                render={({ field: f }) => (
                  <input
                    {...f}
                    type="text"
                    className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                )}
              />
              {errors.emergencyContacts?.[index]?.fullName && (
                <p className="mt-1 text-xs text-red-500">
                  {errors.emergencyContacts[index]?.fullName?.message}
                </p>
              )}
            </div>

            {/* Relationship */}
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1">
                {t('form.emergencyContactRelationship')} <span className="text-red-500">*</span>
              </label>
              <Controller
                name={`emergencyContacts.${index}.relationship`}
                control={control}
                rules={{ required: t('validation.emergencyRelationshipRequired') }}
                render={({ field: f }) => (
                  <input
                    {...f}
                    type="text"
                    className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                )}
              />
              {errors.emergencyContacts?.[index]?.relationship && (
                <p className="mt-1 text-xs text-red-500">
                  {errors.emergencyContacts[index]?.relationship?.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Phone */}
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1">
                {t('form.emergencyContactPhone')} <span className="text-red-500">*</span>
              </label>
              <Controller
                name={`emergencyContacts.${index}.phone`}
                control={control}
                rules={{ required: t('validation.emergencyPhoneRequired') }}
                render={({ field: f }) => (
                  <input
                    {...f}
                    type="tel"
                    className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                )}
              />
              {errors.emergencyContacts?.[index]?.phone && (
                <p className="mt-1 text-xs text-red-500">
                  {errors.emergencyContacts[index]?.phone?.message}
                </p>
              )}
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1">
                {t('form.emergencyContactEmail')}
              </label>
              <Controller
                name={`emergencyContacts.${index}.email`}
                control={control}
                render={({ field: f }) => (
                  <input
                    {...f}
                    type="email"
                    className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                )}
              />
            </div>
          </div>

          {/* Address */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">
              {t('form.emergencyContactAddress')}
            </label>
            <Controller
              name={`emergencyContacts.${index}.address`}
              control={control}
              render={({ field: f }) => (
                <input
                  {...f}
                  type="text"
                  className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              )}
            />
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={() =>
          append({ fullName: '', relationship: '', phone: '', email: '', isPrimary: false })
        }
        className="text-sm text-primary hover:text-primary-hover font-medium transition-colors"
      >
        + {t('form.addAnotherContact')}
      </button>

      {errors.emergencyContacts?.root && (
        <p className="text-xs text-red-500">{errors.emergencyContacts.root.message}</p>
      )}
    </div>
  );
}
