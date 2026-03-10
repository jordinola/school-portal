'use client';

import { UseFormWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { CreateStudentPayload } from '@/types/student';

interface ReviewStepProps {
  watch: UseFormWatch<CreateStudentPayload>;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border-subtle p-4">
      <h3 className="text-sm font-semibold text-text-primary mb-3">{title}</h3>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex gap-2 text-sm">
      <span className="text-text-secondary min-w-[140px]">{label}:</span>
      <span className="text-text-primary">{value}</span>
    </div>
  );
}

export function ReviewStep({ watch }: ReviewStepProps) {
  const { t } = useTranslation('students');
  const data = watch();

  return (
    <div className="space-y-4">
      {/* Personal */}
      <Section title={t('review.personalSection')}>
        <Row label={t('form.firstName')} value={data.firstName} />
        <Row label={t('form.lastName')} value={data.lastName} />
        <Row label={t('form.email')} value={data.email} />
        <Row label={t('form.phone')} value={data.phoneNumber} />
        <Row label={t('form.dateOfBirth')} value={data.dateOfBirth} />
        <Row label={t('form.gender')} value={data.gender} />
        <Row label={t('form.address')} value={data.address} />
        <Row label={t('form.city')} value={data.city} />
        <Row label={t('form.state')} value={data.state} />
        <Row label={t('form.postalCode')} value={data.postalCode} />
        <Row label={t('form.country')} value={data.country} />
        <Row label={t('form.nationality')} value={data.nationality} />
      </Section>

      {/* Academic */}
      <Section title={t('review.academicSection')}>
        <Row
          label={t('studentNumber')}
          value={data.studentNumber || t('review.studentNumberAuto')}
        />
        <Row label={t('form.enrollmentDate')} value={data.enrollmentDate} />
        <Row
          label={t('form.gradeLevel')}
          value={data.currentGradeLevel || t('review.gradeLevelAuto')}
        />
        <Row label={t('form.section')} value={data.section} />
        <Row label={t('form.enrollmentStatus')} value={data.status} />
      </Section>

      {/* Emergency Contacts */}
      <Section title={t('review.emergencySection')}>
        {(data.emergencyContacts ?? []).map((contact, i) => (
          <div key={i} className="pb-2 border-b border-border-subtle last:border-0 last:pb-0">
            <p className="text-sm font-medium text-text-primary">
              {contact.fullName}
              {contact.isPrimary && (
                <span className="ml-2 text-xs text-primary font-normal">
                  ({t('form.primaryContact')})
                </span>
              )}
            </p>
            <p className="text-xs text-text-secondary">
              {contact.relationship} · {contact.phone}
            </p>
            {contact.email && (
              <p className="text-xs text-text-secondary">{contact.email}</p>
            )}
          </div>
        ))}
      </Section>

      {/* Health */}
      <Section title={t('review.healthSection')}>
        <Row label={t('form.bloodType')} value={data.bloodType} />
        <Row label={t('form.allergies')} value={data.allergies} />
        <Row label={t('form.medicalConditions')} value={data.medicalConditions} />
        <Row label={t('form.doctorName')} value={data.doctorName} />
        <Row label={t('form.doctorPhone')} value={data.doctorPhone} />
        <Row label={t('form.insuranceProvider')} value={data.insuranceProvider} />
        <Row label={t('form.insurancePolicyNumber')} value={data.insurancePolicyNumber} />
        <Row label={t('form.activityRestrictions')} value={data.activityRestrictions} />
        {data.medications && data.medications.length > 0 ? (
          <div className="text-sm">
            <span className="text-text-secondary">{t('form.medications')}:</span>
            <ul className="mt-1 space-y-1">
              {data.medications.map((med, i) => (
                <li key={i} className="text-text-primary text-xs ml-2">
                  {med.name} — {med.dosage} — {med.frequency}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <Row label={t('form.medications')} value={t('review.noMedications')} />
        )}
      </Section>
    </div>
  );
}
