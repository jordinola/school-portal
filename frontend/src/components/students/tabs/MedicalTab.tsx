'use client';
import { useTranslation } from 'react-i18next';
import { Student } from '@/types/student';

interface Props { student: Student; canView: boolean; }

export function MedicalTab({ student, canView }: Props) {
  const { t } = useTranslation('students');
  if (!canView) {
    return <p className="text-center text-text-muted py-8">{t('medicalRestricted')}</p>;
  }
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-text-muted uppercase tracking-wider">{t('medicalConditions')}</p>
        <p className="mt-1 text-sm text-text-primary">{student.medicalConditions ?? t('noneReported')}</p>
      </div>
      <div>
        <p className="text-xs text-text-muted uppercase tracking-wider">{t('allergies')}</p>
        <p className="mt-1 text-sm text-text-primary">{student.allergies ?? t('noneReported')}</p>
      </div>
    </div>
  );
}
