'use client';

import { useTranslation } from 'react-i18next';

type StatusFilter = 'All' | 'Active' | 'Inactive';

interface CourseFiltersProps {
  search: string;
  status: StatusFilter;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: StatusFilter) => void;
}

export function CourseFilters({
  search,
  status,
  onSearchChange,
  onStatusChange,
}: CourseFiltersProps) {
  const { t } = useTranslation('courses');
  const { t: tCommon } = useTranslation('common');

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      {/* Search */}
      <div className="relative flex-1">
        <svg
          className="pointer-events-none absolute inset-y-0 left-3 h-full w-4 text-text-muted"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-4.35-4.35M17 11A6 6 0 1 0 5 11a6 6 0 0 0 12 0z"
          />
        </svg>
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchPlaceholder')}
          className="w-full rounded-lg border border-border py-2 pl-9 pr-3 text-sm bg-bg-surface text-text-primary focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>

      {/* Status filter */}
      <select
        value={status}
        onChange={(e) => onStatusChange(e.target.value as StatusFilter)}
        aria-label={tCommon('status')}
        className="rounded-lg border border-border bg-bg-surface px-3 py-2 text-sm text-text-primary focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        <option value="All">{t('allDepartments')}</option>
        <option value="Active">{tCommon('active')}</option>
        <option value="Inactive">{tCommon('inactive')}</option>
      </select>
    </div>
  );
}
