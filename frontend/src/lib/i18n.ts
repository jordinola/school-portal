import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import resourcesToBackend from 'i18next-resources-to-backend';

export const SUPPORTED_LANGUAGES = ['es', 'en', 'fr'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const LANGUAGE_LABELS: Record<SupportedLanguage, { label: string; flag: string }> = {
  es: { label: 'Español', flag: '🇵🇪' },
  en: { label: 'English', flag: '🇬🇧' },
  fr: { label: 'Français', flag: '🇫🇷' },
};

export const NAMESPACES = [
  'common', 'nav', 'auth', 'dashboard',
  'students', 'teachers', 'courses', 'grades',
  'attendance', 'announcements', 'messages',
  'calendar', 'settings', 'materials', 'gradeLevels',
  'classes',
] as const;

export type Namespace = (typeof NAMESPACES)[number];

i18n
  .use(LanguageDetector)
  .use(resourcesToBackend(
    (language: string, namespace: string) =>
      fetch(`/locales/${language}/${namespace}.json`).then((r) => r.json())
  ))
  .use(initReactI18next)
  .init({
    fallbackLng: 'es',
    defaultNS: 'common',
    ns: NAMESPACES,
    supportedLngs: SUPPORTED_LANGUAGES,

    detection: {
      // Check localStorage first (key set by our languageStore),
      // fall back to browser language, then default to 'es'.
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'i18n-language',
      caches: ['localStorage'],
    },

    interpolation: {
      escapeValue: false, // React already escapes
    },

    react: {
      useSuspense: false, // Prevents SSR suspense boundary issues
    },
  });

export default i18n;
