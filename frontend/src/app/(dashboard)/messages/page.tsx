'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { EmptyState } from '@/components/common/EmptyState';
import { Alert } from '@/components/ui/Alert';
import type { InboxThread, Message } from '@/types/message';
import { format, formatDistanceToNow } from 'date-fns';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatThreadTime(dateString: string): string {
  const date = new Date(dateString);
  return formatDistanceToNow(date, { addSuffix: true });
}

function formatMessageTime(dateString: string): string {
  return format(new Date(dateString), 'h:mm a');
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

// ---------------------------------------------------------------------------
// InboxItem
// ---------------------------------------------------------------------------

interface InboxItemProps {
  thread: InboxThread;
  isActive: boolean;
  onClick: () => void;
}

function InboxItem({ thread, isActive, onClick }: InboxItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left px-4 py-3 flex items-start gap-3 border-b border-border-subtle hover:bg-bg-subtle transition-colors focus:outline-none ${
        isActive ? 'bg-primary-subtle border-l-2 border-l-blue-500' : ''
      }`}
    >
      {/* Avatar */}
      <div className="shrink-0 h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 text-sm font-semibold">
        {getInitials(thread.partnerName)}
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1">
          <span
            className={`text-sm font-medium truncate ${
              isActive ? 'text-primary-text' : 'text-text-primary'
            }`}
          >
            {thread.partnerName}
          </span>
          <span className="text-xs text-text-muted shrink-0">
            {formatThreadTime(thread.lastMessageAt)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-1 mt-0.5">
          <p className="text-xs text-text-muted truncate">{thread.lastMessage}</p>
          {thread.unreadCount > 0 && (
            <span className="shrink-0 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
              {thread.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

// ---------------------------------------------------------------------------
// ChatBubble
// ---------------------------------------------------------------------------

interface ChatBubbleProps {
  message: Message;
  isSent: boolean;
}

function ChatBubble({ message, isSent }: ChatBubbleProps) {
  return (
    <div className={`flex ${isSent ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-xs lg:max-w-md px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
          isSent
            ? 'bg-primary text-white rounded-br-sm'
            : 'bg-bg-subtle text-text-primary rounded-bl-sm'
        }`}
      >
        <p>{message.content}</p>
        <p
          className={`text-[10px] mt-1 text-right ${
            isSent ? 'text-blue-200' : 'text-text-muted'
          }`}
        >
          {formatMessageTime(message.sentAt)}
          {message.readAt && isSent && (
            <span className="ml-1" title="Read">
              {' '}
              &#10003;&#10003;
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ConversationPanel
// ---------------------------------------------------------------------------

interface ConversationPanelProps {
  partnerId: number;
  partnerName: string;
  currentUserId: number;
}

function ConversationPanel({
  partnerId,
  partnerName,
  currentUserId,
}: ConversationPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Fetch conversation
  const fetchMessages = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await apiClient.get<{ data: Message[] }>(
        `/api/messages/${partnerId}`
      );
      setMessages(response.data.data);
    } catch {
      setError('Failed to load conversation.');
    } finally {
      setIsLoading(false);
    }
  }, [partnerId]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Scroll to bottom when messages load/change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Mark unread messages as read
  useEffect(() => {
    const unread = messages.filter(
      (m) => !m.readAt && m.receiverId === currentUserId
    );
    if (unread.length === 0) return;

    const markRead = async () => {
      await Promise.allSettled(
        unread.map((m) =>
          apiClient.patch(`/api/messages/${m.messageId}/read`)
        )
      );
      setMessages((prev) =>
        prev.map((m) =>
          !m.readAt && m.receiverId === currentUserId
            ? { ...m, readAt: new Date().toISOString() }
            : m
        )
      );
    };

    markRead();
  }, [messages, currentUserId]);

  // Send message
  const handleSend = async () => {
    const content = newMessage.trim();
    if (!content || isSending) return;

    setSendError(null);
    setIsSending(true);
    try {
      const response = await apiClient.post<{ data: Message }>('/api/messages', {
        receiverId: partnerId,
        content,
      });
      setMessages((prev) => [...prev, response.data.data]);
      setNewMessage('');
      inputRef.current?.focus();
    } catch {
      setSendError('Failed to send message. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Conversation header */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-border-subtle bg-bg-surface shrink-0">
        <div className="h-9 w-9 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 text-sm font-semibold shrink-0">
          {getInitials(partnerName)}
        </div>
        <div>
          <p className="text-sm font-semibold text-text-primary">{partnerName}</p>
          <p className="text-xs text-text-muted">Conversation</p>
        </div>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-bg-subtle">
        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-blue-500" />
          </div>
        )}

        {error && !isLoading && (
          <Alert variant="error" message={error} />
        )}

        {!isLoading && !error && messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full py-16 text-center">
            <p className="text-sm text-text-muted">
              No messages yet. Start the conversation!
            </p>
          </div>
        )}

        {!isLoading &&
          !error &&
          messages.map((msg) => (
            <ChatBubble
              key={msg.messageId}
              message={msg}
              isSent={msg.senderId === currentUserId}
            />
          ))}

        <div ref={bottomRef} />
      </div>

      {/* Send error */}
      {sendError && (
        <div className="px-4 pb-1">
          <Alert variant="error" message={sendError} />
        </div>
      )}

      {/* Compose area */}
      <div className="px-4 py-3 border-t border-border-subtle bg-bg-surface shrink-0">
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            rows={1}
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Message ${partnerName}… (Enter to send, Shift+Enter for newline)`}
            className="flex-1 resize-none rounded-xl border border-gray-300 px-3 py-2.5 text-sm text-text-primary placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 max-h-32 overflow-y-auto"
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={!newMessage.trim() || isSending}
            className="shrink-0 rounded-xl bg-primary p-2.5 text-white hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            aria-label="Send message"
          >
            {isSending ? (
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            ) : (
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                />
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function MessagesPage() {
  const { user } = useAuthStore();
  const currentUserId = user?.id ?? 0;

  const [threads, setThreads] = useState<InboxThread[]>([]);
  const [isLoadingInbox, setIsLoadingInbox] = useState(true);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [activeThread, setActiveThread] = useState<InboxThread | null>(null);

  const fetchInbox = useCallback(async () => {
    setIsLoadingInbox(true);
    setInboxError(null);
    try {
      const response = await apiClient.get<{ data: InboxThread[] }>(
        '/api/messages/inbox'
      );
      const data = response.data.data;
      setThreads(data);
      // Auto-select first thread on initial load
      if (data.length > 0 && !activeThread) {
        setActiveThread(data[0]);
      }
    } catch {
      setInboxError('Failed to load inbox.');
    } finally {
      setIsLoadingInbox(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchInbox();
  }, [fetchInbox]);

  // When user selects a thread, clear its unread count locally
  const handleSelectThread = (thread: InboxThread) => {
    setActiveThread(thread);
    setThreads((prev) =>
      prev.map((t) =>
        t.partnerId === thread.partnerId ? { ...t, unreadCount: 0 } : t
      )
    );
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-5 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text-primary">Messages</h1>
      </div>

      <div className="flex h-[calc(100vh-10rem)] rounded-2xl border border-border-subtle bg-bg-surface shadow-sm overflow-hidden">
        {/* ------------------------------------------------------------------ */}
        {/* Left panel — Inbox list                                             */}
        {/* ------------------------------------------------------------------ */}
        <div className="w-72 shrink-0 flex flex-col border-r border-border-subtle">
          {/* Inbox header */}
          <div className="px-4 py-3 border-b border-border-subtle">
            <h2 className="text-sm font-semibold text-text-secondary">Inbox</h2>
          </div>

          {/* Thread list */}
          <div className="flex-1 overflow-y-auto">
            {isLoadingInbox && (
              <div className="flex items-center justify-center py-12">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-blue-500" />
              </div>
            )}

            {inboxError && !isLoadingInbox && (
              <div className="px-4 py-4">
                <Alert variant="error" message={inboxError} />
              </div>
            )}

            {!isLoadingInbox && !inboxError && threads.length === 0 && (
              <div className="px-4 py-8">
                <EmptyState
                  title="No messages"
                  description="Your inbox is empty."
                />
              </div>
            )}

            {!isLoadingInbox &&
              !inboxError &&
              threads.map((thread) => (
                <InboxItem
                  key={thread.partnerId}
                  thread={thread}
                  isActive={activeThread?.partnerId === thread.partnerId}
                  onClick={() => handleSelectThread(thread)}
                />
              ))}
          </div>
        </div>

        {/* ------------------------------------------------------------------ */}
        {/* Right panel — Conversation                                          */}
        {/* ------------------------------------------------------------------ */}
        <div className="flex-1 overflow-hidden">
          {activeThread ? (
            <ConversationPanel
              key={activeThread.partnerId}
              partnerId={activeThread.partnerId}
              partnerName={activeThread.partnerName}
              currentUserId={currentUserId}
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <EmptyState
                title="Select a conversation"
                description="Choose a message from your inbox to start chatting."
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
