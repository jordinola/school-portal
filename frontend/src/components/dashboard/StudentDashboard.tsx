'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import axiosInstance from '@/lib/axios';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/common/EmptyState';
import ScheduleGrid from '@/app/(dashboard)/schedule/ScheduleGrid';
import { WelcomeBanner } from '@/components/dashboard/student/WelcomeBanner';
import { StudentCourseCards } from '@/components/dashboard/student/StudentCourseCards';
import { StudentCurrentAssignments } from '@/components/dashboard/student/StudentCurrentAssignments';
import { StudentPastAssignments } from '@/components/dashboard/student/StudentPastAssignments';
import { AnnouncementsPlaceholder } from '@/components/dashboard/student/AnnouncementsPlaceholder';
import { AttendanceChart } from '@/components/dashboard/student/AttendanceChart';
import { useAuthStore } from '@/store/authStore';
import type { StudentDashboard as StudentDashboardData } from '@/types/analytics';
import type { ScheduleSlot } from '@/types/scheduleSlot';

interface AssignmentItem {
  assignmentId: number;
  title: string;
  assignmentType: string | null;
  dueDate: string | null;
  courseName: string;
  score: string | null;
  classId: number;
  classSessionId: number | null;
}

interface CourseItem {
  courseId: number;
  classId: number;
  courseName: string;
  teacherName: string;
  currentGrade: string | null;
}

// Field names match the backend StudentScheduleResult shape
interface ScheduleResponse {
  slots: ScheduleSlot[];
  recessStartTime: string | null;
  recessEndTime: string | null;
  recess2StartTime: string | null;
  recess2EndTime: string | null;
}

export function StudentDashboard() {
  const { t } = useTranslation('dashboard');
  const user = useAuthStore((s) => s.user);

  const [analytics, setAnalytics] = useState<StudentDashboardData | null>(null);
  const [pendingAssignments, setPendingAssignments] = useState<AssignmentItem[]>([]);
  const [pastAssignments, setPastAssignments] = useState<AssignmentItem[]>([]);
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchAll() {
      try {
        setLoading(true);
        setError(null);

        const [analyticsRes, pendingRes, pastRes, scheduleRes, coursesRes] = await Promise.all([
          axiosInstance.get<{ data: StudentDashboardData }>('/api/analytics/student/dashboard'),
          axiosInstance.get<{ data: AssignmentItem[] }>('/api/students/me/assignments?status=pending'),
          axiosInstance.get<{ data: AssignmentItem[] }>('/api/students/me/assignments?status=past'),
          axiosInstance.get<{ data: ScheduleResponse }>('/api/students/me/schedule'),
          axiosInstance.get<{ data: CourseItem[] }>('/api/students/me/courses'),
        ]);

        if (!cancelled) {
          setAnalytics(analyticsRes.data.data);
          setPendingAssignments(pendingRes.data.data);
          setPastAssignments(pastRes.data.data);
          setSchedule(scheduleRes.data.data);
          setCourses(coursesRes.data.data);
        }
      } catch {
        if (!cancelled) {
          setError(t('studentLoadError'));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchAll();
    return () => {
      cancelled = true;
    };
  }, [t]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="py-12">
        <EmptyState title={t('unableToLoad')} description={error ?? undefined} />
      </div>
    );
  }

  const { attendanceSummary } = analytics;
  const studentName = user?.name ?? '';

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <WelcomeBanner
        studentName={studentName}
        gradeSection=""
        academicYear=""
        attendanceRate={attendanceSummary.attendanceRate}
        pendingCount={pendingAssignments.length}
        attended={attendanceSummary.present + attendanceSummary.late}
        total={attendanceSummary.total}
      />

      {/* Two-column body */}
      <div className="flex gap-6">
        {/* Left column (3/5) */}
        <div className="w-3/5 shrink-0 space-y-6">
          {/* Schedule */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-semibold text-text-secondary">
                {t('mySchedule')}
              </h3>
              <Link href="/schedule" className="text-xs font-medium text-blue-600 hover:underline">
                {t('fullSchedule')}
              </Link>
            </div>
            {schedule ? (
              <ScheduleGrid
                slots={schedule.slots}
                recessStart={schedule.recessStartTime}
                recessEnd={schedule.recessEndTime}
                recessStart2={schedule.recess2StartTime}
                recessEnd2={schedule.recess2EndTime}
                readOnly
              />
            ) : (
              <p className="text-sm text-text-muted">{t('noEnrolledCourses')}</p>
            )}
          </section>

          {/* Courses */}
          <section>
            <h3 className="text-base font-semibold text-text-secondary mb-3">
              {t('myCourses')}
            </h3>
            <StudentCourseCards courses={courses} />
          </section>
        </div>

        {/* Right column (3/5) */}
        <div className="flex-1 space-y-6">
          {/* Current assignments */}
          <section>
            <h3 className="text-base font-semibold text-text-secondary mb-3">
              {t('currentAssignments')}
            </h3>
            <StudentCurrentAssignments assignments={pendingAssignments} />
          </section>

          {/* Past assignments */}
          {pastAssignments.length > 0 && (
            <section>
              <h3 className="text-base font-semibold text-text-secondary mb-3">
                {t('pastAssignments')}
              </h3>
              <StudentPastAssignments assignments={pastAssignments} />
            </section>
          )}

          {/* Attendance chart */}
          <AttendanceChart
            present={attendanceSummary.present}
            absent={attendanceSummary.absent}
            late={attendanceSummary.late}
            attendanceRate={attendanceSummary.attendanceRate}
          />

          {/* Announcements */}
          <section>
            <h3 className="text-base font-semibold text-text-secondary mb-3">
              {t('announcements')}
            </h3>
            <AnnouncementsPlaceholder />
          </section>
        </div>
      </div>
    </div>
  );
}
