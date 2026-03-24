'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import type { SessionAssignment } from '@/types/classSession';
import type { AssignmentFormValues, AssignmentType } from '@/types/grade';

interface AssignmentDetail {
  assignmentId: number;
  title: string;
  description: string | null;
  assignmentType: string | null;
  dueDate: string | null;
}

const ASSIGNMENT_TYPES: AssignmentType[] = [
  'Homework', 'Quiz', 'Exam', 'Project', 'Presentation', 'Other',
];

// Due date is required only for Homework, Project, and Presentation
const DUE_DATE_TYPES: AssignmentType[] = ['Homework', 'Project', 'Presentation'];

const schema = yup.object({
  title: yup.string().required('Title is required').max(200),
  description: yup.string().required('Description is required'),
  assignmentType: yup
    .string()
    .oneOf(ASSIGNMENT_TYPES, 'Invalid assignment type')
    .required('Type is required') as yup.StringSchema<AssignmentType>,
  link: yup.string().url('Must be a valid URL').optional(),
  dueDate: yup.string().when('assignmentType', {
    is: (type: string) => DUE_DATE_TYPES.includes(type as AssignmentType),
    then: (s) => s.required('Due date is required for this type'),
    otherwise: (s) => s.optional(),
  }),
});

interface Props {
  assignments: SessionAssignment[];
  classId: number;
  sessionId: number;
  initialAssignmentId?: number;
  onAssignmentAdded?: () => void;
}

