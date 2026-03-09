'use client';

import { useTranslation } from 'react-i18next';

export default function Footer() {
  const { t } = useTranslation('common');

  return (
    <footer className="h-12 bg-bg-surface border-t border-border flex items-center justify-center px-6">
      <p className="text-xs text-text-muted">
        {t('allRights', { year: new Date().getFullYear() })}
      </p>
    </footer>
  );
}
