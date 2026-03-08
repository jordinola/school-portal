import { Router, IRouter } from 'express';
import * as teacherController from '../controllers/teacher.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/', authenticate, teacherController.list);
router.post('/', authenticate, authorize('Administrator'), teacherController.create);

router.get('/:id', authenticate, teacherController.detail);
router.put('/:id', authenticate, authorize('Administrator'), teacherController.update);
router.delete('/:id', authenticate, authorize('Administrator'), teacherController.remove);

router.get('/:id/classes', authenticate, teacherController.getClasses);
router.get('/:id/schedule', authenticate, teacherController.getSchedule);

export default router;
