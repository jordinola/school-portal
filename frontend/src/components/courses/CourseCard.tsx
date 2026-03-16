import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/common/Badge';
import type { Course } from '@/types/course';

interface CourseCardProps {
  course: Course;
}

export function CourseCard({ course }: CourseCardProps) {
  const { t } = useTranslation('courses');

  return (
    <Link
      href={`/courses/${course.courseId}`}
      className="block rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm hover:shadow-md transition-shadow focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
    >
      {/* Course code pill */}
      <span className="inline-block rounded-md bg-primary-subtle px-2 py-0.5 text-xs font-semibold tracking-wide text-primary-text">
        {course.courseCode}
      </span>

      {/* Course name */}
      <h3 className="mt-2 text-base font-semibold text-text-primary leading-snug line-clamp-2">
        {course.courseName}
      </h3>

      {/* Department & grade level */}
      <div className="mt-1 space-y-0.5 text-sm text-text-muted">
        {course.department && (
          <p>{typeof course.department === 'string' ? course.department : course.department.departmentName}</p>
        )}
        {course.gradeLevel && (
          <p>
            {t('gradeLevel')}: <span className="font-medium text-text-secondary">{course.gradeLevel}</span>
          </p>
        )}
        {course.credits !== undefined && (
          <p>
            {t('credits')}: <span className="font-medium text-text-secondary">{course.credits}</span>
          </p>
        )}
      </div>

      {/* Badges row */}
      <div className="mt-4 flex flex-wrap gap-2">
        {course.isMandatory && <Badge variant="yellow" label={t('mandatory')} />}
        <Badge
          variant={course.status === 'Active' ? 'green' : 'gray'}
          label={course.status}
        />
      </div>
    </Link>
  );
}
