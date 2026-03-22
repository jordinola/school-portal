'use client';

import { useState, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import type { CreateSlotForm, DayOfWeek, SlotConflictError } from '@/types/scheduleSlot';

// Design note: The modal fetches the section's classes itself so it can be
// opened regardless of whether a classId is known at the call site.

interface ClassOption {
  classId: number;
  className: string;
  course: { courseName: string };
}

interface Props {
  sectionId: number;
  prefillClassId?: number | null;
  prefillDay: DayOfWeek;
  prefillStart: string;
  prefillEnd?: string;
  prefillRoom?: string;
  onSuccess: () => void;
  onClose: () => void;
}

export default function SlotModal({ sectionId, prefillClassId, prefillDay, prefillStart, prefillEnd, prefillRoom, onSuccess, onClose }: Props) {
  const { t } = useTranslation('schedule');
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [classId, setClassId] = useState<number | null>(prefillClassId ?? null);
  const [form, setForm] = useState<CreateSlotForm>({
    dayOfWeek: prefillDay,
    startTime: prefillStart,
    endTime: prefillEnd ?? '',
    roomNumber: prefillRoom ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoadingClasses(true);
    apiClient
      .get<{ data: ClassOption[] }>(`/api/classes?sectionId=${sectionId}`)
      .then((res) => {
        const data = res.data.data ?? [];
        setClasses(data);
        // Auto-select if only one class and none pre-selected
        if (!prefillClassId && data.length === 1) {
          setClassId(data[0].classId);
        }
      })
      .catch(() => { setClasses([]); })
      .finally(() => setLoadingClasses(false));
  }, [sectionId, prefillClassId]);

  const handleSave = useCallback(async () => {
    if (!classId) return;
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
          <label className="block text-sm font-medium text-gray-700 mb-1">Class</label>
          {loadingClasses ? (
            <p className="text-sm text-gray-400 py-2">Loading classes…</p>
          ) : classes.length === 0 ? (
            <p className="text-sm text-amber-600 py-2">No classes found for this section. Add classes first.</p>
          ) : (
            <select
              value={classId ?? ''}
              onChange={(e) => setClassId(Number(e.target.value) || null)}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">Select a class</option>
              {classes.map((c) => (
                <option key={c.classId} value={c.classId}>
                  {c.course.courseName} — {c.className}
                </option>
              ))}
            </select>
          )}
        </div>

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
          <button onClick={handleSave} disabled={saving || !classId}
            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
            {saving ? t('slotModal.saving') : t('slotModal.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
