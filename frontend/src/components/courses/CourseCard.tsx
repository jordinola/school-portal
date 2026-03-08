import Link from 'next/link';
import { Badge } from '@/components/common/Badge';
import type { Course } from '@/types/course';

interface CourseCardProps {
  course: Course;
}

export function CourseCard({ course }: CourseCardProps) {
  return (
    <Link
      href={`/courses/${course.courseId}`}
      className="block rounded-xl border border-gray-100 bg-white p-5 shadow-sm hover:shadow-md transition-shadow focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
    >
      {/* Course code pill */}
      <span className="inline-block rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold tracking-wide text-blue-700">
        {course.courseCode}
      </span>

      {/* Course name */}
      <h3 className="mt-2 text-base font-semibold text-gray-900 leading-snug line-clamp-2">
        {course.courseName}
      </h3>

      {/* Department & grade level */}
      <div className="mt-1 space-y-0.5 text-sm text-gray-500">
        {course.department && <p>{course.department}</p>}
        {course.gradeLevel && (
          <p>
            Grade Level: <span className="font-medium text-gray-700">{course.gradeLevel}</span>
          </p>
        )}
        {course.credits !== undefined && (
          <p>
            Credits: <span className="font-medium text-gray-700">{course.credits}</span>
          </p>
        )}
      </div>

      {/* Badges row */}
      <div className="mt-4 flex flex-wrap gap-2">
        {course.isMandatory && <Badge variant="yellow" label="Mandatory" />}
        <Badge
          variant={course.status === 'Active' ? 'green' : 'gray'}
          label={course.status}
        />
      </div>
    </Link>
  );
}
