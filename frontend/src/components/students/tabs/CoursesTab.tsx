'use client';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { CoursesTable, CourseRow } from '@/components/common/CoursesTable';
import { Spinner } from '@/components/ui/Spinner';
import { StudentEnrollment } from '@/types/student';

export function StudentCoursesTab({ studentId }: { studentId: number }) {
  const { t } = useTranslation('students');
  const [rows, setRows] = useState<CourseRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get<{ data: StudentEnrollment[] }>(`/api/students/${studentId}/enrollments`)
      .then((res) => {
        const mapped: CourseRow[] = res.data.data.map((e) => ({
          courseId: e.class.course.courseId,
          courseName: e.class.course.courseName,
          courseCode: e.class.course.courseCode,
          termName: e.class.academicYear.yearName,
          isCurrentTerm: !!e.class.academicYear.isCurrent,
          teacherName: e.class.teacher
            ? `${e.class.teacher.user.firstName} ${e.class.teacher.user.lastName}`
            : undefined,
          enrollmentStatus: e.status,
        }));
        setRows(mapped);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [studentId]);

  if (loading) return <div className="flex justify-center py-8"><Spinner size="md" /></div>;

  return (
    <CoursesTable
      rows={rows}
      variant="student"
      subtitle="Courses currently enrolled"
      emptyTitle={t('noCoursesTitle')}
      emptyDescription={t('noCoursesDescription')}
    />
  );
}
