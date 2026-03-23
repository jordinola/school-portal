'use client';

import { useState, useEffect } from 'react';
import ScheduleGrid from './ScheduleGrid';
import type { ScheduleSlot } from '@/types/scheduleSlot';

interface GradeLevelOption {
  gradeLevelId: number;
  levelName: string;
  schoolLevel: {
    recessStartTime: string | null;
    recessEndTime: string | null;
    recess2StartTime: string | null;
    recess2EndTime: string | null;
  };
}

interface Props {
  sectionId: number | null;
  gradeLevels: GradeLevelOption[];
  selectedGl: number | null;
}

export default function ComparePanel({ sectionId, gradeLevels, selectedGl }: Props) {
  const [slots, setSlots] = useState<ScheduleSlot[]>([]);

  const sl = gradeLevels.find((gl) => gl.gradeLevelId === selectedGl)?.schoolLevel ?? null;
  const recessStart  = sl?.recessStartTime ?? null;
  const recessEnd    = sl?.recessEndTime ?? null;
  const recessStart2 = sl?.recess2StartTime ?? null;
  const recessEnd2   = sl?.recess2EndTime ?? null;

  useEffect(() => {
    if (!sectionId) { setSlots([]); return; }
    import('@/lib/axios').then(({ default: apiClient }) => {
      apiClient.get<{ data: ScheduleSlot[] }>(`/api/sections/${sectionId}/schedule`)
        .then((res) => setSlots(res.data.data))
        .catch(() => setSlots([]));
    });
  }, [sectionId]);

  return (
    <ScheduleGrid
      slots={slots}
      recessStart={recessStart}
      recessEnd={recessEnd}
      recessStart2={recessStart2}
      recessEnd2={recessEnd2}
      readOnly
    />
  );
}