export default function SessionAssignments({
  assignments,
  classId,
  sessionId,
  initialAssignmentId,
  onAssignmentAdded,
}: Props) {
  const { t } = useTranslation('classes');
  const router = useRouter();
  const { user } = useAuthStore();
  const isTeacher = user?.roles?.includes('Teacher') || user?.roles?.includes('Administrator');

  const [showForm, setShowForm] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [viewingAssignment, setViewingAssignment] = useState<AssignmentDetail | null>(null);
  const [viewLoading, setViewLoading] = useState(false);

  const handleViewAssignment = async (assignmentId: number) => {
    if (viewingAssignment?.assignmentId === assignmentId) {
      setViewingAssignment(null);
      return;
    }
    setViewLoading(true);
    try {
      const res = await apiClient.get<{ data: AssignmentDetail }>(`/api/assignments/${assignmentId}`);
      setViewingAssignment(res.data.data);
    } finally {
      setViewLoading(false);
    }
  };

  // Auto-open the assignment panel when arriving via a deep-link
  useEffect(() => {
    if (!initialAssignmentId || assignments.length === 0) return;
    const match = assignments.find((a) => a.assignmentId === initialAssignmentId);
    if (match) handleViewAssignment(initialAssignmentId);
    // Only run once when the assignments list first becomes available
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialAssignmentId, assignments.length]);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AssignmentFormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<AssignmentFormValues>,
  });

  const selectedType = watch('assignmentType');
  const showDueDate = DUE_DATE_TYPES.includes(selectedType as AssignmentType);

  const onSubmit = async (values: AssignmentFormValues) => {
    setSaveError(null);
    try {
      await apiClient.post(`/api/classes/${classId}/assignments`, {
        title: values.title,
        description: values.description,
        assignmentType: values.assignmentType,
        link: values.link || undefined,
        dueDate: values.dueDate || undefined,
        classSessionId: sessionId,
      });
      reset();
      setShowForm(false);
      onAssignmentAdded?.();
    } catch {
      setSaveError(t('assignmentSaveError'));
    }
  };

  return (
    <div className="space-y-3">
      {/* Section header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">{t('assignments')}</h3>
        {isTeacher && !showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            {t('addAssignment')}
          </button>
        )}
      </div>

      {/* Inline add form */}
      {showForm && (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="rounded-md border border-blue-200 bg-blue-50 p-4 space-y-3"
        >
          {/* Assignment type */}
          <div>
            <label htmlFor="sa-type" className="block text-xs font-semibold text-gray-600 mb-1">
              {t('assignmentType')}
            </label>
            <select
              id="sa-type"
              {...register('assignmentType')}
              className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">{t('selectAssignmentType')}</option>
              {ASSIGNMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`assignmentTypes.${type}`)}
                </option>
              ))}
            </select>
            {errors.assignmentType && (
              <p className="text-xs text-red-500 mt-0.5">{errors.assignmentType.message}</p>
            )}
          </div>

          {/* Title */}
          <div>
            <label htmlFor="sa-title" className="block text-xs font-semibold text-gray-600 mb-1">
              {t('assignmentTitle')}
            </label>
            <input
              id="sa-title"
              type="text"
              {...register('title')}
              placeholder={t('assignmentTitlePlaceholder')}
              className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {errors.title && (
              <p className="text-xs text-red-500 mt-0.5">{errors.title.message}</p>
            )}
          </div>

          {/* Description */}
          <div>
            <label htmlFor="sa-description" className="block text-xs font-semibold text-gray-600 mb-1">
              {t('assignmentDescription')}
            </label>
            <textarea
              id="sa-description"
              {...register('description')}
              rows={2}
              placeholder={t('assignmentDescriptionPlaceholder')}
              className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {errors.description && (
              <p className="text-xs text-red-500 mt-0.5">{errors.description.message}</p>
            )}
          </div>

          {/* Link (optional) */}
          <div>
            <label htmlFor="sa-link" className="block text-xs font-semibold text-gray-600 mb-1">
              {t('assignmentLink')}
            </label>
            <input
              id="sa-link"
              type="url"
              {...register('link')}
              placeholder={t('assignmentLinkPlaceholder')}
              className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {errors.link && (
              <p className="text-xs text-red-500 mt-0.5">{errors.link.message}</p>
            )}
          </div>

          {/* Due date — shown only for Homework / Project / Presentation */}
          {showDueDate && (
            <div>
              <label htmlFor="sa-due-date" className="block text-xs font-semibold text-gray-600 mb-1">
                {t('assignmentDueDate')}
              </label>
              <input
                id="sa-due-date"
                type="date"
                {...register('dueDate')}
                className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.dueDate && (
                <p className="text-xs text-red-500 mt-0.5">{errors.dueDate.message}</p>
              )}
            </div>
          )}

          {saveError && <p className="text-xs text-red-600">{saveError}</p>}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isSubmitting ? t('assignmentSaving') : t('save')}
            </button>
            <button
              type="button"
              onClick={() => { reset(); setShowForm(false); setSaveError(null); }}
              className="rounded border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
            >
              {t('cancel')}
            </button>
          </div>
        </form>
      )}

      {/* Assignment list */}
      {assignments.length === 0 && !showForm ? (
        <p className="text-sm text-gray-400">{t('noAssignments')}</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-md border border-gray-200 overflow-hidden">
          {assignments.map((a) => (
            <li key={a.assignmentId}>
              <div className="px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-800 truncate">{a.title}</div>
                  <div className="flex gap-2 mt-0.5">
                    {a.assignmentType && (
                      <span className="inline-block rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
                        {t(`assignmentTypes.${a.assignmentType}`)}
                      </span>
                    )}
                    {a.dueDate && (
                      <span className="text-xs text-gray-500">
                        {t('dueDate')} {new Date(a.dueDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
                {isTeacher ? (
                  <button
                    onClick={() =>
                      router.push(
                        `/classes/${classId}/sessions/${sessionId}/assignments/${a.assignmentId}/grade`
                      )
                    }
                    className="shrink-0 rounded border border-gray-300 px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50 whitespace-nowrap"
                  >
                    {t('gradeStudents')}
                  </button>
                ) : (
                  <button
                    onClick={() => handleViewAssignment(a.assignmentId)}
                    disabled={viewLoading}
                    className="shrink-0 rounded border border-gray-300 px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50 whitespace-nowrap disabled:opacity-50"
                  >
                    {viewingAssignment?.assignmentId === a.assignmentId ? t('close') : t('view')}
                  </button>
                )}
              </div>

              {/* Read-only detail panel for students */}
              {!isTeacher && viewingAssignment?.assignmentId === a.assignmentId && (
                <div className="mx-3 mb-3 rounded-md border border-gray-200 bg-gray-50 p-4 space-y-3">
                  {/* Type */}
                  {viewingAssignment.assignmentType && (
                    <div>
                      <p className="text-xs font-semibold text-gray-500 mb-0.5">{t('assignmentType')}</p>
                      <p className="text-sm text-gray-800">{t(`assignmentTypes.${viewingAssignment.assignmentType}`)}</p>
                    </div>
                  )}

                  {/* Title */}
                  <div>
                    <p className="text-xs font-semibold text-gray-500 mb-0.5">{t('assignmentTitle')}</p>
                    <p className="text-sm text-gray-800">{viewingAssignment.title}</p>
                  </div>

                  {/* Description */}
                  {viewingAssignment.description && (
                    <div>
                      <p className="text-xs font-semibold text-gray-500 mb-0.5">{t('assignmentDescription')}</p>
                      <p className="text-sm text-gray-800 whitespace-pre-wrap">{viewingAssignment.description}</p>
                    </div>
                  )}

                  {/* Due date */}
                  {viewingAssignment.dueDate && (
                    <div>
                      <p className="text-xs font-semibold text-gray-500 mb-0.5">{t('assignmentDueDate')}</p>
                      <p className="text-sm text-gray-800">{new Date(viewingAssignment.dueDate).toLocaleDateString()}</p>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
