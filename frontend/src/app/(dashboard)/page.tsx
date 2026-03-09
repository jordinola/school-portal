'use client';

import { useAuthStore } from '@/store/authStore';
import { Spinner } from '@/components/ui/Spinner';
import { AdminDashboard } from '@/components/dashboard/AdminDashboard';
import { TeacherDashboard } from '@/components/dashboard/TeacherDashboard';
import { StudentDashboard } from '@/components/dashboard/StudentDashboard';

export default function DashboardPage() {
  const { user, isAuthenticated } = useAuthStore();

  // Guard: Zustand persisted store hydrates asynchronously on first render.
  // Show a centered spinner until the auth state is resolved.
  if (!isAuthenticated || !user) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  const { roles } = user;

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Dashboard</h2>

      {roles.includes('Administrator') && <AdminDashboard />}
      {!roles.includes('Administrator') && roles.includes('Teacher') && <TeacherDashboard />}
      {!roles.includes('Administrator') &&
        !roles.includes('Teacher') &&
        roles.includes('Student') && <StudentDashboard />}

      {/* Fallback for users with no recognized role */}
      {!roles.includes('Administrator') &&
        !roles.includes('Teacher') &&
        !roles.includes('Student') && (
          <div className="bg-white rounded-xl shadow-sm p-10 text-center">
            <p className="text-gray-500 text-lg">
              Welcome, <span className="font-semibold text-gray-800">{user.name}</span>!
            </p>
            <p className="text-sm text-gray-400 mt-2">
              Your account does not have a dashboard configured yet. Please contact an
              administrator.
            </p>
          </div>
        )}
    </div>
  );
}
