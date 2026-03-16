import { Router, IRouter } from 'express';
import * as courseController from '../controllers/course.controller';
import * as cglController from '../controllers/courseGradeLevel.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/', authenticate, courseController.getAll);
router.get('/:id', authenticate, courseController.getById);

router.post('/', authenticate, authorize('Administrator', 'Teacher'), courseController.createCourse);
router.put('/:id', authenticate, authorize('Administrator', 'Teacher'), courseController.updateCourse);
router.delete('/:id', authenticate, authorize('Administrator'), courseController.deleteCourse);

// Grade-level assignment routes
router.get('/:id/grade-levels', authenticate, cglController.listGradeLevels);
router.post('/:id/grade-levels', authenticate, authorize('Administrator'), cglController.assignGradeLevel);
router.delete('/:id/grade-levels/:gradeLevelId', authenticate, authorize('Administrator'), cglController.unassignGradeLevel);

export default router;
