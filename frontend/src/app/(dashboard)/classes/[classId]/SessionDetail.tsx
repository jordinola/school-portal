'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import AttendanceRosterComponent from './AttendanceRoster';
import SessionAssignments from './SessionAssignments';
import SessionMaterials from './SessionMaterials';
import type { ClassSession, ClassSessionDetail } from '@/types/classSession';

interface Props {
  classId: number;
  session: ClassSession;
  onSaved?: () => void;
}

export default function SessionDetail({ classId, session, onSaved }: Props) {
  const { t } = useTranslation('classes');
  const [detail, setDetail] = useState<ClassSessionDetail | null>(null);
  const [topic, setTopic] = useState(session.topic ?? '');
  const [notes, setNotes] = useState(session.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setTopic(session.topic ?? '');
    setNotes(session.notes ?? '');
    apiClient
      .get<{ data: ClassSessionDetail }>(`/api/classes/${classId}/sessions/${session.classSessionId}`)
      .then((res) => setDetail(res.data.data));
  }, [classId, session.classSessionId]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await apiClient.put(`/api/classes/${classId}/sessions/${session.classSessionId}`, {
        topic: topic || null,
        notes: notes || null,
      });
      onSaved?.();
    } catch {
      setSaveError(t('saveError'));
    } finally {
      setSaving(false);
    }
  }, [classId, session.classSessionId, topic, notes, t]);

  return (
    <div className="flex flex-col h-full overflow-y-auto p-4 space-y-6">
      <div className="text-sm font-semibold text-gray-500">
        {new Date(session.date).toLocaleDateString(undefined, {
          weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
        })}
      </div>

      {/* Topic & Notes */}
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">
            {t('sessionTopic')}
          </label>
          <input
            type="text"
            value={topic}
            placeholder={t('topicPlaceholder')}
            maxLength={300}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">
            {t('sessionNotes')}
          </label>
          <textarea
            value={notes}
            placeholder={t('notesPlaceholder')}
            rows={3}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? t('savingSession') : t('saveSession')}
          </button>
          {saveError && <p className="text-sm text-red-600">{saveError}</p>}
        </div>
      </div>

      {detail && (
        <>
          <hr className="border-gray-200" />
          <SessionMaterials
            materials={detail.materials}
            classId={classId}
            sessionId={session.classSessionId}
          />
        </>
      )}

      {detail && (
        <>
          <hr className="border-gray-200" />
          <SessionAssignments
            assignments={detail.assignments}
            classId={classId}
            sessionId={session.classSessionId}
            onAssignmentAdded={() =>
              apiClient
                .get<{ data: ClassSessionDetail }>(`/api/classes/${classId}/sessions/${session.classSessionId}`)
                .then((res) => setDetail(res.data.data))
                .catch(() => {/* re-fetch failed silently — session detail may be stale */})
            }
          />
        </>
      )}

      <hr className="border-gray-200" />

      <AttendanceRosterComponent classId={classId} sessionId={session.classSessionId} />
    </div>
  );
}
