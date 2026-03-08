import { Router, IRouter } from 'express';
import * as courseController from '../controllers/course.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

// IMPORTANT: /department/:dept must come before /:id to avoid route conflicts
router.get('/department/:dept', authenticate, courseController.getByDepartment);

router.get('/', authenticate, courseController.getAll);
router.get('/:id', authenticate, courseController.getById);

router.post('/', authenticate, authorize('Administrator', 'Teacher'), courseController.createCourse);
router.put('/:id', authenticate, authorize('Administrator', 'Teacher'), courseController.updateCourse);
router.delete('/:id', authenticate, authorize('Administrator'), courseController.deleteCourse);

export default router;
