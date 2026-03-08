import { Router, IRouter } from 'express';
import * as submissionController from '../controllers/submission.controller';
import { authenticate } from '../middleware/authenticate';

const router: IRouter = Router();

// Specific named routes before any dynamic patterns
router.get('/enrollment/:enrollmentId', authenticate, submissionController.getStudentSubmissions);
router.get('/assignment/:assignmentId', authenticate, submissionController.getAssignmentSubmissions);

router.post('/', authenticate, submissionController.submit);

export default router;
