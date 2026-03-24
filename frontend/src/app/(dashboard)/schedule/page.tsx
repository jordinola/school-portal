'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import ScheduleGrid from './ScheduleGrid';
import SlotModal from './SlotModal';
import ComparePanel from './ComparePanel';
import type { ScheduleSlot, DayOfWeek } from '@/types/scheduleSlot';
import type { AcademicYearCurrent } from '@/types/academicYear';

interface Section { sectionId: number; sectionName: string }
// Named GradeLevelSummary to avoid shadowing the exported GradeLevel from @/types/gradeLevel
interface GradeLevelSummary {
  gradeLevelId: number;
  levelName: string;
  schoolLevel: {
    recessStartTime: string | null;
    recessEndTime: string | null;
    recess2StartTime: string | null;
    recess2EndTime: string | null;
  };
}

export default function SchedulePage() {
  const { t } = useTranslation('schedule');
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.roles?.includes('Administrator');
  const isStudent = user?.roles?.includes('Student') ?? false;

  const [gradeLevels, setGradeLevels] = useState<GradeLevelSummary[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [currentAcademicYearId, setCurrentAcademicYearId] = useState<number | null>(null);
  const [selectedGl, setSelectedGl] = useState<number | null>(null);
  const [selectedSection, setSelectedSection] = useState<number | null>(null);
  const [slots, setSlots] = useState<ScheduleSlot[]>([]);
  const [compareMode, setCompareMode] = useState(false);
  const [compareGl, setCompareGl] = useState<number | null>(null);
  const [compareSections, setCompareSections] = useState<Section[]>([]);
  const [compareSectionId, setCompareSectionId] = useState<number | null>(null);
  const [modalState, setModalState] = useState<{ day: DayOfWeek; time: string; endTime?: string; roomNumber?: string } | null>(null);
  const [prefillClassId, setPrefillClassId] = useState<number | null>(null);

  const [studentSlots, setStudentSlots] = useState<ScheduleSlot[]>([]);
  const [studentScheduleError, setStudentScheduleError] = useState<string | null>(null);
  const [studentRecessStart, setStudentRecessStart] = useState<string | null>(null);
  const [studentRecessEnd, setStudentRecessEnd] = useState<string | null>(null);
  const [studentRecessStart2, setStudentRecessStart2] = useState<string | null>(null);
  const [studentRecessEnd2, setStudentRecessEnd2] = useState<string | null>(null);

  // Load grade levels and current academic year on mount
  useEffect(() => {
    apiClient.get<{ data: GradeLevelSummary[] }>('/api/grade-levels').then((res) =>
      setGradeLevels(res.data.data)
    ).catch(() => {});
    apiClient.get<{ data: AcademicYearCurrent }>('/api/academic-years/current').then((res) =>
      setCurrentAcademicYearId(res.data.data?.academicYearId ?? null)
    ).catch(() => {});
  }, []);

  // Load sections for the selected grade level, scoped to the current academic year
  useEffect(() => {
    if (!selectedGl || !currentAcademicYearId) return;
    apiClient
      .get<{ data: Section[] }>(`/api/sections?gradeLevelId=${selectedGl}&academicYearId=${currentAcademicYearId}`)
      .then((res) => setSections(res.data.data))
      .catch(() => setSections([]));
  }, [selectedGl, currentAcademicYearId]);

  // Load sections for compare grade level
  useEffect(() => {
    if (!compareGl || !currentAcademicYearId) return;
    apiClient
      .get<{ data: Section[] }>(`/api/sections?gradeLevelId=${compareGl}&academicYearId=${currentAcademicYearId}`)
      .then((res) => setCompareSections(res.data.data))
      .catch(() => setCompareSections([]));
  }, [compareGl, currentAcademicYearId]);

  // Load schedule when section selected
  const loadSchedule = useCallback(() => {
    if (!selectedSection) return;
    apiClient
      .get<{ data: ScheduleSlot[] }>(`/api/sections/${selectedSection}/schedule`)
      .then((res) => setSlots(res.data.data))
      .catch(() => setSlots([]));
  }, [selectedSection]);

  useEffect(() => { loadSchedule(); }, [loadSchedule]);

  useEffect(() => {
    if (!isStudent) return;
    apiClient
      .get<{
        data: {
          slots: ScheduleSlot[];
          recessStartTime: string | null;
          recessEndTime: string | null;
          recess2StartTime: string | null;
          recess2EndTime: string | null;
        };
      }>('/api/students/me/schedule')
      .then((res) => {
        const d = res.data.data;
        setStudentSlots(d.slots);
        setStudentRecessStart(d.recessStartTime);
        setStudentRecessEnd(d.recessEndTime);
        setStudentRecessStart2(d.recess2StartTime);
        setStudentRecessEnd2(d.recess2EndTime);
      })
      .catch(() => setStudentScheduleError(t('selectSection')));
  }, [isStudent, t]);

  const recessStart = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recessStartTime ?? null;
  const recessEnd = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recessEndTime ?? null;
  const recessStart2 = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recess2StartTime ?? null;
  const recessEnd2   = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recess2EndTime ?? null;

  const handleCellClick = useCallback((day: DayOfWeek, time: string) => {
    if (!isAdmin || !selectedSection) return;
    setPrefillClassId(null);
    setModalState({ day, time });
  }, [isAdmin, selectedSection]);

  if (isStudent) {
    return (
      <div className="flex flex-col h-full p-6 gap-4">
        <h1 className="text-xl font-bold text-text-primary">{t('title')}</h1>
        {studentScheduleError && (
          <p className="text-sm text-red-500">{studentScheduleError}</p>
        )}
        {studentSlots.length === 0 && !studentScheduleError ? (
          <div className="flex-1 flex items-center justify-center text-text-muted text-sm">
            {t('selectSection')}
          </div>
        ) : (
          <div className="flex-1 overflow-auto">
            <ScheduleGrid
              slots={studentSlots}
              recessStart={studentRecessStart}
              recessEnd={studentRecessEnd}
              recessStart2={studentRecessStart2}
              recessEnd2={studentRecessEnd2}
              readOnly
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full p-6 gap-4">
      {/* Title */}
      <h1 className="text-xl font-bold text-text-primary">{t('title')}</h1>

      {/* Controls row — splits into two columns when compare mode is active */}
      <div className={`flex gap-4 ${compareMode ? '' : ''}`}>
        {/* Main schedule controls */}
        <div className={`flex items-center gap-3 flex-wrap ${compareMode ? 'flex-1' : ''}`}>
          <select
            value={selectedGl ?? ''}
            onChange={(e) => {
              setSelectedGl(Number(e.target.value));
              setSelectedSection(null);
              setSlots([]);
            }}
            className="rounded border border-border-subtle bg-bg-surface text-text-primary px-3 py-1.5 text-sm"
          >
            <option value="">{t('selectSection')}</option>
            {gradeLevels.map((gl) => (
              <option key={gl.gradeLevelId} value={gl.gradeLevelId}>{gl.levelName}</option>
            ))}
          </select>

          <select
            value={selectedSection ?? ''}
            onChange={(e) => setSelectedSection(Number(e.target.value))}
            disabled={!sections.length}
            className="rounded border border-border-subtle bg-bg-surface text-text-primary px-3 py-1.5 text-sm disabled:opacity-50"
          >
            <option value="">{t('sectionSelector')}</option>
            {sections.map((s) => (
              <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
            ))}
          </select>

          {selectedSection && (
            <button
              onClick={() => {
                setCompareMode((v) => !v);
                if (compareMode) {
                  setCompareGl(null);
                  setCompareSectionId(null);
                  setCompareSections([]);
                }
              }}
              className={`rounded border px-3 py-1.5 text-sm font-medium transition-colors ${
                compareMode
                  ? 'border-info-text bg-info-bg text-info-text'
                  : 'border-border-subtle text-text-secondary hover:bg-bg-subtle'
              }`}
            >
              {t('compareToggle')}
            </button>
          )}
        </div>

        {/* Compare schedule controls — shown aligned with the compare grid */}
        {compareMode && (
          <div className="flex-1 flex items-center gap-3 flex-wrap border-l border-border-subtle pl-4">
            <select
              value={compareGl ?? ''}
              onChange={(e) => {
                setCompareGl(Number(e.target.value));
                setCompareSectionId(null);
              }}
              className="rounded border border-border-subtle bg-bg-surface text-text-primary px-3 py-1.5 text-sm"
            >
              <option value="">{t('selectSection')}</option>
              {gradeLevels.map((gl) => (
                <option key={gl.gradeLevelId} value={gl.gradeLevelId}>{gl.levelName}</option>
              ))}
            </select>

            <select
              value={compareSectionId ?? ''}
              onChange={(e) => setCompareSectionId(Number(e.target.value))}
              disabled={!compareSections.length}
              className="rounded border border-border-subtle bg-bg-surface text-text-primary px-3 py-1.5 text-sm disabled:opacity-50"
            >
              <option value="">{t('sectionSelector')}</option>
              {compareSections.map((s) => (
                <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Grid area */}
      {selectedSection ? (
        <div className={`flex flex-1 gap-0 overflow-auto ${compareMode ? 'divide-x divide-border-subtle' : ''}`}>
          <div className={`overflow-auto ${compareMode ? 'flex-1' : 'flex-1'}`}>
            <ScheduleGrid
              slots={slots}
              recessStart={recessStart}
              recessEnd={recessEnd}
              recessStart2={recessStart2}
              recessEnd2={recessEnd2}
              readOnly={!isAdmin}
              onCellClick={handleCellClick}
              onSlotClick={(slot) => {
                if (!isAdmin) return;
                setPrefillClassId(slot.classId);
                setModalState({ day: slot.dayOfWeek, time: slot.startTime, endTime: slot.endTime, roomNumber: slot.roomNumber ?? undefined });
              }}
            />
          </div>

          {compareMode && (
            <div className="flex-1 overflow-auto pl-4">
              <ComparePanel
                sectionId={compareSectionId}
                gradeLevels={gradeLevels}
                selectedGl={compareGl}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-text-muted text-sm">
          {t('selectSection')}
        </div>
      )}

      {/* Slot modal */}
      {modalState && isAdmin && selectedSection && (
        <SlotModal
          sectionId={selectedSection}
          prefillClassId={prefillClassId}
          prefillDay={modalState.day}
          prefillStart={modalState.time}
          prefillEnd={modalState.endTime}
          prefillRoom={modalState.roomNumber}
          onSuccess={() => { loadSchedule(); setModalState(null); }}
          onClose={() => setModalState(null)}
        />
      )}
    </div>
  );
}
