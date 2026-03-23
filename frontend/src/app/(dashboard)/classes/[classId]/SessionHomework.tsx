'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import type { SessionAssignment } from '@/types/classSession';

interface Props {
  assignments: SessionAssignment[];
  classId: number;
  sessionId: number;
}

export default function SessionHomework({ assignments, classId, sessionId }: Props) {
  const { t } = useTranslation('classes');

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">{t('homework')}</h3>
        <Link
          href={`/assignments/new?classId=${classId}&classSessionId=${sessionId}&assignmentType=Homework`}
          className="text-xs font-medium text-blue-600 hover:underline"
        >
          {t('addHomework')}
        </Link>
      </div>

      {assignments.length === 0 ? (
        <p className="text-sm text-gray-400">{t('noHomework')}</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-md border border-gray-200 overflow-hidden">
          {assignments.map((a) => (
            <li key={a.assignmentId} className="px-3 py-2">
              <div className="text-sm font-medium text-gray-800">{a.title}</div>
              {a.dueDate && (
                <div className="text-xs text-gray-500 mt-0.5">
                  {t('dueDate')} {new Date(a.dueDate).toLocaleDateString()}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
