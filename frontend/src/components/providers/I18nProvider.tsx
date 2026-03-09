'use client';

import { useEffect } from 'react';
import '@/lib/i18n'; // side-effect import initializes i18next
import { useLanguageStore } from '@/store/languageStore';
import i18n from '@/lib/i18n';

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const language = useLanguageStore((s) => s.language);

  useEffect(() => {
    if (i18n.language !== language) {
      i18n.changeLanguage(language);
    }
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('lang', language);
    }
  }, [language]);

  return <>{children}</>;
}
