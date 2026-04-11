import { Router, IRouter } from 'express';
import * as gradeLevelController from '../controllers/gradeLevel.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/', authenticate, gradeLevelController.getAll);
router.get('/:id/eligible-students', authenticate, authorize('Administrator'), gradeLevelController.getEligibleStudents);
router.get('/:id/courses', authenticate, gradeLevelController.getCourses);
router.post('/:id/courses', authenticate, authorize('Administrator'), gradeLevelController.assignCourse);
router.get('/:id', authenticate, gradeLevelController.getById);
router.post('/', authenticate, authorize('Administrator'), gradeLevelController.create);
router.put('/:id', authenticate, authorize('Administrator'), gradeLevelController.update);
router.delete('/:id', authenticate, authorize('Administrator'), gradeLevelController.remove);

export default router;
