import { Router, IRouter } from 'express';
import * as studentController from '../controllers/student.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

// IMPORTANT: /search must come before /:id to avoid route conflicts
router.get('/search', authenticate, studentController.search);

router.get('/', authenticate, studentController.list);
router.post('/', authenticate, authorize('Administrator'), studentController.create);

router.get('/:id', authenticate, studentController.detail);
router.put('/:id', authenticate, authorize('Administrator', 'Teacher'), studentController.update);
router.delete('/:id', authenticate, authorize('Administrator'), studentController.remove);

router.get('/:id/enrollments', authenticate, studentController.getEnrollments);
router.get('/:id/report-card', authenticate, studentController.getReportCard);

export default router;
