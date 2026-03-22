'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import ScheduleGrid from './ScheduleGrid';
import type { ScheduleSlot } from '@/types/scheduleSlot';

interface Section { sectionId: number; sectionName: string }

interface Props {
  termId: number;
  recessStart: string | null;
  recessEnd: string | null;
}

// Local minimal type — ComparePanel only needs id + name from grade level
interface GradeLevelOption { gradeLevelId: number; levelName: string }

export default function ComparePanel({ termId, recessStart, recessEnd }: Props) {
  const { t } = useTranslation('schedule');
  const [gradeLevels, setGradeLevels] = useState<GradeLevelOption[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [selectedGl, setSelectedGl] = useState<number | null>(null);
  const [selectedSection, setSelectedSection] = useState<number | null>(null);
  const [slots, setSlots] = useState<ScheduleSlot[]>([]);

  useEffect(() => {
    apiClient.get<{ data: GradeLevelOption[] }>('/api/grade-levels').then((res) => setGradeLevels(res.data.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedGl) return;
    apiClient.get(`/api/grade-levels/${selectedGl}`).then((res) => {
      setSections(res.data.data.sections ?? []);
    }).catch(() => {});
  }, [selectedGl]);

  useEffect(() => {
    if (!selectedSection) { setSlots([]); return; }
    apiClient.get(`/api/sections/${selectedSection}/schedule?termId=${termId}`).then((res) => {
      setSlots(res.data.data);
    }).catch(() => {});
  }, [selectedSection, termId]);

  return (
    <div className="flex flex-col h-full border-l border-gray-200 pl-4">
      <div className="flex gap-3 mb-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">{t('compareGradeLevel')}</label>
          <select
            value={selectedGl ?? ''}
            onChange={(e) => { setSelectedGl(Number(e.target.value)); setSelectedSection(null); }}
            className="rounded border border-gray-300 px-2 py-1 text-sm"
          >
            <option value="">{t('selectSection')}</option>
            {gradeLevels.map((gl) => (
              <option key={gl.gradeLevelId} value={gl.gradeLevelId}>{gl.levelName}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">{t('compareSection')}</label>
          <select
            value={selectedSection ?? ''}
            onChange={(e) => setSelectedSection(Number(e.target.value))}
            className="rounded border border-gray-300 px-2 py-1 text-sm"
            disabled={!sections.length}
          >
            <option value="">{t('selectSection')}</option>
            {sections.map((s) => (
              <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <ScheduleGrid
          slots={slots}
          recessStart={recessStart}
          recessEnd={recessEnd}
          readOnly
        />
      </div>
    </div>
  );
}
