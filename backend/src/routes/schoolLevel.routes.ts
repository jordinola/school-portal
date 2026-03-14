import { Router, IRouter } from 'express';
import * as schoolLevelController from '../controllers/schoolLevel.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/', authenticate, schoolLevelController.getAll);
router.get('/:id', authenticate, schoolLevelController.getById);
router.put('/:id', authenticate, authorize('Administrator'), schoolLevelController.updateSchoolLevel);

export default router;
