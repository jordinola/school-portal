import { Router, IRouter } from 'express';
import * as periodGradeController from '../controllers/periodGrade.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/enrollments/:enrollmentId/period-grades', authenticate, periodGradeController.getByEnrollment);
router.put('/enrollments/:enrollmentId/period-grades', authenticate, authorize('Administrator', 'Teacher'), periodGradeController.upsertPeriodGrade);
router.delete('/period-grades/:id', authenticate, authorize('Administrator'), periodGradeController.deletePeriodGrade);

export default router;
