'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import type { SessionMaterial } from '@/types/classSession';

interface Props {
  materials: SessionMaterial[];
  classId: number;
  sessionId: number;
}

export default function SessionMaterials({ materials, classId, sessionId }: Props) {
  const { t } = useTranslation('classes');

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">{t('materials')}</h3>
        <Link
          href={`/materials/new?classId=${classId}&classSessionId=${sessionId}`}
          className="text-xs font-medium text-blue-600 hover:underline"
        >
          {t('addMaterial')}
        </Link>
      </div>

      {materials.length === 0 ? (
        <p className="text-sm text-gray-400">{t('noMaterials')}</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-md border border-gray-200 overflow-hidden">
          {materials.map((m) => (
            <li key={m.materialId} className="px-3 py-2 flex items-center gap-2">
              <span className="text-xs font-medium text-gray-500 uppercase">{m.materialType}</span>
              <span className="text-sm text-gray-800">{m.title}</span>
              {(m.fileUrl || m.externalUrl) && (
                <a
                  href={m.fileUrl ?? m.externalUrl ?? '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto text-xs text-blue-600 hover:underline"
                >
                  {t('openMaterial')}
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
