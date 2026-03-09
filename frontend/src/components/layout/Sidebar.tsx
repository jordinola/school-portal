"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { href: "/", label: "Dashboard", icon: "⊞" },
  { href: "/students", label: "Students", icon: "🎓" },
  { href: "/teachers", label: "Teachers", icon: "👨‍🏫" },
  { href: "/courses", label: "Courses", icon: "📚" },
  { href: "/attendance", label: "Attendance", icon: "✅" },
  { href: "/grades", label: "Grades", icon: "📊" },
  { href: "/announcements", label: "Announcements", icon: "📢" },
  { href: "/calendar", label: "Calendar", icon: "📅" },
  { href: "/messages", label: "Messages", icon: "✉" },
  { href: "/settings", label: "Settings", icon: "⚙️" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-bg-sidebar text-white fixed top-0 left-0 h-full z-20 flex flex-col">
      <div className="h-16 flex items-center px-6 border-b border-gray-700">
        <span className="text-xl font-bold tracking-wide">🏫 SchoolPortal</span>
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
                      : "text-text-inverse/70 hover:bg-white/10 hover:text-white"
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
