'use client';

import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store/authStore';
import { Teacher } from '@/types/teacher';
import { TeacherCard } from '@/components/teachers/TeacherCard';
import { TeacherForm } from '@/components/teachers/TeacherForm';
import { DeleteTeacherModal } from '@/components/teachers/DeleteTeacherModal';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState } from '@/components/common/EmptyState';
import { SkeletonCard } from '@/components/common/SkeletonCard';
import apiClient from '@/lib/axios';

interface Department {
  departmentId: number;
  departmentName: string;
}

interface SchoolLevel {
  schoolLevelId: number;
  name: string;
}

export default function TeachersPage() {
  const { t } = useTranslation('teachers');
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.roles?.includes('Administrator');

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Separate controlled input for debouncing
  const [searchInput, setSearchInput] = useState('');

  const [departments, setDepartments] = useState<Department[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [employmentType, setEmploymentType] = useState('');
  const [status, setStatus] = useState('');
  const [schoolLevelId, setSchoolLevelId] = useState('');
  const [schoolLevels, setSchoolLevels] = useState<SchoolLevel[]>([]);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [deletingTeacher, setDeletingTeacher] = useState<Teacher | null>(null);

  useEffect(() => {
    apiClient
      .get<{ data: Department[] }>('/api/departments')
      .then((r) => setDepartments(r.data.data))
      .catch(() => {/* non-critical */});
    apiClient
      .get<{ data: SchoolLevel[] }>('/api/school-levels')
      .then((r) => setSchoolLevels(r.data.data))
      .catch(() => {/* non-critical */});
  }, []);

  const fetchTeachers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (search) params.set('search', search);
      if (departmentId) params.set('departmentId', departmentId);
      if (schoolLevelId) params.set('schoolLevelId', schoolLevelId);
      if (employmentType) params.set('employmentType', employmentType);
      if (status) params.set('status', status);
      const res = await apiClient.get(`/api/teachers?${params}`);
      setTeachers(res.data?.data ?? []);
      setTotal(res.data?.total ?? 0);
    } catch {
      // Errors handled globally by axios interceptor (401 redirect)
    } finally {
      setLoading(false);
    }
  }, [page, search, departmentId, schoolLevelId, employmentType, status, refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetchTeachers();
  }, [fetchTeachers]);

  // Debounce: propagate searchInput → search after 300 ms, reset to page 1
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const activeFilterCount = [departmentId, schoolLevelId, employmentType, status].filter(Boolean).length;

  const clearFilters = () => {
    setDepartmentId('');
    setSchoolLevelId('');
    setEmploymentType('');
    setStatus('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-text-primary">{t('title')}</h1>
          {!loading && (
            <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
              {total}
            </span>
          )}
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
          >
            {t('addTeacher')}
          </button>
        )}
      </div>

      {/* Search + filter toggle row */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder={t('searchPlaceholder')}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
            activeFilterCount > 0
              ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
              : 'border-gray-300 bg-white text-text-secondary hover:bg-bg-subtle'
          }`}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L13 13.414V19a1 1 0 01-.553.894l-4 2A1 1 0 017 21v-7.586L3.293 6.707A1 1 0 013 6V4z" />
          </svg>
          {t('filters')}
          {activeFilterCount > 0 && (
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-600 text-white text-xs font-bold">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Collapsible filter panel */}
      {showFilters && (
        <div className="rounded-lg border border-border-subtle bg-bg-subtle p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={departmentId}
              onChange={(e) => { setDepartmentId(e.target.value); setPage(1); }}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="">{t('allDepartments')}</option>
              {departments.map((d) => (
                <option key={d.departmentId} value={String(d.departmentId)}>
                  {d.departmentName}
                </option>
              ))}
            </select>
            <select
              value={schoolLevelId}
              onChange={(e) => { setSchoolLevelId(e.target.value); setPage(1); }}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="">{t('allSchoolLevels')}</option>
              {schoolLevels.map((sl) => (
                <option key={sl.schoolLevelId} value={String(sl.schoolLevelId)}>
                  {sl.name}
                </option>
              ))}
            </select>
            <select
              value={employmentType}
              onChange={(e) => { setEmploymentType(e.target.value); setPage(1); }}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="">{t('allEmploymentTypes')}</option>
              <option value="FullTime">{t('fullTime')}</option>
              <option value="PartTime">{t('partTime')}</option>
              <option value="Contract">{t('contract')}</option>
            </select>
            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="">{t('allStatuses')}</option>
              <option value="Active">{t('active')}</option>
              <option value="Inactive">{t('inactive')}</option>
              <option value="OnLeave">{t('onLeave')}</option>
              <option value="Resigned">{t('resigned')}</option>
            </select>
          </div>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-sm text-indigo-600 hover:underline font-medium"
            >
              {t('clearFilters')}
            </button>
          )}
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : teachers.length === 0 ? (
        <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm overflow-hidden">
          <EmptyState
            title={t('noTeachersTitle')}
            description={t('noTeachersDescription')}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {teachers.map((teacher) => (
            <TeacherCard
              key={teacher.teacherId}
              teacher={teacher}
              isAdmin={isAdmin}
              onEdit={(teacher) => setEditingTeacher(teacher)}
              onDelete={(teacher) => setDeletingTeacher(teacher)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {!loading && total > 20 && (
        <Pagination page={page} total={total} limit={20} onChange={setPage} />
      )}

      {/* Add Teacher modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowForm(false)}
          />
          <div className="relative z-10 w-full max-w-2xl max-h-[90vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
              <h2 className="text-lg font-semibold text-text-primary">{t('addTeacher')}</h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-text-secondary hover:text-text-primary transition-colors"
                aria-label="Close"
              >
                <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <TeacherForm
                onSuccess={() => {
                  setShowForm(false);
                  setRefreshKey((k) => k + 1);
                }}
                onCancel={() => setShowForm(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Edit Teacher modal */}
      {editingTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setEditingTeacher(null)}
          />
          <div className="relative z-10 w-full max-w-2xl max-h-[90vh] flex flex-col bg-bg-surface rounded-xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
              <h2 className="text-lg font-semibold text-text-primary">{t('edit')}</h2>
              <button
                type="button"
                onClick={() => setEditingTeacher(null)}
                className="text-text-secondary hover:text-text-primary transition-colors"
                aria-label="Close"
              >
                <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <TeacherForm
                teacherId={editingTeacher.teacherId}
                defaultValues={{
                  firstName: editingTeacher.user.firstName,
                  lastName: editingTeacher.user.lastName,
                  email: editingTeacher.user.email,
                  phoneNumber: editingTeacher.user.phoneNumber ?? '',
                  hireDate: editingTeacher.hireDate.split('T')[0],
                  schoolLevelId: editingTeacher.schoolLevel?.schoolLevelId ?? null,
                  departmentId: editingTeacher.departmentId ?? null,
                  specialization: editingTeacher.specialization ?? '',
                  qualification: editingTeacher.qualification ?? '',
                  yearsOfExperience: editingTeacher.yearsOfExperience ?? null,
                  employmentType: editingTeacher.employmentType ?? '',
                  status: (editingTeacher.status as 'Active' | 'Inactive' | 'OnLeave' | 'Resigned') ?? 'Active',
                }}
                onSuccess={() => {
                  setEditingTeacher(null);
                  setRefreshKey((k) => k + 1);
                }}
                onCancel={() => setEditingTeacher(null)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deletingTeacher && (
        <DeleteTeacherModal
          teacher={deletingTeacher}
          onSuccess={() => {
            setDeletingTeacher(null);
            setRefreshKey((k) => k + 1);
          }}
          onCancel={() => setDeletingTeacher(null)}
        />
      )}
    </div>
  );
}
