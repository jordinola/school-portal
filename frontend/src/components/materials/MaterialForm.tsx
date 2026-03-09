'use client';

import { useForm, type Resolver, type UseFormRegisterReturn } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import type { MaterialFormValues, MaterialType, StorageProvider } from '@/types/material';

const MATERIAL_TYPES: MaterialType[] = [
  'PDF',
  'Document',
  'Presentation',
  'Spreadsheet',
  'Video',
  'Audio',
  'Image',
  'Link',
  'Other',
];

const STORAGE_PROVIDERS: StorageProvider[] = [
  'GoogleDrive',
  'Dropbox',
  'OneDrive',
  'AWSS3',
  'AzureBlob',
  'Local',
  'Other',
];

const storageProviderLabel: Record<StorageProvider, string> = {
  GoogleDrive: 'Google Drive',
  Dropbox: 'Dropbox',
  OneDrive: 'OneDrive',
  AWSS3: 'AWS S3',
  AzureBlob: 'Azure Blob',
  Local: 'Local',
  Other: 'Other',
};

const schema = yup.object({
  title: yup.string().required('Title is required').trim(),
  description: yup.string().optional(),
  materialType: yup
    .mixed<MaterialType>()
    .oneOf(MATERIAL_TYPES, 'Select a valid type')
    .required('Material type is required'),
  fileUrl: yup
    .string()
    .required('File URL is required')
    .url('Must be a valid URL (e.g. https://drive.google.com/...)'),
  fileSizeMb: yup
    .number()
    .typeError('Must be a number')
    .positive('Must be a positive number')
    .optional()
    .nullable()
    .transform((v) => (isNaN(v) ? undefined : v)),
  storageProvider: yup
    .mixed<StorageProvider>()
    .oneOf(STORAGE_PROVIDERS, 'Select a valid provider')
    .required('Storage provider is required'),
});

interface MaterialFormProps {
  /** Pre-selected class ID. Omit to show the classId field. */
  classId?: number;
  onSuccess: () => void;
  onCancel: () => void;
}

function FormField({
  id,
  label,
  error,
  registration,
  type = 'text',
  required,
  placeholder,
}: {
  id: string;
  label: string;
  error?: string;
  registration: UseFormRegisterReturn;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-text-secondary">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      <input
        id={id}
        type={type}
        placeholder={placeholder}
        {...registration}
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function MaterialForm({ classId, onSuccess, onCancel }: MaterialFormProps) {
  const { t } = useTranslation('materials');
  const { t: tCommon } = useTranslation('common');
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MaterialFormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<MaterialFormValues>,
    defaultValues: {
      title: '',
      description: '',
      materialType: 'PDF',
      fileUrl: '',
      fileSizeMb: undefined,
      storageProvider: 'GoogleDrive',
    },
  });

  const onSubmit = async (values: MaterialFormValues) => {
    setStatus('loading');
    setErrorMessage('');
    try {
      await apiClient.post('/api/materials', {
        ...values,
        classId: classId ?? undefined,
        description: values.description || undefined,
        fileSizeMb: values.fileSizeMb ?? undefined,
      });
      onSuccess();
    } catch (err: unknown) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      setErrorMessage(
        axiosError.response?.data?.error ?? t('addError')
      );
      setStatus('error');
    }
  };

  return (
    <div className="rounded-xl border border-border bg-bg-surface p-6 shadow-sm space-y-5">
      <h3 className="text-base font-semibold text-text-primary">{t('addCourseMaterial')}</h3>

      {status === 'error' && <Alert variant="error" message={errorMessage} />}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField
          id="title"
          label={t('materialTitle')}
          required
          registration={register('title')}
          error={errors.title?.message}
        />

        {/* Description */}
        <div className="flex flex-col gap-1">
          <label htmlFor="description" className="text-sm font-medium text-text-secondary">
            {tCommon('description') ?? t('materialTitle')}
          </label>
          <textarea
            id="description"
            rows={2}
            {...register('description')}
            placeholder="Optional description..."
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Material type */}
          <div className="flex flex-col gap-1">
            <label htmlFor="materialType" className="text-sm font-medium text-text-secondary">
              {t('type')} <span className="text-red-500">*</span>
            </label>
            <select
              id="materialType"
              {...register('materialType')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {MATERIAL_TYPES.map((mt) => (
                <option key={mt} value={mt}>
                  {mt}
                </option>
              ))}
            </select>
            {errors.materialType && (
              <p className="text-xs text-red-600">{errors.materialType.message}</p>
            )}
          </div>

          {/* Storage provider */}
          <div className="flex flex-col gap-1">
            <label
              htmlFor="storageProvider"
              className="text-sm font-medium text-text-secondary"
            >
              {t('storageProvider')} <span className="text-red-500">*</span>
            </label>
            <select
              id="storageProvider"
              {...register('storageProvider')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {STORAGE_PROVIDERS.map((p) => (
                <option key={p} value={p}>
                  {storageProviderLabel[p]}
                </option>
              ))}
            </select>
            {errors.storageProvider && (
              <p className="text-xs text-red-600">{errors.storageProvider.message}</p>
            )}
          </div>
        </div>

        <FormField
          id="fileUrl"
          label={t('fileUrl')}
          required
          placeholder="https://drive.google.com/..."
          registration={register('fileUrl')}
          error={errors.fileUrl?.message}
        />

        <FormField
          id="fileSizeMb"
          label={t('fileSizeMb')}
          type="number"
          placeholder="e.g. 2.5"
          registration={register('fileSizeMb', { valueAsNumber: true })}
          error={errors.fileSizeMb?.message}
        />

        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={status === 'loading'}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60 transition-colors"
          >
            {status === 'loading' && <Spinner size="sm" />}
            {status === 'loading' ? t('adding') : t('addMaterial')}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-border px-5 py-2 text-sm font-medium text-text-secondary hover:bg-bg-subtle transition-colors"
          >
            {tCommon('cancel')}
          </button>
        </div>
      </form>
    </div>
  );
}
