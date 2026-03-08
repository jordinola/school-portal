import { Router, IRouter } from 'express';
import * as enrollmentController from '../controllers/enrollment.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.post('/', authenticate, authorize('Administrator', 'Teacher'), enrollmentController.enroll);

// Specific named routes must come before /:id patterns
router.get('/student/:id', authenticate, enrollmentController.getStudentEnrollments);
router.get('/class/:id', authenticate, enrollmentController.getClassRoster);
router.get('/transcript/:studentId', authenticate, enrollmentController.getTranscript);

router.put('/:id/drop', authenticate, authorize('Administrator', 'Teacher'), enrollmentController.drop);

export default router;
