"use client";

import { useAuthStore } from "@/store/authStore";
import { NotificationBell } from "@/components/notifications/NotificationBell";

export default function Header() {
  const { user, logout } = useAuthStore();

  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 fixed top-0 right-0 left-64 z-10">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-semibold text-gray-800">School Portal</h1>
      </div>

      <div className="flex items-center gap-4">
        <div className="text-sm text-gray-600">
          <span className="font-medium">{user?.name ?? "Guest"}</span>
          {user?.roles?.[0] && (
            <span className="ml-2 px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full text-xs capitalize">
              {user.roles[0]}
            </span>
          )}
        </div>
        <NotificationBell />
        <button
          onClick={logout}
          className="text-sm text-gray-500 hover:text-red-600 transition-colors"
        >
          Logout
        </button>
      </div>
    </header>
  );
}
