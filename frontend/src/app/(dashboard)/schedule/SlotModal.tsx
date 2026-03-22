'use client';

import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import type { CreateSlotForm, DayOfWeek, SlotConflictError } from '@/types/scheduleSlot';

// Design note: The modal operates on an existing Class (classId is required before opening).
// A Class already encapsulates Course + Teacher + Section + Term as a single course assignment.
// The modal's job is only to define the day/time/room for that class's schedule slot.

interface Props {
  classId: number;
  prefillDay: DayOfWeek;
  prefillStart: string;
  onSuccess: () => void;
  onClose: () => void;
}

export default function SlotModal({ classId, prefillDay, prefillStart, onSuccess, onClose }: Props) {
  const { t } = useTranslation('schedule');
  const [form, setForm] = useState<CreateSlotForm>({
    dayOfWeek: prefillDay,
    startTime: prefillStart,
    endTime: '',
    roomNumber: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      await apiClient.post(`/api/classes/${classId}/slots`, form);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const e = err as { response?: { data?: SlotConflictError } };
      const data = e?.response?.data;
      if (data?.error) {
        setError(t(`errors.${data.error}`, data.detail ?? {}));
      } else {
        setError('Failed to save slot');
      }
    } finally {
      setSaving(false);
    }
  }, [classId, form, onSuccess, onClose, t]);

  const days: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl space-y-4">
        <h2 className="text-base font-semibold">{t('slotModal.titleCreate')}</h2>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('slotModal.day')}</label>
          <select
            value={form.dayOfWeek}
            onChange={(e) => setForm((f) => ({ ...f, dayOfWeek: e.target.value as DayOfWeek }))}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
          >
            {days.map((d) => <option key={d} value={d}>{t(`days.${d}`)}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('slotModal.startTime')}</label>
            <input type="time" value={form.startTime}
              onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('slotModal.endTime')}</label>
            <input type="time" value={form.endTime}
              onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm" />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('slotModal.room')}</label>
          <input type="text" value={form.roomNumber ?? ''} placeholder={t('slotModal.roomPlaceholder')}
            onChange={(e) => setForm((f) => ({ ...f, roomNumber: e.target.value }))}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm" />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="text-sm text-gray-600 hover:underline">{t('slotModal.cancel')}</button>
          <button onClick={handleSave} disabled={saving}
            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
            {saving ? t('slotModal.saving') : t('slotModal.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
