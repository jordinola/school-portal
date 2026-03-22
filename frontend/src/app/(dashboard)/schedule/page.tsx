'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import ScheduleGrid from './ScheduleGrid';
import SlotModal from './SlotModal';
import ComparePanel from './ComparePanel';
import type { ScheduleSlot, DayOfWeek } from '@/types/scheduleSlot';
import type { GradeLevelDetail } from '@/types/gradeLevel';
import type { Term, AcademicYearCurrent } from '@/types/academicYear';

interface Section { sectionId: number; sectionName: string }
// Named GradeLevelSummary to avoid shadowing the exported GradeLevel from @/types/gradeLevel
interface GradeLevelSummary {
  gradeLevelId: number;
  levelName: string;
  schoolLevel: { recessStartTime: string | null; recessEndTime: string | null };
}

export default function SchedulePage() {
  const { t } = useTranslation('schedule');
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.roles?.includes('Administrator');

  const [gradeLevels, setGradeLevels] = useState<GradeLevelSummary[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [terms, setTerms] = useState<Term[]>([]);
  const [selectedGl, setSelectedGl] = useState<number | null>(null);
  const [selectedSection, setSelectedSection] = useState<number | null>(null);
  const [selectedTerm, setSelectedTerm] = useState<number | null>(null);
  const [slots, setSlots] = useState<ScheduleSlot[]>([]);
  const [sectionClasses, setSectionClasses] = useState<{ classId: number }[]>([]);
  const [compareMode, setCompareMode] = useState(false);
  const [modalState, setModalState] = useState<{ day: DayOfWeek; time: string } | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);

  // Load grade levels and terms on mount
  useEffect(() => {
    apiClient.get<{ data: GradeLevelSummary[] }>('/api/grade-levels').then((res) =>
      setGradeLevels(res.data.data)
    ).catch(() => {});
    apiClient.get<{ data: AcademicYearCurrent }>('/api/academic-years/current').then((res) =>
      setTerms(res.data.data?.terms ?? [])
    ).catch(() => {});
  }, []);

  // Load sections when grade level changes
  useEffect(() => {
    if (!selectedGl) return;
    apiClient.get<{ data: GradeLevelDetail }>(`/api/grade-levels/${selectedGl}`).then((res) => {
      setSections(res.data.data.sections ?? []);
    });
  }, [selectedGl]);

  // Load schedule when section + term selected
  const loadSchedule = useCallback(() => {
    if (!selectedSection || !selectedTerm) return;
    apiClient
      .get<{ data: ScheduleSlot[] }>(`/api/sections/${selectedSection}/schedule?termId=${selectedTerm}`)
      .then((res) => setSlots(res.data.data))
      .catch(() => setSlots([]));
    // Also load classes for this section+term (needed to open the slot modal on empty cells)
    apiClient.get<{ data: { classId: number }[] }>(`/api/classes?termId=${selectedTerm}`)
      .then((res) => setSectionClasses(res.data.data))
      .catch(() => setSectionClasses([]));
  }, [selectedSection, selectedTerm]);

  useEffect(() => { loadSchedule(); }, [loadSchedule]);

  const recessStart = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recessStartTime ?? null;
  const recessEnd = gradeLevels.find((g) => g.gradeLevelId === selectedGl)?.schoolLevel.recessEndTime ?? null;

  const handleCellClick = useCallback((day: DayOfWeek, time: string) => {
    if (!isAdmin || !selectedSection || !selectedTerm) return;
    const classId = slots[0]?.classId ?? sectionClasses[0]?.classId ?? null;
    setSelectedClassId(classId);
    setModalState({ day, time });
  }, [isAdmin, selectedSection, selectedTerm, slots, sectionClasses]);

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

          {/* Term */}
          <select
            value={selectedTerm ?? ''}
            onChange={(e) => setSelectedTerm(Number(e.target.value))}
            disabled={!terms.length}
            className="rounded border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-50"
          >
            <option value="">{t('termSelector')}</option>
            {terms.map((term) => (
              <option key={term.termId} value={term.termId}>{term.termName}</option>
            ))}
          </select>

          {selectedSection && selectedTerm && (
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
      {selectedSection && selectedTerm ? (
        <div className={`flex flex-1 gap-4 overflow-auto ${compareMode ? 'divide-x divide-gray-200' : ''}`}>
          <div className={compareMode ? 'w-1/2 overflow-auto' : 'flex-1 overflow-auto'}>
            <ScheduleGrid
              slots={slots}
              recessStart={recessStart}
              recessEnd={recessEnd}
              readOnly={!isAdmin}
              onCellClick={handleCellClick}
              onSlotClick={(slot) => {
                if (!isAdmin) return;
                setSelectedClassId(slot.classId);
                setModalState({ day: slot.dayOfWeek, time: slot.startTime });
              }}
            />
          </div>

          {compareMode && selectedTerm && (
            <div className="w-1/2 overflow-auto">
              <h2 className="text-sm font-semibold text-gray-700 mb-2 px-4">{t('comparePanel')}</h2>
              <ComparePanel termId={selectedTerm} recessStart={recessStart} recessEnd={recessEnd} />
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
          {t('selectSection')} + {t('termSelector')}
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
