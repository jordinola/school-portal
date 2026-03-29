'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import SessionTimeline from './SessionTimeline';
import SessionDetail from './SessionDetail';
import ClassMaterialsTab from './ClassMaterialsTab';
import ClassDetailsTab from './ClassDetailsTab';
import type { ClassSession, ClassDetail, CreateSessionForm } from '@/types/classSession';

export default function ClassPage() {
  const { t } = useTranslation('classes');
  const params = useParams();
  const searchParams = useSearchParams();
  const { user } = useAuthStore();
  const isStudent = user?.roles?.includes('Student') ?? false;
  const isAdmin = user?.roles?.includes('Administrator') ?? false;
  const classId = Number(params['classId']);
  const targetSessionId = searchParams.get('sessionId') ? Number(searchParams.get('sessionId')) : null;
  const targetAssignmentId = searchParams.get('assignmentId') ? Number(searchParams.get('assignmentId')) : null;

  type Tab = 'details' | 'sessions' | 'materials';
  const [activeTab, setActiveTab] = useState<Tab>(targetSessionId ? 'sessions' : 'details');

  const [classDetail, setClassDetail] = useState<ClassDetail | null>(null);
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<ClassSession | null>(null);
  const [showLogModal, setShowLogModal] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [creating, setCreating] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);
  const [sessionsError, setSessionsError] = useState(false);
  const hasAutoSelected = useRef(false);

  const loadSessions = useCallback(() => {
    apiClient.get<{ data: ClassSession[] }>(`/api/classes/${classId}/sessions`).then((res) => {
      setSessionsError(false);
      setSessions(res.data.data);
      if (res.data.data.length > 0 && !hasAutoSelected.current) {
        hasAutoSelected.current = true;
        if (targetSessionId) {
          const target = res.data.data.find((s) => s.classSessionId === targetSessionId) ?? res.data.data[0];
          setSelectedSession(target);
        } else if (!isStudent) {
          setSelectedSession(res.data.data[0]);
        }
      }
    }).catch(() => { setSessionsError(true); });
  }, [classId, targetSessionId, isStudent]);

  const loadClassDetail = useCallback(() => {
    apiClient
      .get<{ data: ClassDetail }>(`/api/classes/${classId}`)
      .then((res) => setClassDetail(res.data.data))
      .catch(() => setNotFound(true));
  }, [classId]);

  useEffect(() => {
    loadClassDetail();
    loadSessions();
  }, [loadClassDetail, loadSessions]);

  const handleLogSession = useCallback(async () => {
    if (!newDate) return;
    setCreating(true);
    try {
      const res = await apiClient.post<{ data: ClassSession }>(`/api/classes/${classId}/sessions`, { date: newDate } as CreateSessionForm);
      setShowLogModal(false);
      setNewDate('');
      setLogError(null);
      loadSessions();
      setSelectedSession(res.data.data);
    } catch (err) {
      const backendMsg = (err as { response?: { data?: { error?: string } } }).response?.data?.error;
      setLogError(backendMsg ?? t('createSessionError'));
    } finally {
      setCreating(false);
    }
  }, [classId, newDate, loadSessions, t]);

  if (notFound) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 text-sm">
        {t('classNotFound')}
      </div>
    );
  }

  const yearStart = classDetail?.academicYear.startDate;
  const yearEnd = classDetail?.academicYear.endDate;

  const scheduleLabel = classDetail?.scheduleSlots
    .map((s) => `${s.dayOfWeek.slice(0, 3)} ${s.startTime}–${s.endTime}`)
    .join(', ') ?? '';

  const tabs: { key: Tab; label: string }[] = [
    { key: 'details', label: t('detailsTab') },
    { key: 'sessions', label: t('sessions') },
    { key: 'materials', label: t('materialsTab') },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Class header */}
      {classDetail && (
        <div className="bg-indigo-700 text-white px-6 py-4">
          <div className="flex items-center gap-3 mb-1">
            <Link href="/classes" className="text-indigo-200 hover:text-white text-sm">← Classes</Link>
          </div>
          <h1 className="text-lg font-bold">{classDetail.className}</h1>
          <div className="text-sm opacity-80 mt-1 flex flex-wrap gap-3">
            <span>{t('classHeader.teacher')}: {classDetail.teacher.user.firstName} {classDetail.teacher.user.lastName}</span>
            <span>·</span>
            <span>{t('classHeader.section')}: {classDetail.section.gradeLevel.levelName} — {classDetail.section.sectionName}</span>
            <span>·</span>
            <span>{t('classHeader.academicYear')}: {classDetail.academicYear.yearName}</span>
            {scheduleLabel && <><span>·</span><span>{t('classHeader.schedule')}: {scheduleLabel}</span></>}
          </div>
        </div>
      )}

      {/* Tab navigation */}
      <div role="tablist" className="flex border-b border-gray-200 bg-white px-4">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.key
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Details tab */}
      {activeTab === 'details' && (
        <div role="tabpanel" className="flex-1 overflow-y-auto p-6">
          <ClassDetailsTab
            classId={classId}
            classDetail={classDetail}
            isAdmin={isAdmin}
            onUpdated={loadClassDetail}
          />
        </div>
      )}

      {/* Sessions tab */}
      {activeTab === 'sessions' && (
        <div role="tabpanel" className="flex flex-1 overflow-hidden">
          {/* Left: session timeline */}
          <div className="w-64 flex-shrink-0 border-r border-gray-200 overflow-hidden flex flex-col">
            {sessionsError ? (
              <p className="px-4 py-6 text-sm text-red-600 text-center">{t('loadError')}</p>
            ) : (
              <SessionTimeline
                sessions={sessions}
                selectedId={selectedSession?.classSessionId ?? null}
                onSelect={setSelectedSession}
                onLogSession={isStudent ? undefined : () => setShowLogModal(true)}
              />
            )}
          </div>

          {/* Right: session detail */}
          <div className="flex-1 overflow-hidden">
            {selectedSession ? (
              <SessionDetail classId={classId} session={selectedSession} onSaved={loadSessions} initialAssignmentId={targetAssignmentId ?? undefined} />
            ) : (
              <div className="flex items-center justify-center h-full text-gray-400 text-sm">
                {t('noSessions')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Materials tab */}
      {activeTab === 'materials' && (
        <div role="tabpanel" className="flex-1 overflow-y-auto p-6">
          <ClassMaterialsTab classId={classId} />
        </div>
      )}

      {/* Log session modal */}
      {showLogModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-xs rounded-xl bg-white p-6 shadow-xl space-y-4">
            <h2 className="text-base font-semibold">{t('logSessionModal.title')}</h2>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('logSessionModal.dateLabel')}
              </label>
              <input
                type="date"
                value={newDate}
                min={yearStart ? yearStart.split('T')[0] : undefined}
                max={yearEnd ? yearEnd.split('T')[0] : undefined}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm text-gray-900 bg-white"
              />
            </div>
            {logError && <p className="text-sm text-red-600">{logError}</p>}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setShowLogModal(false)} className="text-sm text-gray-600 hover:underline">
                {t('logSessionModal.cancel')}
              </button>
              <button
                onClick={handleLogSession}
                disabled={!newDate || creating}
                className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {creating ? t('creatingSession') : t('logSessionModal.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
