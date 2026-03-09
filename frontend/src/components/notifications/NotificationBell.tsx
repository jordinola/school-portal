'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { formatDistanceToNow } from 'date-fns';
import type { Notification } from '@/types/notification';

// ---------------------------------------------------------------------------
// Bell SVG icon
// ---------------------------------------------------------------------------

function BellIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
      />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// NotificationItem
// ---------------------------------------------------------------------------

interface NotificationItemProps {
  notification: Notification;
  onMarkRead: (id: number) => void;
}

function NotificationItem({ notification, onMarkRead }: NotificationItemProps) {
  const timeAgo = formatDistanceToNow(new Date(notification.createdAt), {
    addSuffix: true,
  });

  return (
    <div
      className={`px-4 py-3 border-b border-border-subtle last:border-0 flex gap-3 items-start ${
        notification.isRead ? 'bg-bg-surface' : 'bg-primary-subtle/50'
      }`}
    >
      {/* Unread dot */}
      <div className="mt-1.5 shrink-0">
        {!notification.isRead ? (
          <span className="block h-2 w-2 rounded-full bg-primary" />
        ) : (
          <span className="block h-2 w-2 rounded-full bg-border" />
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-text-primary leading-snug">
          {notification.title}
        </p>
        <p className="text-xs text-text-muted mt-0.5 line-clamp-2">
          {notification.message}
        </p>
        <p className="text-xs text-text-muted mt-1">{timeAgo}</p>
      </div>

      {/* Mark read button */}
      {!notification.isRead && (
        <button
          type="button"
          onClick={() => onMarkRead(notification.notificationId)}
          title="Mark as read"
          className="shrink-0 mt-0.5 rounded p-0.5 text-text-muted hover:text-primary-text hover:bg-primary-subtle transition-colors"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 13l4 4L19 7"
            />
          </svg>
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// NotificationBell
// ---------------------------------------------------------------------------

const POLL_INTERVAL_MS = 30_000;
const MAX_NOTIFICATIONS = 10;

export function NotificationBell() {
  const { t } = useTranslation('nav');
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isFetchingList, setIsFetchingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // -------------------------------------------------------------------------
  // Fetch unread count (runs on mount + polling)
  // -------------------------------------------------------------------------

  const fetchUnreadCount = useCallback(async () => {
    try {
      const response = await apiClient.get<{ data: { count: number } }>(
        '/api/notifications/unread-count'
      );
      setUnreadCount(response.data.data.count);
    } catch {
      // Silent fail — badge simply won't update
    }
  }, []);

  useEffect(() => {
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchUnreadCount]);

  // -------------------------------------------------------------------------
  // Fetch full notification list when panel opens
  // -------------------------------------------------------------------------

  const fetchNotifications = useCallback(async () => {
    setIsFetchingList(true);
    setListError(null);
    try {
      const response = await apiClient.get<{ data: Notification[] }>(
        '/api/notifications',
        { params: { limit: MAX_NOTIFICATIONS } }
      );
      setNotifications(response.data.data);
    } catch {
      setListError(t('notificationsError'));
    } finally {
      setIsFetchingList(false);
    }
  }, [t]);

  useEffect(() => {
    if (isOpen) {
      fetchNotifications();
    }
  }, [isOpen, fetchNotifications]);

  // -------------------------------------------------------------------------
  // Close panel on outside click
  // -------------------------------------------------------------------------

  useEffect(() => {
    if (!isOpen) return;

    const handleClick = (e: MouseEvent) => {
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [isOpen]);

  // -------------------------------------------------------------------------
  // Mark single notification read
  // -------------------------------------------------------------------------

  const handleMarkRead = async (notificationId: number) => {
    try {
      await apiClient.patch(`/api/notifications/${notificationId}/read`);
      setNotifications((prev) =>
        prev.map((n) =>
          n.notificationId === notificationId ? { ...n, isRead: true } : n
        )
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Silent fail
    }
  };

  // -------------------------------------------------------------------------
  // Mark all read
  // -------------------------------------------------------------------------

  const handleMarkAllRead = async () => {
    try {
      await apiClient.patch('/api/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Silent fail
    }
  };

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  const hasUnread = unreadCount > 0;

  return (
    <div className="relative">
      {/* Bell button */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative rounded-lg p-2 text-text-muted hover:bg-bg-subtle hover:text-text-secondary transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1"
        aria-label={`${t('notifications')}${hasUnread ? ` (${unreadCount})` : ''}`}
        aria-haspopup="true"
        aria-expanded={isOpen}
      >
        <BellIcon className="h-5 w-5" />
        {hasUnread && (
          <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white leading-none">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {isOpen && (
        <div
          ref={panelRef}
          className="absolute right-0 top-full mt-2 w-80 rounded-xl bg-bg-surface shadow-xl border border-border-subtle z-50 overflow-hidden"
          role="region"
          aria-label={t('notifications')}
        >
          {/* Panel header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border-subtle">
            <h3 className="text-sm font-semibold text-text-primary">{t('notifications')}</h3>
            {hasUnread && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs text-primary-text hover:text-primary-hover font-medium transition-colors"
              >
                {t('markAllRead')}
              </button>
            )}
          </div>

          {/* Panel body */}
          <div className="max-h-96 overflow-y-auto">
            {isFetchingList && (
              <div className="flex items-center justify-center py-8">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-primary" />
              </div>
            )}

            {listError && !isFetchingList && (
              <p className="px-4 py-6 text-center text-sm text-red-500">{listError}</p>
            )}

            {!isFetchingList && !listError && notifications.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-text-muted">
                {t('noNotifications')}
              </p>
            )}

            {!isFetchingList &&
              !listError &&
              notifications.map((n) => (
                <NotificationItem
                  key={n.notificationId}
                  notification={n}
                  onMarkRead={handleMarkRead}
                />
              ))}
          </div>

          {/* Panel footer */}
          {notifications.length > 0 && (
            <div className="border-t border-border-subtle px-4 py-2.5 text-center">
              <span className="text-xs text-text-muted">
                {t('showingLatest', { count: notifications.length })}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
