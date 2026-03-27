'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import AttendanceRosterComponent from './AttendanceRoster';
import SessionAssignments from './SessionAssignments';
import SessionMaterials from './SessionMaterials';
import type { ClassSession, ClassSessionDetail } from '@/types/classSession';
import { useAuthStore } from '@/store/authStore';

interface Props {
  classId: number;
  session: ClassSession;
  onSaved?: () => void;
  initialAssignmentId?: number;
}

export default function SessionDetail({ classId, session, onSaved, initialAssignmentId }: Props) {
  const { t } = useTranslation('classes');
  const { user } = useAuthStore();
  const isStudent = user?.roles?.includes('Student') ?? false;

  const [detail, setDetail] = useState<ClassSessionDetail | null>(null);
  const [topic, setTopic] = useState(session.topic ?? '');
  const [notes, setNotes] = useState(session.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [studentAttendance, setStudentAttendance] = useState<
    'Present' | 'Absent' | 'Late' | 'Excused' | null | 'loading'
  >('loading');

  useEffect(() => {
    setTopic(session.topic ?? '');
    setNotes(session.notes ?? '');
    apiClient
      .get<{ data: ClassSessionDetail }>(`/api/classes/${classId}/sessions/${session.classSessionId}`)
      .then((res) => setDetail(res.data.data));
  }, [classId, session.classSessionId]);

  useEffect(() => {
    if (!isStudent) return;
    setStudentAttendance('loading');
    apiClient
      .get<{ data: { status: 'Present' | 'Absent' | 'Late' | 'Excused' | null } }>(
        `/api/students/me/sessions/${session.classSessionId}/attendance`,
      )
      .then((res) => setStudentAttendance(res.data.data.status))
      .catch(() => setStudentAttendance(null));
  }, [isStudent, session.classSessionId]);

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
          {isStudent ? (
            <p className="text-sm text-gray-800 py-2">
              {topic || <span className="text-gray-400">{t('topicPlaceholder')}</span>}
            </p>
          ) : (
            <input
              type="text"
              value={topic}
              placeholder={t('topicPlaceholder')}
              maxLength={300}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">
            {t('sessionNotes')}
          </label>
          {isStudent ? (
            <p className="text-sm text-gray-800 whitespace-pre-wrap py-2">
              {notes || <span className="text-gray-400">{t('notesPlaceholder')}</span>}
            </p>
          ) : (
            <textarea
              value={notes}
              placeholder={t('notesPlaceholder')}
              rows={3}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          )}
        </div>

        {!isStudent && (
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
        )}
      </div>

      {detail && (
        <>
          <hr className="border-gray-200" />
          <SessionMaterials
            materials={detail.materials}
            classId={classId}
            sessionId={session.classSessionId}
            onMaterialsChanged={() =>
              apiClient
                .get<{ data: ClassSessionDetail }>(`/api/classes/${classId}/sessions/${session.classSessionId}`)
                .then((res) => setDetail(res.data.data))
                .catch(() => {/* re-fetch failed silently */})
            }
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
            initialAssignmentId={initialAssignmentId}
            onAssignmentAdded={() =>
              apiClient
                .get<{ data: ClassSessionDetail }>(`/api/classes/${classId}/sessions/${session.classSessionId}`)
                .then((res) => setDetail(res.data.data))
                .catch(() => {/* re-fetch failed silently — session detail may be stale */})
            }
          />
        </>
      )}

      {isStudent ? (
        <>
          <hr className="border-gray-200" />
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-700">{t('attendance')}</h3>
            {studentAttendance === 'loading' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-400">
                …
              </span>
            ) : studentAttendance === 'Present' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                ✓ {t('attendanceStatus.Present')}
              </span>
            ) : studentAttendance === 'Absent' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700">
                ✗ {t('attendanceStatus.Absent')}
              </span>
            ) : studentAttendance === 'Late' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                ⏱ {t('attendanceStatus.Late')}
              </span>
            ) : studentAttendance === 'Excused' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
                ◎ {t('attendanceStatus.Excused')}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-400">
                — {t('attendanceStatus.notRecorded')}
              </span>
            )}
          </div>
        </>
      ) : (
        <>
          <hr className="border-gray-200" />
          <AttendanceRosterComponent classId={classId} sessionId={session.classSessionId} />
        </>
      )}
    </div>
  );
}
