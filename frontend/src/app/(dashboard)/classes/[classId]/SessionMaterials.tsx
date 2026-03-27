'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import type { SessionMaterial, AddSessionMaterialForm } from '@/types/classSession';

type MaterialFormType = 'BookPages' | 'Presentation' | 'Link';

interface Props {
  materials: SessionMaterial[];
  classId: number;
  sessionId: number;
  onMaterialsChanged: () => void;
}

// ── PPT Viewer modal ────────────────────────────────────────────────────────

function MaterialViewerModal({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  const { t } = useTranslation('classes');
  const [failed, setFailed] = useState(false);
  const viewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(url)}&embedded=true`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex flex-col w-full max-w-4xl h-[80vh] rounded-xl bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
          <button type="button" onClick={onClose} className="text-sm text-gray-500 hover:text-gray-800">✕</button>
        </div>
        <div className="flex-1 overflow-hidden">
          {failed ? (
            <div className="flex flex-col items-center justify-center h-full gap-3">
              <p className="text-sm text-gray-500">Preview unavailable</p>
              <a href={url} download className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
                {t('downloadMaterial')}
              </a>
            </div>
          ) : (
            <iframe
              src={viewerUrl}
              className="w-full h-full border-0"
              onError={() => setFailed(true)}
              title={title}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ── Inline add form ─────────────────────────────────────────────────────────

const MATERIAL_TYPES: MaterialFormType[] = ['BookPages', 'Presentation', 'Link'];

function AddMaterialForm({ classId, sessionId, onAdded, onCancel }: {
  classId: number;
  sessionId: number;
  onAdded: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation('classes');
  const [type, setType] = useState<MaterialFormType>('BookPages');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      if (type === 'Presentation' && file) {
        const formData = new FormData();
        formData.append('type', type);
        formData.append('title', title);
        formData.append('file', file);
        await apiClient.post(
          `/api/classes/${classId}/sessions/${sessionId}/materials`,
          formData,
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
      } else {
        const body: AddSessionMaterialForm & { type: MaterialFormType } = { type, title };
        if (type === 'BookPages') body.notes = notes;
        if (type === 'Link') body.externalUrl = externalUrl;
        await apiClient.post(`/api/classes/${classId}/sessions/${sessionId}/materials`, body);
      }
      onAdded();
    } catch {
      setError(t('addMaterialError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-md border border-blue-200 bg-blue-50 p-4 space-y-3"
    >
      {/* Type selector */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('materialTypeLabel')}</label>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as MaterialFormType)}
          className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {MATERIAL_TYPES.map((mt) => (
            <option key={mt} value={mt}>{t(`materialType.${mt}`)}</option>
          ))}
        </select>
      </div>

      {/* Title */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('materialTitle')}</label>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t('materialTitlePlaceholder')}
          className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* BookPages: notes field */}
      {type === 'BookPages' && (
        <div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('materialTitlePlaceholder')}
            className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      )}

      {/* Link: URL field */}
      {type === 'Link' && (
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">{t('materialUrl')}</label>
          <input
            type="url"
            required
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            placeholder={t('materialUrlPlaceholder')}
            className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      )}

      {/* Presentation: file picker */}
      {type === 'Presentation' && (
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">{t('materialFile')}</label>
          <input
            type="file"
            required
            accept=".pptx,.ppt,.pdf,.key,.odp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full text-sm text-gray-600"
          />
          <p className="text-xs text-gray-400 mt-0.5">{t('materialFileHint')}</p>
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? t('addMaterialSaving') : t('save')}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
        >
          {t('cancel')}
        </button>
      </div>
    </form>
  );
}

// ── Main component ──────────────────────────────────────────────────────────

export default function SessionMaterials({ materials, classId, sessionId, onMaterialsChanged }: Props) {
  const { t } = useTranslation('classes');
  const { user } = useAuthStore();
  const isTeacher = user?.roles?.includes('Teacher') || user?.roles?.includes('Administrator');

  const [showForm, setShowForm] = useState(false);
  const [viewerMaterial, setViewerMaterial] = useState<SessionMaterial | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDelete = async (materialId: number) => {
    if (!confirm(t('deleteMaterialConfirm'))) return;
    setDeleteError(null);
    try {
      await apiClient.delete(`/api/classes/${classId}/sessions/${sessionId}/materials/${materialId}`);
      onMaterialsChanged();
    } catch {
      setDeleteError(t('deleteMaterialError'));
    }
  };

  return (
    <div className="space-y-3">
      {/* Section header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">{t('materials')}</h3>
        {isTeacher && !showForm && (
          <button type="button" onClick={() => setShowForm(true)} className="text-xs font-medium text-blue-600 hover:underline">
            {t('addMaterial')}
          </button>
        )}
      </div>

      {/* Inline form */}
      {showForm && (
        <AddMaterialForm
          classId={classId}
          sessionId={sessionId}
          onAdded={() => { setShowForm(false); onMaterialsChanged(); }}
          onCancel={() => setShowForm(false)}
        />
      )}

      {/* Material list */}
      {materials.length === 0 && !showForm ? (
        <p className="text-sm text-gray-400">{t('noMaterials')}</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-md border border-gray-200 overflow-hidden">
          {materials.map((m) => (
            <li key={m.materialId} className="px-3 py-2 flex items-center gap-2">
              <span className="text-xs font-medium text-gray-500 uppercase shrink-0">
                {t(`materialType.${m.materialType}`, { defaultValue: m.materialType })}
              </span>
              <span className="text-sm text-gray-800 flex-1 truncate">
                {m.materialType === 'BookPages' ? (m.notes ?? m.title) : m.title}
              </span>

              <div className="flex items-center gap-2 shrink-0 ml-auto">
                {m.materialType === 'Presentation' && m.fileUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => setViewerMaterial(m)}
                      className="text-xs text-blue-600 hover:underline"
                    >
                      {t('viewMaterial')}
                    </button>
                    <a href={m.fileUrl} download className="text-xs text-gray-500 hover:underline">
                      {t('downloadMaterial')}
                    </a>
                  </>
                )}
                {m.materialType === 'Link' && (m.externalUrl ?? m.fileUrl) && (
                  <a
                    href={m.externalUrl ?? m.fileUrl ?? '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-blue-600 hover:underline"
                  >
                    {t('openMaterial')}
                  </a>
                )}
                {isTeacher && (
                  <button
                    type="button"
                    onClick={() => handleDelete(m.materialId)}
                    className="text-xs text-red-500 hover:underline"
                  >
                    {t('deleteMaterial')}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {deleteError && <p className="text-xs text-red-500">{deleteError}</p>}

      {/* PPT viewer modal */}
      {viewerMaterial?.fileUrl && (
        <MaterialViewerModal
          url={viewerMaterial.fileUrl}
          title={viewerMaterial.title}
          onClose={() => setViewerMaterial(null)}
        />
      )}
    </div>
  );
}
