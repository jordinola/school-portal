"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store/authStore';

export default function Sidebar() {
  const pathname = usePathname();
  const { t } = useTranslation('nav');
  const { user } = useAuthStore();

  const isStudent = user?.roles?.includes('Student') ?? false;

  const staffNav = [
    { href: "/", label: t('dashboard'), icon: "⊞" },
    { href: "/students", label: t('students'), icon: "🎓" },
    { href: "/teachers", label: t('teachers'), icon: "👨‍🏫" },
    { href: "/courses", label: t('courses'), icon: "📚" },
    { href: "/classes", label: t('classes'), icon: "📋" },
    { href: "/departments", label: t('departments'), icon: "🏛️" },
    { href: "/grade-levels", label: t('gradeLevels'), icon: "🏷️" },
    { href: "/academic-years", label: t('academicYears'), icon: "📆" },
    { href: "/schedule", label: t('schedule'), icon: "🗓️" },
    { href: "/attendance", label: t('attendance'), icon: "✅" },
    { href: "/grades", label: t('grades'), icon: "📊" },
    { href: "/announcements", label: t('announcements'), icon: "📢" },
    { href: "/calendar", label: t('calendar'), icon: "📅" },
    { href: "/messages", label: t('messages'), icon: "✉" },
    { href: "/settings", label: t('settings'), icon: "⚙️" },
  ];

  const studentNav = [
    { href: "/", label: t('dashboard'), icon: "⊞" },
    { href: "/courses", label: t('courses'), icon: "📚" },
    { href: "/classes", label: t('classes'), icon: "🏫" },
    { href: "/schedule", label: t('schedule'), icon: "📅" },
    { href: "/announcements", label: t('announcements'), icon: "📢" },
    { href: "/messages", label: t('messages'), icon: "💬" },
  ];

  const navItems = isStudent ? studentNav : staffNav;

  return (
    <aside className="w-64 bg-bg-sidebar text-white fixed top-0 left-0 h-full z-20 flex flex-col">
      <div className="h-16 flex items-center px-6 border-b border-gray-700">
        <span className="text-xl font-bold tracking-wide">🏫 {t('appName')}</span>
      </div>

      <nav className="flex-1 overflow-y-auto py-4">
        <ul className="space-y-1 px-3">
          {navItems.map(({ href, label, icon }) => {
            const isActive =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-primary text-white"
                      : "text-white/70 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span>{icon}</span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
