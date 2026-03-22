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

  const [gradeLevels, setGradeLevels] = useState<GradeLevelSummary[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [currentAcademicYearId, setCurrentAcademicYearId] = useState<number | null>(null);
  const [selectedGl, setSelectedGl] = useState<number | null>(null);
  const [selectedSection, setSelectedSection] = useState<number | null>(null);
  const [slots, setSlots] = useState<ScheduleSlot[]>([]);
  const [sectionClasses, setSectionClasses] = useState<{ classId: number }[]>([]);
  const [compareMode, setCompareMode] = useState(false);
  const [modalState, setModalState] = useState<{ day: DayOfWeek; time: string } | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);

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

  // Load schedule when section selected
  const loadSchedule = useCallback(() => {
    if (!selectedSection) return;
    apiClient
      .get<{ data: ScheduleSlot[] }>(`/api/sections/${selectedSection}/schedule`)
      .then((res) => setSlots(res.data.data))
      .catch(() => setSlots([]));
    // Also load classes for this section (needed to open the slot modal on empty cells)
    apiClient.get<{ data: { classId: number }[] }>(`/api/classes?sectionId=${selectedSection}`)
      .then((res) => setSectionClasses(res.data.data))
      .catch(() => setSectionClasses([]));
  }, [selectedSection]);

  useEffect(() => { loadSchedule(); }, [loadSchedule]);

  const recessStart = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recessStartTime ?? null;
  const recessEnd = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recessEndTime ?? null;
  const recessStart2 = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recess2StartTime ?? null;
  const recessEnd2   = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recess2EndTime ?? null;

  const handleCellClick = useCallback((day: DayOfWeek, time: string) => {
    if (!isAdmin || !selectedSection) return;
    const classId = slots[0]?.classId ?? sectionClasses[0]?.classId ?? null;
    setSelectedClassId(classId);
    setModalState({ day, time });
  }, [isAdmin, selectedSection, slots, sectionClasses]);

  return (
    <div className="flex flex-col h-full p-6 gap-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-xl font-bold text-gray-900">{t('title')}</h1>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Grade Level */}
          <select
            value={selectedGl ?? ''}
            onChange={(e) => {
              setSelectedGl(Number(e.target.value));
              setSelectedSection(null);
              setSlots([]);
              setSectionClasses([]);
            }}
            className="rounded border border-gray-300 px-3 py-1.5 text-sm"
          >
            <option value="">{t('selectSection')}</option>
            {gradeLevels.map((gl) => (
              <option key={gl.gradeLevelId} value={gl.gradeLevelId}>{gl.levelName}</option>
            ))}
          </select>

          {/* Section */}
          <select
            value={selectedSection ?? ''}
            onChange={(e) => setSelectedSection(Number(e.target.value))}
            disabled={!sections.length}
            className="rounded border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-50"
          >
            <option value="">{t('sectionSelector')}</option>
            {sections.map((s) => (
              <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
            ))}
          </select>

          {selectedSection && (
            <button
              onClick={() => setCompareMode((v) => !v)}
              className={`rounded border px-3 py-1.5 text-sm font-medium transition-colors ${
                compareMode
                  ? 'border-blue-600 bg-blue-50 text-blue-600'
                  : 'border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              {t('compareToggle')}
            </button>
          )}
        </div>
      </div>

      {/* Grid area */}
      {selectedSection ? (
        <div className={`flex flex-1 gap-4 overflow-auto ${compareMode ? 'divide-x divide-gray-200' : ''}`}>
          <div className={compareMode ? 'w-1/2 overflow-auto' : 'flex-1 overflow-auto'}>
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
                setSelectedClassId(slot.classId);
                setModalState({ day: slot.dayOfWeek, time: slot.startTime });
              }}
            />
          </div>

          {compareMode && (
            <div className="w-1/2 overflow-auto">
              <h2 className="text-sm font-semibold text-gray-700 mb-2 px-4">{t('comparePanel')}</h2>
              <ComparePanel />
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
          {t('selectSection')}
        </div>
      )}

      {/* Slot modal */}
      {modalState && selectedClassId && isAdmin && (
        <SlotModal
          classId={selectedClassId}
          prefillDay={modalState.day}
          prefillStart={modalState.time}
          onSuccess={() => { loadSchedule(); setModalState(null); }}
          onClose={() => setModalState(null)}
        />
      )}
    </div>
  );
}
