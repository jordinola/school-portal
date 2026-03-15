'use client';
import { useTranslation } from 'react-i18next';
import { Student } from '@/types/student';

export function OverviewTab({ student }: { student: Student }) {
  const { t } = useTranslation('students');
  const rows: [string, string][] = [
    [t('email'), student.user.email],
    [t('username'), student.user.username],
    [t('phone'), student.user.phoneNumber ?? '—'],
    [t('enrollmentDate'), new Date(student.enrollmentDate).toLocaleDateString()],
    [t('bloodGroup'), student.bloodGroup ?? '—'],
    [t('emergencyContact'), student.emergencyContactName ?? '—'],
    [t('emergencyPhone'), student.emergencyContactPhone ?? '—'],
    [t('relationship'), student.emergencyContactRelationship ?? '—'],
  ];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
      {rows.map(([label, value]) => (
        <div key={label}>
          <p className="text-xs text-text-muted uppercase tracking-wider">{label}</p>
          {label === t('username') ? (
            <code className="mt-1 text-sm font-medium text-text-primary bg-bg-subtle px-2 py-0.5 rounded">
              {value}
            </code>
          ) : (
            <p className="mt-1 text-sm font-medium text-text-primary">{value}</p>
          )}
        </div>
      ))}
    </div>
  );
}
