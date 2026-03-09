'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ProfileForm } from '@/components/profile/ProfileForm';
import { ChangePasswordForm } from '@/components/profile/ChangePasswordForm';

export default function SettingsPage() {
  const { t } = useTranslation('settings');

  const tabs = [
    { key: 'profile', label: t('profile') },
    { key: 'changePassword', label: t('changePassword') },
  ] as const;

  type TabKey = (typeof tabs)[number]['key'];

  const [activeTab, setActiveTab] = useState<TabKey>('profile');

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>

      {/* Tab navigation */}
      <div className="border-b border-border">
        <nav className="-mb-px flex gap-6" aria-label="Settings tabs">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              aria-current={activeTab === tab.key ? 'page' : undefined}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.key
                  ? 'border-primary text-primary-text'
                  : 'border-transparent text-text-muted hover:text-text-secondary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab content */}
      <div className="bg-bg-surface rounded-xl shadow-sm border border-border-subtle p-6">
        {activeTab === 'profile' && <ProfileForm />}
        {activeTab === 'changePassword' && <ChangePasswordForm />}
      </div>
    </div>
  );
}
