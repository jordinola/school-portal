import { Router, IRouter } from 'express';
import * as gradeController from '../controllers/grade.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

// Named/specific routes must come before dynamic param routes
router.post('/bulk', authenticate, authorize('Teacher', 'Administrator'), gradeController.bulkGrade);
router.get('/enrollment/:enrollmentId', authenticate, gradeController.getEnrollmentGrades);
router.get('/class/:classId', authenticate, gradeController.getClassGrades);
router.get('/final/:enrollmentId', authenticate, gradeController.getFinalGrade);

router.post('/', authenticate, authorize('Teacher', 'Administrator'), gradeController.gradeAssignment);
router.put('/:gradeId', authenticate, authorize('Teacher', 'Administrator'), gradeController.updateGrade);

export default router;
