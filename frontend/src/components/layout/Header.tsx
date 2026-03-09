"use client";

import { useTranslation } from 'react-i18next';
import { useAuthStore } from "@/store/authStore";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { LanguageSelector } from "@/components/layout/LanguageSelector";

export default function Header() {
  const { user, logout } = useAuthStore();
  const { t } = useTranslation(['nav', 'common']);

  return (
    <header className="h-16 bg-bg-surface border-b border-border flex items-center justify-between px-6 fixed top-0 right-0 left-64 z-10">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-semibold text-text-primary">{t('nav:appName')}</h1>
      </div>

      <div className="flex items-center gap-4">
        <div className="text-sm text-text-secondary">
          <span className="font-medium">{user?.name ?? t('common:guest')}</span>
          {user?.roles?.[0] && (
            <span className="ml-2 px-2 py-0.5 bg-primary-subtle text-primary-text rounded-full text-xs capitalize">
              {user.roles[0]}
            </span>
          )}
        </div>
        <ThemeToggle />
        <LanguageSelector />
        <NotificationBell />
        <button
          onClick={logout}
          className="text-sm text-text-secondary hover:text-red-600 transition-colors"
        >
          {t('nav:logout')}
        </button>
      </div>
    </header>
  );
}
