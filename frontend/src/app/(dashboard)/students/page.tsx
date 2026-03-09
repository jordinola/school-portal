'use client';

import { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '@/store/authStore';
import { Student } from '@/types/student';
import { StudentTable, StudentTableSkeleton } from '@/components/students/StudentTable';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState } from '@/components/common/EmptyState';
import apiClient from '@/lib/axios';

export default function StudentsPage() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.roles?.includes('Administrator');

  const [students, setStudents] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);

  // Separate controlled input state so debounce doesn't lag the input itself
  const [searchInput, setSearchInput] = useState('');

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (search) params.set('search', search);
      if (status) params.set('status', status);
      const res = await apiClient.get(`/api/students?${params}`);
      setStudents(res.data?.data ?? []);
      setTotal(res.data?.total ?? 0);
    } catch {
      // Errors are handled globally by the axios interceptor (401 redirect)
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  // Debounce: propagate searchInput → search after 300 ms, reset to page 1
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-text-primary">Students</h1>
          {!loading && (
            <span className="rounded-full bg-primary-subtle px-2.5 py-0.5 text-xs font-medium text-primary-text">
              {total}
            </span>
          )}
        </div>
        {isAdmin && (
          <button className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors">
            Add Student
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder="Search by name, email, or student number..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          <option value="">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Graduated">Graduated</option>
          <option value="Transferred">Transferred</option>
          <option value="Dropped">Dropped</option>
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <StudentTableSkeleton />
      ) : students.length === 0 ? (
        <div className="bg-bg-surface rounded-xl border border-border-subtle shadow-sm overflow-hidden">
          <EmptyState
            title="No students found"
            description="Try adjusting your search or filters"
          />
        </div>
      ) : (
        <StudentTable students={students} />
      )}

      {/* Pagination */}
      {!loading && total > 20 && (
        <Pagination page={page} total={total} limit={20} onChange={setPage} />
      )}
    </div>
  );
}
