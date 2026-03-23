'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import ScheduleGrid from '@/app/(dashboard)/schedule/ScheduleGrid';
import type { ScheduleSlot } from '@/types/scheduleSlot';
import { EmptyState } from '@/components/common/EmptyState';
import { Spinner } from '@/components/ui/Spinner';

interface ApiSlot {
  scheduleSlotId: number;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  roomNumber: string | null;
}

interface ApiEnrollment {
  enrollmentId: number;
  status: string;
  class: {
    classId: number;
    className: string;
    course: { courseId: number; courseName: string; courseCode: string };
    teacher: { teacherId: number; user: { firstName: string; lastName: string } };
    scheduleSlots: ApiSlot[];
  };
}

export function StudentScheduleTab({ studentId }: { studentId: number }) {
  const { t } = useTranslation('students');
  const [slots, setSlots] = useState<ScheduleSlot[]>([]);
  const [selected, setSelected] = useState<ScheduleSlot | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get<{ data: ApiEnrollment[] }>(`/api/students/${studentId}/enrollments`)
      .then((res) => {
        const built: ScheduleSlot[] = res.data.data
          .filter((e) => e.status === 'Enrolled')
          .flatMap((e) =>
            e.class.scheduleSlots.map((s) => ({
              scheduleSlotId: s.scheduleSlotId,
              classId: e.class.classId,
              dayOfWeek: s.dayOfWeek as ScheduleSlot['dayOfWeek'],
              startTime: s.startTime,
              endTime: s.endTime,
              roomNumber: s.roomNumber,
              class: {
                classId: e.class.classId,
                course: e.class.course,
                teacher: e.class.teacher,
              },
            }))
          );
        setSlots(built);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [studentId]);

  if (loading) return <div className="flex justify-center py-8"><Spinner size="md" /></div>;

  if (slots.length === 0) {
    return (
      <EmptyState
        title={t('noScheduleTitle')}
        description={t('noScheduleDescription')}
      />
    );
  }

  return (
    <>
      <ScheduleGrid
        slots={slots}
        recessStart={null}
        recessEnd={null}
        readOnly
        onSlotClick={(slot) => setSelected(slot)}
      />

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-white dark:bg-slate-800 p-6 shadow-xl space-y-4 text-gray-900 dark:text-gray-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">{selected.class.course.courseName}</h2>
              <button
                onClick={() => setSelected(null)}
                className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 flex-shrink-0"
                aria-label="Close"
              >
                <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <dt className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t('scheduleDay')}</dt>
                <dd className="mt-0.5 text-gray-900 dark:text-gray-100">{selected.dayOfWeek}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t('scheduleRoom')}</dt>
                <dd className="mt-0.5 text-gray-900 dark:text-gray-100">{selected.roomNumber ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t('scheduleStart')}</dt>
                <dd className="mt-0.5 text-gray-900 dark:text-gray-100">{selected.startTime}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t('scheduleEnd')}</dt>
                <dd className="mt-0.5 text-gray-900 dark:text-gray-100">{selected.endTime}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t('scheduleTeacher')}</dt>
                <dd className="mt-0.5 text-gray-900 dark:text-gray-100">
                  {selected.class.teacher.user.firstName} {selected.class.teacher.user.lastName}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </>
  );
}
