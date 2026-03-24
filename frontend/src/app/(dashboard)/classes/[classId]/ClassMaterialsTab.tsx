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

  // Delivery grid state
  const [grid, setGrid] = useState<DeliveryGrid | null>(null);
  const [localStatuses, setLocalStatuses] = useState<Record<string, MaterialDeliveryStatus>>({});
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [deliveryMsg, setDeliveryMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadMaterials = useCallback(() => {
    apiClient
      .get<{ data: ClassMaterial[] }>(`/api/classes/${classId}/class-materials`)
      .then((res) => setMaterials(res.data.data))
      .catch(() => setListError(t('loadMaterialsError')));
  }, [classId, t]);

  const loadGrid = useCallback(() => {
    apiClient
      .get<{ data: DeliveryGrid }>(`/api/classes/${classId}/class-materials/delivery`)
      .then((res) => {
        setGrid(res.data.data);
        // Initialize localStatuses from loaded data
        const init: Record<string, MaterialDeliveryStatus> = {};
        for (const row of res.data.data.rows) {
          for (const [matId, status] of Object.entries(row.statuses)) {
            init[`${matId}:${row.enrollmentId}`] = status as MaterialDeliveryStatus;
          }
        }
        setLocalStatuses(init);
      })
      .catch(() => {/* grid load silently degrades */});
  }, [classId]);

  useEffect(() => {
    loadMaterials();
    loadGrid();
  }, [loadMaterials, loadGrid]);

  const handleAddItem = async () => {
    if (!newItemName.trim()) return;
    setAddingItem(true);
    try {
      await apiClient.post(`/api/classes/${classId}/class-materials`, { name: newItemName.trim() });
      setNewItemName('');
      loadMaterials();
      loadGrid();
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
      loadGrid();
    } catch {
      setListError(t('loadMaterialsError'));
    }
  };

  const handleStatusChange = (materialId: number, enrollmentId: number, status: MaterialDeliveryStatus) => {
    setLocalStatuses((prev) => ({ ...prev, [`${materialId}:${enrollmentId}`]: status }));
  };

  const handleSaveDelivery = async () => {
    if (!grid) return;
    setSavingDelivery(true);
    setDeliveryMsg(null);
    try {
      const updates = grid.rows.flatMap((row) =>
        grid.materials.map((mat) => ({
          classMaterialId: mat.classMaterialId,
          enrollmentId: row.enrollmentId,
          status: localStatuses[`${mat.classMaterialId}:${row.enrollmentId}`] ?? 'Pending',
        }))
      );
      await apiClient.put(`/api/classes/${classId}/class-materials/delivery`, { updates });
      setDeliveryMsg({ type: 'success', text: t('deliverySuccess') });
    } catch {
      setDeliveryMsg({ type: 'error', text: t('deliveryError') });
    } finally {
      setSavingDelivery(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Supply List */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-text-primary">{t('supplyList')}</h3>
        {listError && <p className="text-xs text-red-500">{listError}</p>}

        {materials.length > 0 && (
          <ul className="divide-y divide-border-subtle rounded-md border border-border-subtle overflow-hidden">
            {materials.map((m) => (
              <li key={m.classMaterialId} className="flex items-center justify-between px-3 py-2 gap-3">
                <span className="text-sm text-text-primary">{m.name}</span>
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

        {materials.length === 0 && <p className="text-sm text-text-muted">{t('noSupplyItems')}</p>}

        <div className="flex gap-2">
          <input
            type="text"
            value={newItemName}
            onChange={(e) => setNewItemName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddItem()}
            placeholder={t('supplyItemPlaceholder')}
            maxLength={300}
            className="flex-1 rounded border border-border-subtle px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            type="button"
            onClick={handleAddItem}
            disabled={addingItem || !newItemName.trim()}
            className="rounded bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary/90 disabled:opacity-50"
          >
            {t('addSupplyItem')}
          </button>
        </div>
      </div>

      {/* Delivery Tracking */}
      {grid && grid.materials.length > 0 && grid.rows.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-text-primary">{t('deliveryTracking')}</h3>
          <div className="overflow-x-auto rounded-md border border-border-subtle">
            <table className="min-w-full text-sm">
              <thead className="bg-bg-subtle">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-text-secondary">{t('studentColumn')}</th>
                  {grid.materials.map((m) => (
                    <th key={m.classMaterialId} className="px-3 py-2 text-left text-xs font-semibold text-text-secondary">
                      {m.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {grid.rows.map((row) => (
                  <tr key={row.enrollmentId}>
                    <td className="px-3 py-2 text-sm text-text-primary whitespace-nowrap">{row.studentName}</td>
                    {grid.materials.map((mat) => (
                      <td key={mat.classMaterialId} className="px-3 py-2">
                        <select
                          value={localStatuses[`${mat.classMaterialId}:${row.enrollmentId}`] ?? 'Pending'}
                          onChange={(e) =>
                            handleStatusChange(mat.classMaterialId, row.enrollmentId, e.target.value as MaterialDeliveryStatus)
                          }
                          className="rounded border border-border-subtle px-1.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                        >
                          {DELIVERY_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>{t(`deliveryStatus.${opt}`)}</option>
                          ))}
                        </select>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {deliveryMsg && (
            <p className={`text-xs ${deliveryMsg.type === 'success' ? 'text-green-600' : 'text-red-500'}`}>
              {deliveryMsg.text}
            </p>
          )}

          <button
            type="button"
            onClick={handleSaveDelivery}
            disabled={savingDelivery}
            className="rounded bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
          >
            {savingDelivery ? t('savingDelivery') : t('saveDelivery')}
          </button>
        </div>
      )}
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
