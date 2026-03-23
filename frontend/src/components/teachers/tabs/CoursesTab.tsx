'use client';
import { useTranslation } from 'react-i18next';
import { CoursesTable, CourseRow } from '@/components/common/CoursesTable';
import { TeacherClass } from '@/types/teacher';

interface Props { courses: TeacherClass[]; }

export function TeacherCoursesTab({ courses }: Props) {
  const { t } = useTranslation('teachers');
  const rows: CourseRow[] = courses.map((cls) => ({
    courseId: cls.classId,
    courseName: cls.course.courseName,
    courseCode: cls.course.courseCode,
    termName: cls.academicYear.yearName,
    isCurrentTerm: !!cls.academicYear.isCurrent,
    sectionLabel: cls.section
      ? `${cls.section.gradeLevel.levelName} – ${cls.section.sectionName}`
      : undefined,
    currentEnrollment: cls.currentEnrollment ?? undefined,
    maxCapacity: cls.maxCapacity ?? undefined,
  }));
  return (
    <CoursesTable
      rows={rows}
      variant="teacher"
      subtitle={t('coursesSubtitle')}
      emptyTitle={t('noCoursesTitle')}
      emptyDescription={t('noCoursesDescription')}
    />
  );
}
