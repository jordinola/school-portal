'use client';

import { useLanguageStore } from '@/store/languageStore';
import { SUPPORTED_LANGUAGES, LANGUAGE_LABELS } from '@/lib/i18n';
import i18n from '@/lib/i18n';

export function LanguageSelector() {
  const { language, setLanguage } = useLanguageStore();

  const handleChange = (lang: (typeof SUPPORTED_LANGUAGES)[number]) => {
    setLanguage(lang);
    i18n.changeLanguage(lang);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('lang', lang);
    }
  };

  return (
    <div className="flex items-center gap-1">
      {SUPPORTED_LANGUAGES.map((lang) => {
        const { label, flag } = LANGUAGE_LABELS[lang];
        return (
          <button
            key={lang}
            type="button"
            onClick={() => handleChange(lang)}
            title={label}
            className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
              language === lang
                ? 'bg-primary text-white'
                : 'text-text-muted hover:bg-bg-subtle hover:text-text-secondary'
            }`}
          >
            {flag} {lang.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
