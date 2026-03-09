'use client';

import { useTranslation } from 'react-i18next';
import { useLanguageStore } from '@/store/languageStore';
import { SUPPORTED_LANGUAGES, LANGUAGE_LABELS, type SupportedLanguage } from '@/lib/i18n';

export function LanguageSelector() {
  const { i18n } = useTranslation();
  const { language, setLanguage } = useLanguageStore();

  const handleChange = (lang: SupportedLanguage) => {
    setLanguage(lang);
    i18n.changeLanguage(lang);
    // Keep the <html lang> attribute in sync (layout.tsx is static server-rendered)
    document.documentElement.setAttribute('lang', lang);
  };

  return (
    <div className="relative">
      <select
        value={language}
        onChange={(e) => handleChange(e.target.value as SupportedLanguage)}
        className="rounded-lg border border-border bg-bg-surface px-2 py-1 text-sm text-text-secondary focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
        aria-label="Select language"
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang} value={lang}>
            {LANGUAGE_LABELS[lang].flag} {LANGUAGE_LABELS[lang].label}
          </option>
        ))}
      </select>
    </div>
  );
}
