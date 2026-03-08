import { Router, IRouter } from 'express';
import * as analyticsController from '../controllers/analytics.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

// ── Admin routes ──────────────────────────────────────────────────────────────
router.get(
  '/admin/overview',
  authenticate,
  authorize('Administrator'),
  analyticsController.adminOverview
);

router.get(
  '/admin/enrollment-trend',
  authenticate,
  authorize('Administrator'),
  analyticsController.enrollmentTrend
);

router.get(
  '/admin/attendance',
  authenticate,
  authorize('Administrator'),
  analyticsController.attendanceSummary
);

router.get(
  '/admin/grades',
  authenticate,
  authorize('Administrator'),
  analyticsController.gradeDistribution
);

router.get(
  '/admin/top-classes',
  authenticate,
  authorize('Administrator'),
  analyticsController.topClasses
);

// ── Teacher route ─────────────────────────────────────────────────────────────
router.get(
  '/teacher/dashboard',
  authenticate,
  authorize('Administrator', 'Teacher'),
  analyticsController.teacherDashboard
);

// ── Student route ─────────────────────────────────────────────────────────────
router.get(
  '/student/dashboard',
  authenticate,
  authorize('Administrator', 'Student'),
  analyticsController.studentDashboard
);

export default router;
