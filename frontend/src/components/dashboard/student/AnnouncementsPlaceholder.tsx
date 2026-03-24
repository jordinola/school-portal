'use client';

import { useTranslation } from 'react-i18next';

export function AnnouncementsPlaceholder() {
  const { t } = useTranslation('dashboard');

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-8 flex flex-col items-center justify-center gap-3 text-center">
      <span className="text-4xl" aria-hidden="true">📣</span>
      <div>
        <p className="font-semibold text-gray-700">{t('announcements')}</p>
        <p className="text-sm text-gray-400 mt-1">{t('announcementsComingSoon')}</p>
      </div>
    </div>
  );
}
