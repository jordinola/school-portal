'use client';

import { useTranslation } from 'react-i18next';
import type { ScheduleSlot, DayOfWeek } from '@/types/scheduleSlot';

const GRID_START_MIN = 450; // 07:30 in minutes
const GRID_END_MIN = 1020;  // 17:00 in minutes
const PX_PER_HOUR = 64;     // 64px per hour

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTop(minutes: number): number {
  return ((minutes - GRID_START_MIN) / 60) * PX_PER_HOUR;
}

function minutesToHeight(start: string, end: string): number {
  return ((timeToMinutes(end) - timeToMinutes(start)) / 60) * PX_PER_HOUR;
}

const DAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const HOURS = Array.from({ length: 10 }, (_, i) => 8 + i);

interface Props {
  slots: ScheduleSlot[];
  recessStart: string | null;
  recessEnd: string | null;
  recessStart2?: string | null;
  recessEnd2?: string | null;
  readOnly?: boolean;
  onCellClick?: (day: DayOfWeek, time: string) => void;
  onSlotClick?: (slot: ScheduleSlot) => void;
  /** Override the second line inside each slot card. Defaults to teacher name. */
  getSlotSubtitle?: (slot: ScheduleSlot) => string;
}

export default function ScheduleGrid({ slots, recessStart, recessEnd, recessStart2, recessEnd2, readOnly, onCellClick, onSlotClick, getSlotSubtitle }: Props) {
  const { t } = useTranslation('schedule');
  const gridHeight = (GRID_END_MIN - GRID_START_MIN) / 60 * PX_PER_HOUR;

  const slotsByDay = new Map<DayOfWeek, ScheduleSlot[]>();
  for (const day of DAYS) slotsByDay.set(day, []);
  for (const slot of slots) slotsByDay.get(slot.dayOfWeek)?.push(slot);

  const recessTop = recessStart ? minutesToTop(timeToMinutes(recessStart)) : null;
  const recessHeight = recessStart && recessEnd ? minutesToHeight(recessStart, recessEnd) : null;
  const recess2Top = recessStart2 ? minutesToTop(timeToMinutes(recessStart2)) : null;
  const recess2Height = recessStart2 && recessEnd2 ? minutesToHeight(recessStart2, recessEnd2) : null;

  return (
    <div className="border border-border-subtle rounded-lg overflow-hidden overflow-x-auto">
      <div className="flex items-start">
        {/* Time axis */}
        <div className="flex-shrink-0 w-14 flex flex-col bg-bg-subtle border-r border-border-subtle">
          {/* Spacer matches day-header height */}
          <div className="py-3 border-b border-border-subtle text-xs invisible select-none">00:00</div>
          <div className="relative" style={{ height: gridHeight }}>
            <div className="absolute right-2 text-[10px] text-text-muted" style={{ top: -6 }}>07:30</div>
            {HOURS.map((h) => (
              <div key={h} className="absolute right-2 text-[10px] text-text-muted"
                style={{ top: ((h * 60 - GRID_START_MIN) / 60) * PX_PER_HOUR - 6 }}>
                {String(h).padStart(2, '0')}:00
              </div>
            ))}
          </div>
        </div>

        {/* Day columns */}
        {DAYS.map((day) => (
          <div key={day} className="flex-1 min-w-32">
            {/* Day header */}
            <div className="bg-bg-subtle border-b border-r border-border-subtle px-1 py-3 text-center text-xs font-semibold text-text-secondary">
              {t(`days.${day}`)}
            </div>

            {/* Time column body */}
            <div
              className={`relative border-r border-border-subtle ${!readOnly && onCellClick ? 'cursor-pointer' : ''}`}
              style={{ height: gridHeight }}
              onClick={!readOnly && onCellClick ? (e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const y = e.clientY - rect.top;
                const minutes = Math.floor(y / PX_PER_HOUR * 60) + GRID_START_MIN;
                const h = Math.floor(minutes / 60);
                const m = minutes % 60 < 30 ? '00' : '30';
                onCellClick(day, `${String(h).padStart(2, '0')}:${m}`);
              } : undefined}
            >
              {/* Hour grid lines */}
              {HOURS.map((h) => (
                <div key={h} className="absolute left-0 right-0 border-t border-border-subtle/50"
                  style={{ top: ((h * 60 - GRID_START_MIN) / 60) * PX_PER_HOUR }} />
              ))}

              {/* Recess band */}
              {recessTop !== null && recessHeight !== null && (
                <div className="absolute left-0 right-0 bg-warning-bg border-y border-warning-text/30 flex items-center justify-center z-10"
                  style={{ top: recessTop, height: recessHeight }}>
                  <span className="text-[10px] font-medium text-warning-text">{t('recess')}</span>
                </div>
              )}

              {/* Second recess band */}
              {recess2Top !== null && recess2Height !== null && (
                <div className="absolute left-0 right-0 bg-warning-bg border-y border-warning-text/30 flex items-center justify-center z-10"
                  style={{ top: recess2Top, height: recess2Height }}>
                  <span className="text-[10px] font-medium text-warning-text">{t('recess')}</span>
                </div>
              )}

              {/* Slots */}
              {slotsByDay.get(day)?.map((slot) => (
                <div
                  key={slot.scheduleSlotId}
                  className="absolute left-1 right-1 rounded-md bg-info-bg text-info-text border border-info-text/20 text-[11px] px-1.5 py-1 overflow-hidden z-20 cursor-pointer hover:brightness-95 transition-all"
                  style={{
                    top: minutesToTop(timeToMinutes(slot.startTime)) + 2,
                    height: minutesToHeight(slot.startTime, slot.endTime) - 4,
                  }}
                  onClick={(e) => { e.stopPropagation(); onSlotClick?.(slot); }}
                >
                  <div className="font-semibold leading-tight truncate">{slot.class.course.courseName}</div>
                  <div className="truncate opacity-75 leading-tight mt-0.5">
                    {getSlotSubtitle
                      ? getSlotSubtitle(slot)
                      : `${slot.class.teacher.user.firstName} ${slot.class.teacher.user.lastName}`}
                  </div>
                  <div className="opacity-60 leading-tight mt-0.5">{slot.startTime}–{slot.endTime}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
