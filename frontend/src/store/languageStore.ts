import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SupportedLanguage } from '@/lib/i18n';

interface LanguageState {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: 'es',
      setLanguage: (language) => {
        // Keep localStorage key in sync with i18next detector
        if (typeof window !== 'undefined') {
          localStorage.setItem('i18n-language', language);
        }
        set({ language });
      },
    }),
    {
      name: 'language-storage',
    }
  )
);
