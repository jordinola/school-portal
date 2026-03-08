import { Router, IRouter } from 'express';
import * as attendanceController from '../controllers/attendance.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

// Mark attendance (Teacher/Admin only)
router.post('/', authenticate, authorize('Teacher', 'Administrator'), attendanceController.mark);
router.post(
  '/bulk',
  authenticate,
  authorize('Teacher', 'Administrator'),
  attendanceController.bulkMark
);

// Static routes before dynamic /:id patterns
router.get('/class/:classId/date/:date', authenticate, attendanceController.getByClassAndDate);
router.get('/student/:studentId', authenticate, attendanceController.getStudentAttendance);
router.get('/reports/class/:classId', authenticate, attendanceController.getClassReport);
router.get(
  '/reports/student/:studentId/term/:termId',
  authenticate,
  attendanceController.getStudentTermReport
);

// Update a single record
router.put('/:id', authenticate, authorize('Teacher', 'Administrator'), attendanceController.update);

export default router;
