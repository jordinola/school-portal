'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';

interface SchoolLevel {
  schoolLevelId: number;
  type: string;
  name: string;
  description: string | null;
  recessStartTime: string | null;
  recessEndTime: string | null;
  recess2StartTime: string | null;
  recess2EndTime: string | null;
}

interface LevelCardProps {
  level: SchoolLevel;
}

function LevelCard({ level }: LevelCardProps) {
  const { t } = useTranslation('schoolLevels');
  const [form, setForm] = useState({
    name: level.name,
    description: level.description ?? '',
    recessStartTime: level.recessStartTime ?? '',
    recessEndTime: level.recessEndTime ?? '',
    recess2StartTime: level.recess2StartTime ?? '',
    recess2EndTime: level.recess2EndTime ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setMessage(null);
    try {
      await apiClient.put(`/api/school-levels/${level.schoolLevelId}`, {
        name: form.name,
        description: form.description || null,
        recessStartTime: form.recessStartTime || null,
        recessEndTime: form.recessEndTime || null,
        recess2StartTime: form.recess2StartTime || null,
        recess2EndTime: form.recess2EndTime || null,
      });
      setMessage({ type: 'success', text: t('saveSuccess') });
    } catch {
      setMessage({ type: 'error', text: t('saveError') });
    } finally {
      setSaving(false);
    }
  }, [form, level.schoolLevelId, t]);

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-6 space-y-4">
      <h3 className="font-semibold text-gray-900">{level.type}</h3>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('name')}</label>
        <input
          type="text"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('description')}</label>
        <textarea
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          rows={2}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('recessStartTime')}</label>
          <input
            type="time"
            value={form.recessStartTime}
            onChange={(e) => setForm((f) => ({ ...f, recessStartTime: e.target.value }))}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('recessEndTime')}</label>
          <input
            type="time"
            value={form.recessEndTime}
            onChange={(e) => setForm((f) => ({ ...f, recessEndTime: e.target.value }))}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <p className="text-xs font-medium text-gray-500 mt-2 mb-1">Second recess (optional)</p>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('recess2StartTime')}</label>
          <input
            type="time"
            value={form.recess2StartTime}
            onChange={(e) => setForm((f) => ({ ...f, recess2StartTime: e.target.value }))}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('recess2EndTime')}</label>
          <input
            type="time"
            value={form.recess2EndTime}
            onChange={(e) => setForm((f) => ({ ...f, recess2EndTime: e.target.value }))}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {message && (
        <p className={`text-sm ${message.type === 'success' ? 'text-green-600' : 'text-red-600'}`}>
          {message.text}
        </p>
      )}

      <button
        onClick={handleSave}
        disabled={saving}
        className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {saving ? t('saving') : t('save')}
      </button>
    </div>
  );
}

export default function SchoolLevelsTab() {
  const [levels, setLevels] = useState<SchoolLevel[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get('/api/school-levels').then((res) => {
      setLevels(res.data.data);
      setLoading(false);
    });
  }, []);

  if (loading) return <div className="py-8 text-center text-gray-500">Loading...</div>;

  return (
    <div className="space-y-4">
      {levels.map((level) => (
        <LevelCard key={level.schoolLevelId} level={level} />
      ))}
    </div>
  );
}
