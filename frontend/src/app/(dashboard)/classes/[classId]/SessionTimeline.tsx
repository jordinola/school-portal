'use client';

import { useTranslation } from 'react-i18next';
import type { ClassSession } from '@/types/classSession';

interface Props {
  sessions: ClassSession[];
  selectedId: number | null;
  onSelect: (session: ClassSession) => void;
  onLogSession?: () => void;
}

export default function SessionTimeline({ sessions, selectedId, onSelect, onLogSession }: Props) {
  const { t } = useTranslation('classes');

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
        <h2 className="text-sm font-semibold text-gray-700">{t('sessions')}</h2>
        {onLogSession && (
          <button
            onClick={onLogSession}
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            {t('logSession')}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {sessions.length === 0 ? (
          <p className="px-4 py-6 text-sm text-gray-400 text-center">{t('noSessions')}</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {sessions.map((session) => (
              <li key={session.classSessionId}>
                <button
                  onClick={() => onSelect(session)}
                  className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors ${
                    selectedId === session.classSessionId ? 'bg-blue-50 border-l-2 border-blue-600' : ''
                  }`}
                >
                  <div className="text-xs font-semibold text-gray-500 mb-0.5">
                    {new Date(session.date).toLocaleDateString()}
                  </div>
                  <div className="text-sm font-medium text-gray-800 truncate">
                    {session.topic ?? <span className="text-gray-400 italic">{t('noTopic')}</span>}
                  </div>
                  {(session._count?.assignments ?? 0) > 0 && (
                    <div className="mt-1 inline-block rounded-full bg-orange-100 px-2 py-0.5 text-xs text-orange-700">
                      {t('hwCount', { count: session._count?.assignments })}
                    </div>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
