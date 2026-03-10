'use client';

import { Controller, Control, FieldErrors, useFieldArray } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { CreateStudentPayload } from '@/types/student';

interface HealthInfoStepProps {
  control: Control<CreateStudentPayload>;
  errors: FieldErrors<CreateStudentPayload>;
}

export function HealthInfoStep({ control, errors }: HealthInfoStepProps) {
  const { t } = useTranslation('students');

  const { fields: medFields, append: appendMed, remove: removeMed } = useFieldArray({
    control,
    name: 'medications',
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Blood Type */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.bloodType')}
          </label>
          <Controller
            name="bloodType"
            control={control}
            render={({ field }) => (
              <select
                {...field}
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">—</option>
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
              </select>
            )}
          />
        </div>

        {/* Doctor Name */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.doctorName')}
          </label>
          <Controller
            name="doctorName"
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

      {/* Allergies */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          {t('form.allergies')}
        </label>
        <Controller
          name="allergies"
          control={control}
          render={({ field }) => (
            <textarea
              {...field}
              rows={3}
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
            />
          )}
        />
      </div>

      {/* Medical Conditions */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          {t('form.medicalConditions')}
        </label>
        <Controller
          name="medicalConditions"
          control={control}
          render={({ field }) => (
            <textarea
              {...field}
              rows={3}
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
            />
          )}
        />
      </div>

      {/* Medications (dynamic array) */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-2">
          {t('form.medications')}
        </label>
        <div className="space-y-3">
          {medFields.map((field, index) => (
            <div key={field.id} className="rounded-lg border border-border-subtle p-3">
              <div className="grid grid-cols-3 gap-3 mb-2">
                <div>
                  <label className="block text-xs font-medium text-text-primary mb-1">
                    {t('form.medicationName')} <span className="text-red-500">*</span>
                  </label>
                  <Controller
                    name={`medications.${index}.name`}
                    control={control}
                    render={({ field: f }) => (
                      <input
                        {...f}
                        type="text"
                        className="w-full rounded-lg border border-border-subtle px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    )}
                  />
                  {errors.medications?.[index]?.name && (
                    <p className="mt-1 text-xs text-red-500">
                      {errors.medications[index]?.name?.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-text-primary mb-1">
                    {t('form.medicationDosage')} <span className="text-red-500">*</span>
                  </label>
                  <Controller
                    name={`medications.${index}.dosage`}
                    control={control}
                    render={({ field: f }) => (
                      <input
                        {...f}
                        type="text"
                        className="w-full rounded-lg border border-border-subtle px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    )}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-text-primary mb-1">
                    {t('form.medicationFrequency')} <span className="text-red-500">*</span>
                  </label>
                  <Controller
                    name={`medications.${index}.frequency`}
                    control={control}
                    render={({ field: f }) => (
                      <input
                        {...f}
                        type="text"
                        className="w-full rounded-lg border border-border-subtle px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    )}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => removeMed(index)}
                className="text-xs text-red-500 hover:text-red-700 transition-colors"
              >
                {t('form.removeMedication')}
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => appendMed({ name: '', dosage: '', frequency: '' })}
            className="text-sm text-primary hover:text-primary-hover font-medium transition-colors"
          >
            + {t('form.addMedication')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Doctor Phone */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.doctorPhone')}
          </label>
          <Controller
            name="doctorPhone"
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

        {/* Insurance Provider */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.insuranceProvider')}
          </label>
          <Controller
            name="insuranceProvider"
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

      {/* Insurance Policy Number */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          {t('form.insurancePolicyNumber')}
        </label>
        <Controller
          name="insurancePolicyNumber"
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

      {/* Activity Restrictions */}
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          {t('form.activityRestrictions')}
        </label>
        <Controller
          name="activityRestrictions"
          control={control}
          render={({ field }) => (
            <textarea
              {...field}
              rows={3}
              className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
            />
          )}
        />
      </div>
    </div>
  );
}
