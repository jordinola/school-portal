'use client';

import { Fragment, useState } from 'react';
import { useForm, FieldPath } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { CreateStudentPayload, AddStudentResponse } from '@/types/student';
import { createStudent } from '@/lib/students.api';
import { PersonalInfoStep } from './steps/PersonalInfoStep';
import { EmergencyContactsStep } from './steps/EmergencyContactsStep';
import { HealthInfoStep } from './steps/HealthInfoStep';
import { ReviewStep } from './steps/ReviewStep';

interface AddStudentModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void; // called after successful create to trigger list refresh
}

const STEPS = ['personal', 'emergency', 'health', 'review'] as const;
type StepKey = (typeof STEPS)[number];

function parseApiError(err: unknown): string {
  if (
    err &&
    typeof err === 'object' &&
    'response' in err &&
    err.response &&
    typeof err.response === 'object' &&
    'data' in err.response &&
    err.response.data &&
    typeof err.response.data === 'object' &&
    'error' in err.response.data
  ) {
    return String((err.response.data as { error: string }).error);
  }
  return 'Unknown error';
}

export function AddStudentModal({ open, onClose, onSuccess }: AddStudentModalProps) {
  const { t } = useTranslation('students');
  const [currentStep, setCurrentStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [successResult, setSuccessResult] = useState<AddStudentResponse | null>(null);
  const [passwordCopied, setPasswordCopied] = useState(false);

  const form = useForm<CreateStudentPayload>({
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phoneNumber: '',
      dateOfBirth: '',
      gender: undefined,
      address: '',
      city: '',
      state: '',
      postalCode: '',
      country: '',
      nationality: '',
      profilePictureUrl: '',
      studentNumber: '',
      enrollmentDate: new Date().toISOString().split('T')[0],
      currentGradeLevel: '',
      section: '',
      status: 'Active',
      academicYearId: undefined,
      emergencyContacts: [{ fullName: '', relationship: '', phone: '', email: '', isPrimary: true }],
      bloodType: '',
      allergies: '',
      medicalConditions: '',
      medications: [],
      doctorName: '',
      doctorPhone: '',
      insuranceProvider: '',
      insurancePolicyNumber: '',
      activityRestrictions: '',
    },
    mode: 'onTouched',
  });

  const { control, formState: { errors }, watch, handleSubmit, setError, trigger, getValues } = form;

  if (!open) return null;

  const stepLabels: Record<StepKey, string> = {
    personal: t('steps.personal'),
    emergency: t('steps.emergency'),
    health: t('steps.health'),
    review: t('steps.review'),
  };

  const handleNext = async () => {
    let fieldsToValidate: FieldPath<CreateStudentPayload>[] = [];
    if (currentStep === 0) {
      fieldsToValidate = ['firstName', 'lastName', 'email', 'dateOfBirth'];
    } else if (currentStep === 1) {
      const contacts = getValues('emergencyContacts') ?? [];
      fieldsToValidate = contacts.flatMap((_, i) => [
        `emergencyContacts.${i}.fullName` as FieldPath<CreateStudentPayload>,
        `emergencyContacts.${i}.relationship` as FieldPath<CreateStudentPayload>,
        `emergencyContacts.${i}.phone` as FieldPath<CreateStudentPayload>,
      ]);
    }
    if (fieldsToValidate.length > 0) {
      const valid = await trigger(fieldsToValidate);
      if (!valid) return;
    }
    setCurrentStep((s) => s + 1);
  };

  const onSubmit = async (data: CreateStudentPayload) => {
    setSubmitting(true);
    try {
      const result = await createStudent(data);
      setSuccessResult(result);
    } catch (err: unknown) {
      const message = parseApiError(err);
      setError('root', { message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyPassword = async () => {
    if (!successResult) return;
    try {
      await navigator.clipboard.writeText(successResult.tempPassword);
      setPasswordCopied(true);
      setTimeout(() => setPasswordCopied(false), 2000);
    } catch {
      // fallback — do nothing if clipboard is unavailable
    }
  };

  const handleClose = () => {
    if (submitting) return;
    if (successResult) {
      onSuccess();
    }
    onClose();
  };

  const renderStep = () => {
    const stepKey = STEPS[currentStep];
    switch (stepKey) {
      case 'personal':
        return <PersonalInfoStep control={control} errors={errors} />;
      case 'emergency':
        return <EmergencyContactsStep control={control} errors={errors} />;
      case 'health':
        return <HealthInfoStep control={control} errors={errors} />;
      case 'review':
        return <ReviewStep watch={watch} />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50"
        onClick={handleClose}
      />

      {/* Dialog */}
      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-lg font-semibold text-text-primary">
            {t('addStudentTitle')}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="text-text-secondary hover:text-text-primary transition-colors disabled:opacity-50"
            aria-label={t('actions.close')}
          >
            <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>

        {/* Success State */}
        {successResult ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            <div className="rounded-lg bg-green-50 border border-green-200 p-4">
              <p className="text-sm font-semibold text-green-800">{t('success.studentCreated')}</p>
              <p className="text-sm text-green-700 mt-1">
                {successResult.user.firstName} {successResult.user.lastName} —{' '}
                {successResult.user.email}
              </p>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-2">
              <p className="text-sm font-semibold text-amber-800">{t('success.tempPasswordLabel')}</p>
              <div className="flex items-center gap-3">
                <code className="flex-1 font-mono text-sm bg-white border border-amber-200 rounded px-3 py-2 text-amber-900">
                  {successResult.tempPassword}
                </code>
                <button
                  type="button"
                  onClick={handleCopyPassword}
                  className="shrink-0 rounded-lg bg-amber-600 px-3 py-2 text-xs font-medium text-white hover:bg-amber-700 transition-colors"
                >
                  {passwordCopied ? t('success.passwordCopied') : t('success.copyPassword')}
                </button>
              </div>
              <p className="text-xs text-amber-700">{t('success.tempPasswordWarning')}</p>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
              >
                {t('actions.close')}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Step indicator */}
            <div className="px-6 pt-4 pb-1">
              <div className="flex items-center">
                {STEPS.map((step, idx) => (
                  <Fragment key={step}>
                    <div
                      className={`flex items-center justify-center w-7 h-7 rounded-full text-xs font-medium shrink-0 transition-colors ${
                        idx < currentStep
                          ? 'bg-primary text-white'
                          : idx === currentStep
                            ? 'bg-primary text-white ring-2 ring-primary/30'
                            : 'bg-bg-subtle text-text-secondary'
                      }`}
                    >
                      {idx < currentStep ? (
                        <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none">
                          <path d="M10 3L5 8.5 2 5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : (
                        idx + 1
                      )}
                    </div>
                    {idx < STEPS.length - 1 && (
                      <div
                        className={`flex-1 h-px ${idx < currentStep ? 'bg-primary' : 'bg-border-subtle'}`}
                      />
                    )}
                  </Fragment>
                ))}
              </div>
              <p className="mt-2 text-xs text-text-secondary">
                {currentStep + 1} / {STEPS.length}{' '}
                <span className="font-medium text-text-primary">
                  — {stepLabels[STEPS[currentStep]]}
                </span>
              </p>
            </div>

            {/* Step content */}
            <form onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-4">
                {errors.root && (
                  <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                    <p className="text-sm text-red-700">{errors.root.message}</p>
                  </div>
                )}
                {renderStep()}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between px-6 py-4 border-t border-border-subtle bg-bg-surface">
                <button
                  type="button"
                  onClick={() => setCurrentStep((s) => s - 1)}
                  disabled={currentStep === 0 || submitting}
                  className="rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-primary hover:bg-bg-subtle transition-colors disabled:opacity-40"
                >
                  {t('actions.back')}
                </button>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={submitting}
                    className="rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-primary hover:bg-bg-subtle transition-colors disabled:opacity-40"
                  >
                    {t('actions.cancel')}
                  </button>

                  {currentStep < STEPS.length - 1 ? (
                    <button
                      type="button"
                      onClick={handleNext}
                      className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
                    >
                      {t('actions.next')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => { void handleSubmit(onSubmit)(); }}
                      className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors disabled:opacity-60"
                    >
                      {submitting ? '...' : t('actions.submit')}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
