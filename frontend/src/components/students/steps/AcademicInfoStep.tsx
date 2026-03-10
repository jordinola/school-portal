'use client';

import { useMemo, useEffect, useState } from 'react';
import { Controller, Control, FieldErrors, UseFormWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { CreateStudentPayload } from '@/types/student';

interface AcademicYear {
  academicYearId: number;
  yearName: string;
  isCurrent: boolean;
}

interface AcademicInfoStepProps {
  control: Control<CreateStudentPayload>;
  errors: FieldErrors<CreateStudentPayload>;
  watch: UseFormWatch<CreateStudentPayload>;
}

function calculateGradeLevelFromDob(dateOfBirth: string): string | null {
  if (!dateOfBirth) return null;
  const cutoff = new Date(new Date().getFullYear(), 8, 1); // Sept 1
  const dob = new Date(dateOfBirth);
  if (isNaN(dob.getTime())) return null;
  const age = Math.floor((cutoff.getTime() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
  if (age === 5) return 'K';
  if (age >= 6 && age <= 17) return String(age - 5);
  return null;
}

export function AcademicInfoStep({ control, errors, watch }: AcademicInfoStepProps) {
  const { t } = useTranslation('students');
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);

  const dateOfBirth = watch('dateOfBirth');

  const calculatedGrade = useMemo(
    () => calculateGradeLevelFromDob(dateOfBirth),
    [dateOfBirth],
  );

  useEffect(() => {
    apiClient
      .get<{ data: AcademicYear[] }>('/api/academic-years')
      .then((res) => setAcademicYears(res.data?.data ?? []))
      .catch(() => {
        // Non-critical — academic year is optional
      });
  }, []);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Student Number */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.studentNumber')}
          </label>
          <Controller
            name="studentNumber"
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

        {/* Enrollment Date */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.enrollmentDate')} <span className="text-red-500">*</span>
          </label>
          <Controller
            name="enrollmentDate"
            control={control}
            render={({ field }) => (
              <input
                {...field}
                type="date"
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            )}
          />
          {errors.enrollmentDate && (
            <p className="mt-1 text-xs text-red-500">{errors.enrollmentDate.message}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Grade Level */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.gradeLevelOverride')}
          </label>
          <Controller
            name="currentGradeLevel"
            control={control}
            render={({ field }) => (
              <input
                {...field}
                type="text"
                placeholder={
                  calculatedGrade
                    ? `${t('form.gradeLevel')}: ${calculatedGrade}`
                    : t('form.gradeLevel')
                }
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            )}
          />
          {calculatedGrade && (
            <p className="mt-1 text-xs text-text-secondary">
              {t('review.gradeLevelAuto')}: <strong>{calculatedGrade}</strong>
            </p>
          )}
        </div>

        {/* Section */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.section')}
          </label>
          <Controller
            name="section"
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
        {/* Status */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.enrollmentStatus')}
          </label>
          <Controller
            name="status"
            control={control}
            render={({ field }) => (
              <select
                {...field}
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="Active">{t('form.statusActive')}</option>
                <option value="Inactive">{t('form.statusInactive')}</option>
                <option value="Graduated">{t('form.statusGraduated')}</option>
                <option value="Transferred">{t('form.statusTransferred')}</option>
                <option value="Dropped">{t('form.statusDropped')}</option>
                <option value="Suspended">{t('form.statusSuspended')}</option>
              </select>
            )}
          />
        </div>

        {/* Academic Year */}
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            {t('form.academicYear')}
          </label>
          <Controller
            name="academicYearId"
            control={control}
            render={({ field }) => (
              <select
                value={field.value ?? ''}
                onChange={(e) =>
                  field.onChange(e.target.value ? Number(e.target.value) : undefined)
                }
                className="w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">—</option>
                {academicYears.map((ay) => (
                  <option key={ay.academicYearId} value={ay.academicYearId}>
                    {ay.yearName}
                    {ay.isCurrent ? ' (current)' : ''}
                  </option>
                ))}
              </select>
            )}
          />
        </div>
      </div>
    </div>
  );
}
