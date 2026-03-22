'use client';

import { useTranslation } from 'react-i18next';
import type { ScheduleSlot, DayOfWeek } from '@/types/scheduleSlot';

const GRID_START = 7;   // 07:00
const GRID_END = 15;    // 15:00
const PX_PER_HOUR = 60; // 60px per hour

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTop(minutes: number): number {
  return ((minutes - GRID_START * 60) / 60) * PX_PER_HOUR;
}

function minutesToHeight(start: string, end: string): number {
  return ((timeToMinutes(end) - timeToMinutes(start)) / 60) * PX_PER_HOUR;
}

const DAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const HOURS = Array.from({ length: GRID_END - GRID_START }, (_, i) => GRID_START + i);

interface Props {
  slots: ScheduleSlot[];
  recessStart: string | null;
  recessEnd: string | null;
  recessStart2?: string | null;
  recessEnd2?: string | null;
  readOnly?: boolean;
  onCellClick?: (day: DayOfWeek, time: string) => void;
  onSlotClick?: (slot: ScheduleSlot) => void;
}

export default function ScheduleGrid({ slots, recessStart, recessEnd, recessStart2, recessEnd2, readOnly, onCellClick, onSlotClick }: Props) {
  const { t } = useTranslation('schedule');
  const gridHeight = (GRID_END - GRID_START) * PX_PER_HOUR;

  const slotsByDay = new Map<DayOfWeek, ScheduleSlot[]>();
  for (const day of DAYS) slotsByDay.set(day, []);
  for (const slot of slots) slotsByDay.get(slot.dayOfWeek)?.push(slot);

  const recessTop = recessStart ? minutesToTop(timeToMinutes(recessStart)) : null;
  const recessHeight = recessStart && recessEnd
    ? minutesToHeight(recessStart, recessEnd)
    : null;

  const recess2Top    = recessStart2 ? minutesToTop(timeToMinutes(recessStart2)) : null;
  const recess2Height = recessStart2 && recessEnd2 ? minutesToHeight(recessStart2, recessEnd2) : null;

  return (
    <div className="flex overflow-x-auto">
      {/* Time axis */}
      <div className="flex-shrink-0 w-12 relative" style={{ height: gridHeight }}>
        {HOURS.map((h) => (
          <div key={h} className="absolute left-0 text-xs text-gray-400"
            style={{ top: (h - GRID_START) * PX_PER_HOUR - 6 }}>
            {String(h).padStart(2, '0')}:00
          </div>
        ))}
      </div>

      {/* Day columns */}
      {DAYS.map((day) => (
        <div key={day} className="flex-1 min-w-32">
          <div className="text-center text-xs font-semibold text-gray-600 py-2 border-b border-gray-200">
            {t(`days.${day}`)}
          </div>
          <div
            className="relative border-r border-gray-200 cursor-pointer"
            style={{ height: gridHeight }}
            onClick={!readOnly && onCellClick ? (e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const y = e.clientY - rect.top;
              const minutes = Math.floor(y / PX_PER_HOUR * 60) + GRID_START * 60;
              const h = Math.floor(minutes / 60);
              const m = minutes % 60 < 30 ? '00' : '30';
              onCellClick(day, `${String(h).padStart(2, '0')}:${m}`);
            } : undefined}
          >
            {/* Hour grid lines */}
            {HOURS.map((h) => (
              <div key={h} className="absolute left-0 right-0 border-t border-gray-100"
                style={{ top: (h - GRID_START) * PX_PER_HOUR }} />
            ))}

            {/* Recess band */}
            {recessTop !== null && recessHeight !== null && (
              <div className="absolute left-0 right-0 bg-amber-100 border-y border-amber-300 flex items-center justify-center z-10"
                style={{ top: recessTop, height: recessHeight }}>
                <span className="text-xs font-medium text-amber-700">{t('recess')}</span>
              </div>
            )}

            {/* Second recess band */}
            {recess2Top !== null && recess2Height !== null && (
              <div className="absolute left-0 right-0 bg-amber-100 border-y border-amber-300 flex items-center justify-center z-10"
                style={{ top: recess2Top, height: recess2Height }}>
                <span className="text-xs font-medium text-amber-700">{t('recess')}</span>
              </div>
            )}

            {/* Slots */}
            {slotsByDay.get(day)?.map((slot) => (
              <div
                key={slot.scheduleSlotId}
                className="absolute left-1 right-1 rounded bg-blue-500 text-white text-xs p-1 overflow-hidden z-20 cursor-pointer hover:bg-blue-600"
                style={{
                  top: minutesToTop(timeToMinutes(slot.startTime)) + 1,
                  height: minutesToHeight(slot.startTime, slot.endTime) - 2,
                }}
                onClick={(e) => { e.stopPropagation(); onSlotClick?.(slot); }}
              >
                <div className="font-semibold truncate">{slot.class.course.courseName}</div>
                <div className="truncate opacity-80">
                  {slot.class.teacher.user.firstName} {slot.class.teacher.user.lastName}
                </div>
                <div className="opacity-70">{slot.startTime}–{slot.endTime}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
