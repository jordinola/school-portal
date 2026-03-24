'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';

interface CourseItem {
  courseId: number;
  classId: number;
  courseName: string;
  teacherName: string;
  currentGrade: string | null;
}

interface StudentCourseCardsProps {
  courses: CourseItem[];
}

type BadgeVariant = 'green' | 'blue' | 'yellow' | 'orange' | 'red' | 'gray';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  green: 'bg-green-100 text-green-800',
  blue: 'bg-blue-100 text-blue-800',
  yellow: 'bg-yellow-100 text-yellow-800',
  orange: 'bg-orange-100 text-orange-800',
  red: 'bg-red-100 text-red-800',
  gray: 'bg-gray-100 text-gray-600',
};

function gradeVariant(score: string | null): BadgeVariant {
  if (!score) return 'gray';
  const s = score.toUpperCase();
  if (s === 'AD') return 'green';
  if (s === 'A') return 'blue';
  if (s === 'B') return 'yellow';
  if (s === 'C') return 'orange';
  const num = parseFloat(s);
  if (!isNaN(num)) {
    if (num >= 17) return 'green';
    if (num >= 13) return 'blue';
    if (num >= 11) return 'yellow';
    return 'red';
  }
  return 'gray';
}

export function StudentCourseCards({ courses }: StudentCourseCardsProps) {
  const { t } = useTranslation('dashboard');

  if (courses.length === 0) {
    return (
      <p className="text-sm text-gray-400 py-4 text-center">{t('noEnrolledCourses')}</p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      {courses.map((c) => {
        const variant = gradeVariant(c.currentGrade);
        return (
          <div
            key={c.courseId}
            className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm flex flex-col gap-2"
          >
            <div className="flex items-start justify-between gap-1">
              <p className="text-sm font-semibold text-gray-900 leading-snug line-clamp-2">
                {c.courseName}
              </p>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${VARIANT_CLASSES[variant]}`}
              >
                {c.currentGrade ?? 'N/A'}
              </span>
            </div>
            <p className="text-xs text-gray-500">{c.teacherName}</p>
            <Link
              href={`/classes/${c.classId}`}
              className="mt-auto text-xs font-medium text-blue-600 hover:underline"
            >
              {t('go')}
            </Link>
          </div>
        );
      })}
    </div>
  );
}
