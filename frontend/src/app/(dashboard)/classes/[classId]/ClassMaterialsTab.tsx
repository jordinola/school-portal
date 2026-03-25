'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import type { ClassMaterial, DeliveryGrid, MaterialDeliveryStatus, MyMaterialStatus } from '@/types/classMaterial';

interface Props {
  classId: number;
}

const STATUS_BADGE: Record<MaterialDeliveryStatus, string> = {
  Pending: 'bg-gray-100 text-gray-600',
  PartiallyDelivered: 'bg-amber-100 text-amber-700',
  Delivered: 'bg-green-100 text-green-700',
};

const DELIVERY_OPTIONS: MaterialDeliveryStatus[] = ['Pending', 'PartiallyDelivered', 'Delivered'];

// ── Student read-only view ──────────────────────────────────────────────────

function MyMaterialsView({ classId }: { classId: number }) {
  const { t } = useTranslation('classes');
  const [items, setItems] = useState<MyMaterialStatus[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get<{ data: MyMaterialStatus[] }>(`/api/classes/${classId}/class-materials/my-status`)
      .then((res) => setItems(res.data.data))
      .catch(() => setError(t('loadMaterialsError')));
  }, [classId, t]);

  if (error) return <p className="text-sm text-red-500">{error}</p>;
  if (!items) return <p className="text-sm text-text-muted">Loading...</p>;
  if (items.length === 0) return <p className="text-sm text-text-muted">{t('noMyMaterials')}</p>;

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-text-primary">{t('myMaterials')}</h3>
      <ul className="divide-y divide-border-subtle rounded-md border border-border-subtle overflow-hidden">
        {items.map((item) => (
          <li key={item.classMaterialId} className="flex items-center justify-between px-3 py-2 gap-3">
            <span className="text-sm text-text-primary">{item.materialName}</span>
            <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[item.status]}`}>
              {t(`deliveryStatus.${item.status}`)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Teacher/Admin view ──────────────────────────────────────────────────────

function TeacherMaterialsView({ classId }: { classId: number }) {
  const { t } = useTranslation('classes');

  // Supply list state
  const [materials, setMaterials] = useState<ClassMaterial[]>([]);
  const [newItemName, setNewItemName] = useState('');
  const [addingItem, setAddingItem] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // View state
  const [view, setView] = useState<'supplyList' | 'statusUpdate'>('supplyList');

  // Status update view state
  const [grid, setGrid] = useState<DeliveryGrid | null>(null);
  const [gridLoading, setGridLoading] = useState(false);
  const [gridError, setGridError] = useState<string | null>(null);
  const [localStatuses, setLocalStatuses] = useState<Record<string, MaterialDeliveryStatus>>({});
  const [expandedEnrollmentId, setExpandedEnrollmentId] = useState<number | null>(null);
  const [savingFor, setSavingFor] = useState<number | null>(null);
  const [saveMsg, setSaveMsg] = useState<Record<number, { type: 'success' | 'error'; text: string }>>({});

  const loadMaterials = useCallback(() => {
    apiClient
      .get<{ data: ClassMaterial[] }>(`/api/classes/${classId}/class-materials`)
      .then((res) => setMaterials(res.data.data))
      .catch(() => setListError(t('loadMaterialsError')));
  }, [classId, t]);

  useEffect(() => { loadMaterials(); }, [loadMaterials]);

  const handleAddItem = async () => {
    if (!newItemName.trim()) return;
    setAddingItem(true);
    try {
      await apiClient.post(`/api/classes/${classId}/class-materials`, { name: newItemName.trim() });
      setNewItemName('');
      loadMaterials();
    } catch {
      setListError(t('loadMaterialsError'));
    } finally {
      setAddingItem(false);
    }
  };

  const handleDelete = async (materialId: number) => {
    try {
      await apiClient.delete(`/api/classes/${classId}/class-materials/${materialId}`);
      loadMaterials();
    } catch {
      setListError(t('loadMaterialsError'));
    }
  };

  const handleOpenStatusUpdate = async () => {
    setGridLoading(true);
    setGridError(null);
    try {
      const res = await apiClient.get<{ data: DeliveryGrid }>(
        `/api/classes/${classId}/class-materials/delivery`
      );
      const data = res.data.data;
      setGrid(data);
      const init: Record<string, MaterialDeliveryStatus> = {};
      for (const row of data.rows) {
        for (const [matId, status] of Object.entries(row.statuses)) {
          init[`${matId}:${row.enrollmentId}`] = status as MaterialDeliveryStatus;
        }
      }
      setLocalStatuses(init);
      setExpandedEnrollmentId(null);
      setSaveMsg({});
      setView('statusUpdate');
    } catch {
      setGridError(t('loadMaterialsError'));
    } finally {
      setGridLoading(false);
    }
  };

  const handleToggleStudent = (enrollmentId: number) => {
    setExpandedEnrollmentId((prev) => (prev === enrollmentId ? null : enrollmentId));
  };

  const handleStatusChange = (
    materialId: number,
    enrollmentId: number,
    status: MaterialDeliveryStatus
  ) => {
    setLocalStatuses((prev) => ({ ...prev, [`${materialId}:${enrollmentId}`]: status }));
  };

  const handleSaveStudent = async (enrollmentId: number) => {
    if (!grid) return;
    setSavingFor(enrollmentId);
    try {
      const updates = grid.materials.map((mat) => ({
        classMaterialId: mat.classMaterialId,
        enrollmentId,
        status: localStatuses[`${mat.classMaterialId}:${enrollmentId}`] ?? 'Pending',
      }));
      await apiClient.put(`/api/classes/${classId}/class-materials/delivery`, { updates });
      setLocalStatuses((prev) => {
        const next = { ...prev };
        for (const u of updates) {
          next[`${u.classMaterialId}:${enrollmentId}`] = u.status;
        }
        return next;
      });
      setSaveMsg((prev) => ({
        ...prev,
        [enrollmentId]: { type: 'success', text: t('studentStatusSaved') },
      }));
      setExpandedEnrollmentId(null);
    } catch {
      setSaveMsg((prev) => ({
        ...prev,
        [enrollmentId]: { type: 'error', text: t('studentStatusError') },
      }));
    } finally {
      setSavingFor(null);
    }
  };

  // ── Status Update view ────────────────────────────────────────────────────
  if (view === 'statusUpdate') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setView('supplyList')}
            className="text-sm text-blue-600 hover:underline"
          >
            ← {t('backToSupplyList')}
          </button>
          <h3 className="text-sm font-semibold text-gray-900">{t('statusUpdateHeading')}</h3>
        </div>

        {gridLoading && <p className="text-sm text-gray-400">{t('saving')}</p>}
        {gridError && <p className="text-sm text-red-500">{gridError}</p>}

        {grid && grid.rows.length === 0 && (
          <p className="text-sm text-gray-400">{t('noEnrolledStudents')}</p>
        )}

        {grid && grid.rows.length > 0 && (
          <ul className="divide-y divide-gray-100 rounded-md border border-gray-200 overflow-hidden">
            {grid.rows.map((row) => {
              const isExpanded = expandedEnrollmentId === row.enrollmentId;
              return (
                <li key={row.enrollmentId}>
                  <button
                    type="button"
                    onClick={() => handleToggleStudent(row.enrollmentId)}
                    className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50"
                  >
                    <span className="text-sm font-medium text-gray-900">{row.studentName}</span>
                    <span className="text-xs text-gray-400">{isExpanded ? '▼' : '▶'}</span>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 space-y-3 bg-gray-50 border-t border-gray-100">
                      <ul className="space-y-2 pt-3">
                        {grid.materials.map((mat) => (
                          <li key={mat.classMaterialId} className="flex items-center justify-between gap-3">
                            <span className="text-sm text-gray-800">{mat.name}</span>
                            <select
                              value={
                                localStatuses[`${mat.classMaterialId}:${row.enrollmentId}`] ?? 'Pending'
                              }
                              onChange={(e) =>
                                handleStatusChange(
                                  mat.classMaterialId,
                                  row.enrollmentId,
                                  e.target.value as MaterialDeliveryStatus
                                )
                              }
                              className="rounded border border-gray-300 px-1.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                              {DELIVERY_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {t(`deliveryStatus.${opt}`)}
                                </option>
                              ))}
                            </select>
                          </li>
                        ))}
                      </ul>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleSaveStudent(row.enrollmentId)}
                          disabled={savingFor === row.enrollmentId}
                          className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {savingFor === row.enrollmentId ? t('saving') : t('save')}
                        </button>
                        {saveMsg[row.enrollmentId] && (
                          <span
                            className={`text-xs ${
                              saveMsg[row.enrollmentId].type === 'success'
                                ? 'text-green-600'
                                : 'text-red-500'
                            }`}
                          >
                            {saveMsg[row.enrollmentId].text}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  // ── Supply List view ──────────────────────────────────────────────────────
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-900">{t('supplyList')}</h3>
        {materials.length > 0 && (
          <button
            type="button"
            onClick={handleOpenStatusUpdate}
            disabled={gridLoading}
            className="rounded border border-blue-300 px-3 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 disabled:opacity-50"
          >
            {gridLoading ? t('saving') : t('updateStatus')}
          </button>
        )}
      </div>

      {listError && <p className="text-xs text-red-500">{listError}</p>}

      {materials.length > 0 && (
        <ul className="divide-y divide-gray-100 rounded-md border border-gray-200 overflow-hidden">
          {materials.map((m) => (
            <li key={m.classMaterialId} className="flex items-center justify-between px-3 py-2 gap-3">
              <span className="text-sm text-gray-800">{m.name}</span>
              <button
                type="button"
                onClick={() => handleDelete(m.classMaterialId)}
                className="text-xs text-red-500 hover:underline shrink-0"
              >
                {t('deleteSupplyItem')}
              </button>
            </li>
          ))}
        </ul>
      )}

      {materials.length === 0 && <p className="text-sm text-gray-400">{t('noSupplyItems')}</p>}

      <div className="flex gap-2">
        <input
          type="text"
          value={newItemName}
          onChange={(e) => setNewItemName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAddItem()}
          placeholder={t('supplyItemPlaceholder')}
          maxLength={300}
          className="flex-1 rounded border border-gray-200 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="button"
          onClick={handleAddItem}
          disabled={addingItem || !newItemName.trim()}
          className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {t('addSupplyItem')}
        </button>
      </div>
    </div>
  );
}

// ── Main export ─────────────────────────────────────────────────────────────

export default function ClassMaterialsTab({ classId }: Props) {
  const { user } = useAuthStore();
  const isStudent = user?.roles?.includes('Student') ?? false;

  return isStudent
    ? <MyMaterialsView classId={classId} />
    : <TeacherMaterialsView classId={classId} />;
}
