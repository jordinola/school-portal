'use client';

import { format } from 'date-fns';
import apiClient from '@/lib/axios';
import type { CourseMaterial, MaterialType } from '@/types/material';

const typeIcon: Record<MaterialType, string> = {
  PDF: '📄',
  Document: '📝',
  Presentation: '📊',
  Spreadsheet: '📋',
  Video: '🎬',
  Audio: '🎵',
  Image: '🖼️',
  Link: '🔗',
  Other: '📁',
};

const storageProviderLabel: Record<string, string> = {
  GoogleDrive: 'Google Drive',
  Dropbox: 'Dropbox',
  OneDrive: 'OneDrive',
  AWSS3: 'AWS S3',
  AzureBlob: 'Azure Blob',
  Local: 'Local',
  Other: 'Other',
};

interface MaterialCardProps {
  material: CourseMaterial;
}

/**
 * Logs an access event to the backend then opens the file URL in a new tab.
 * Failure to log does not prevent the user from accessing the file.
 */
async function logAndOpen(materialId: number, fileUrl: string) {
  try {
    await apiClient.post(`/api/materials/${materialId}/access-log`, {
      accessType: 'View',
    });
  } catch {
    // Access logging is non-critical; silently ignore errors
  } finally {
    window.open(fileUrl, '_blank', 'noopener,noreferrer');
  }
}

export function MaterialCard({ material }: MaterialCardProps) {
  const icon = typeIcon[material.materialType] ?? '📁';
  const providerLabel =
    storageProviderLabel[material.storageProvider] ?? material.storageProvider;
  const uploaderName = material.uploader
    ? `${material.uploader.firstName} ${material.uploader.lastName}`
    : null;

  return (
    <div className="flex flex-col rounded-xl border border-gray-100 bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
      {/* Type icon + title */}
      <div className="flex items-start gap-3">
        <span className="text-2xl flex-shrink-0" aria-hidden="true">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-gray-900 truncate">{material.title}</h3>
          {material.description && (
            <p className="mt-0.5 text-xs text-gray-500 line-clamp-2">
              {material.description}
            </p>
          )}
        </div>
      </div>

      {/* Meta */}
      <div className="mt-4 flex flex-wrap gap-2">
        <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
          {material.materialType}
        </span>
        <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
          {providerLabel}
        </span>
        {material.fileSizeMb !== undefined && (
          <span className="inline-flex items-center rounded-full bg-gray-50 px-2.5 py-0.5 text-xs text-gray-500">
            {material.fileSizeMb.toFixed(1)} MB
          </span>
        )}
      </div>

      {/* Categories */}
      {material.categories && material.categories.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {material.categories.map(({ category }) => (
            <span
              key={category.categoryId}
              className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-xs text-indigo-700"
            >
              {category.categoryName}
            </span>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="mt-4 flex items-center justify-between pt-3 border-t border-gray-50">
        <div className="text-xs text-gray-400">
          {uploaderName && <p>Uploaded by {uploaderName}</p>}
          <p>{format(new Date(material.uploadDate), 'MMM d, yyyy')}</p>
        </div>
        <button
          type="button"
          onClick={() => logAndOpen(material.materialId, material.fileUrl)}
          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
        >
          View
        </button>
      </div>
    </div>
  );
}
