'use client';

import { useCallback, useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Alert } from '@/components/ui/Alert';
import type { Announcement } from '@/types/announcement';
import { formatDistanceToNow } from 'date-fns';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type TargetRole = 'All' | 'Administrator' | 'Teacher' | 'Student' | 'Parent';

interface AnnouncementFormValues {
  title: string;
  content: string;
  targetRole: TargetRole;
  expiresAt?: string;
}

// ---------------------------------------------------------------------------
// Validation schema
// ---------------------------------------------------------------------------

const announcementSchema = yup.object({
  title: yup.string().required('Title is required').max(200, 'Title must be at most 200 characters'),
  content: yup.string().required('Content is required'),
  targetRole: yup
    .mixed<TargetRole>()
    .oneOf(['All', 'Administrator', 'Teacher', 'Student', 'Parent'])
    .required(),
  expiresAt: yup.string().optional(),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Map a targetRole string to a Badge variant. */
function roleBadgeVariant(role?: string): 'blue' | 'green' | 'yellow' | 'red' | 'gray' {
  switch (role) {
    case 'Administrator':
      return 'red';
    case 'Teacher':
      return 'blue';
    case 'Student':
      return 'green';
    case 'Parent':
      return 'yellow';
    default:
      return 'gray';
  }
}

/** Truncate text to a given character length. */
function truncate(text: string, maxLength = 200): string {
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
}

// ---------------------------------------------------------------------------
// AnnouncementCard sub-component
// ---------------------------------------------------------------------------

interface AnnouncementCardProps {
  announcement: Announcement;
}

function AnnouncementCard({ announcement }: AnnouncementCardProps) {
  const { t } = useTranslation('announcements');

  const authorName = announcement.author
    ? `${announcement.author.firstName} ${announcement.author.lastName}`
    : t('system');

  const timeAgo = formatDistanceToNow(new Date(announcement.createdAt), { addSuffix: true });

  return (
    <article className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-5 space-y-3 hover:shadow-md transition-shadow">
      {/* Header row */}
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-base font-semibold text-text-primary leading-snug flex-1">
          {announcement.title}
        </h2>
        {announcement.targetRole && announcement.targetRole !== 'All' && (
          <Badge
            variant={roleBadgeVariant(announcement.targetRole)}
            label={announcement.targetRole}
          />
        )}
        {(!announcement.targetRole || announcement.targetRole === 'All') && (
          <Badge variant="gray" label={t('audiences.All')} />
        )}
      </div>

      {/* Body */}
      <p className="text-sm text-text-secondary leading-relaxed">
        {truncate(announcement.content)}
      </p>

      {/* Class tag */}
      {announcement.class && (
        <div className="flex items-center gap-1.5">
          <svg
            className="h-3.5 w-3.5 text-text-muted"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
            />
          </svg>
          <span className="text-xs text-text-muted">{announcement.class.className}</span>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-1 border-t border-border-subtle">
        <span className="text-xs text-text-muted">
          {t('postedBy', { name: authorName })}
        </span>
        <span className="text-xs text-text-muted">{timeAgo}</span>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// New Announcement Modal
// ---------------------------------------------------------------------------

interface NewAnnouncementModalProps {
  onClose: () => void;
  onCreated: () => void;
}

function NewAnnouncementModal({ onClose, onCreated }: NewAnnouncementModalProps) {
  const { t } = useTranslation('announcements');
  const { t: tCommon } = useTranslation('common');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AnnouncementFormValues>({
    resolver: yupResolver(announcementSchema) as unknown as Resolver<AnnouncementFormValues>,
    defaultValues: { targetRole: 'All' },
  });

  const onSubmit = async (values: AnnouncementFormValues) => {
    setSubmitError(null);
    try {
      const payload: Record<string, unknown> = {
        title: values.title,
        content: values.content,
        targetRole: values.targetRole,
      };
      if (values.expiresAt) {
        payload.expiresAt = values.expiresAt;
      }
      await apiClient.post('/api/announcements', payload);
      onCreated();
    } catch {
      setSubmitError(t('createError'));
    }
  };

  return (
    /* Backdrop */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="w-full max-w-lg bg-bg-surface rounded-2xl shadow-xl">
        {/* Modal header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 id="modal-title" className="text-lg font-semibold text-text-primary">
            {t('modalTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-text-muted hover:bg-bg-subtle hover:text-text-secondary transition-colors"
            aria-label="Close modal"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="px-6 py-5 space-y-4">
          {submitError && <Alert variant="error" message={submitError} />}

          {/* Title */}
          <div>
            <label
              htmlFor="ann-title"
              className="block text-sm font-medium text-text-secondary mb-1"
            >
              {t('announcementTitle')} <span className="text-red-500">*</span>
            </label>
            <input
              id="ann-title"
              type="text"
              {...register('title')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-text-primary placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder={t('titlePlaceholder')}
            />
            {errors.title && (
              <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>
            )}
          </div>

          {/* Content */}
          <div>
            <label
              htmlFor="ann-content"
              className="block text-sm font-medium text-text-secondary mb-1"
            >
              {t('content')} <span className="text-red-500">*</span>
            </label>
            <textarea
              id="ann-content"
              rows={5}
              {...register('content')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-text-primary placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
              placeholder={t('contentPlaceholder')}
            />
            {errors.content && (
              <p className="mt-1 text-xs text-red-600">{errors.content.message}</p>
            )}
          </div>

          {/* Target Role */}
          <div>
            <label
              htmlFor="ann-targetRole"
              className="block text-sm font-medium text-text-secondary mb-1"
            >
              {t('audience')}
            </label>
            <select
              id="ann-targetRole"
              {...register('targetRole')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-text-primary focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-bg-surface"
            >
              <option value="All">{t('audiences.All')}</option>
              <option value="Administrator">{t('audiences.Administrator')}</option>
              <option value="Teacher">{t('audiences.Teacher')}</option>
              <option value="Student">{t('audiences.Student')}</option>
              <option value="Parent">{t('audiences.Parent')}</option>
            </select>
            {errors.targetRole && (
              <p className="mt-1 text-xs text-red-600">{errors.targetRole.message}</p>
            )}
          </div>

          {/* Expires At */}
          <div>
            <label
              htmlFor="ann-expiresAt"
              className="block text-sm font-medium text-text-secondary mb-1"
            >
              {t('expiresAt')}{' '}
              <span className="text-xs font-normal text-text-muted">({tCommon('optional')})</span>
            </label>
            <input
              id="ann-expiresAt"
              type="date"
              {...register('expiresAt')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-text-primary focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors"
            >
              {tCommon('cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            >
              {isSubmitting ? tCommon('publishing') : tCommon('publish')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AnnouncementsPage() {
  const { t } = useTranslation('announcements');
  const { user } = useAuthStore();
  const canCreate =
    user?.roles?.some((r) => ['Administrator', 'Teacher'].includes(r)) ?? false;

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  const fetchAnnouncements = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await apiClient.get<{ data: Announcement[] }>(
        '/api/announcements/my'
      );
      setAnnouncements(response.data.data);
    } catch {
      setError(t('loadError'));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchAnnouncements();
  }, [fetchAnnouncements]);

  const handleCreated = () => {
    setShowModal(false);
    fetchAnnouncements();
  };

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
          >
            {t('addAnnouncement')}
          </button>
        )}
      </div>

      {/* Error */}
      {error && <Alert variant="error" message={error} />}

      {/* Loading skeletons */}
      {isLoading && (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm p-5 space-y-3 animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="h-4 bg-bg-subtle rounded w-2/3" />
                <div className="h-5 bg-bg-subtle rounded-full w-16" />
              </div>
              <div className="space-y-2">
                <div className="h-3 bg-bg-subtle rounded w-full" />
                <div className="h-3 bg-bg-subtle rounded w-5/6" />
                <div className="h-3 bg-bg-subtle rounded w-4/6" />
              </div>
              <div className="flex justify-between pt-1 border-t border-border-subtle">
                <div className="h-3 bg-bg-subtle rounded w-24" />
                <div className="h-3 bg-bg-subtle rounded w-20" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Announcements list */}
      {!isLoading && !error && announcements.length > 0 && (
        <div className="space-y-4">
          {announcements.map((ann) => (
            <AnnouncementCard key={ann.announcementId} announcement={ann} />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && announcements.length === 0 && (
        <EmptyState
          title={t('noAnnouncements')}
          description={t('noAnnouncementsDescription')}
        />
      )}

      {/* New Announcement Modal */}
      {showModal && (
        <NewAnnouncementModal
          onClose={() => setShowModal(false)}
          onCreated={handleCreated}
        />
      )}
    </div>
  );
}
