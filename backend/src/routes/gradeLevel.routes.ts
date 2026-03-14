import { Router, IRouter } from 'express';
import * as gradeLevelController from '../controllers/gradeLevel.controller';
import { authenticate } from '../middleware/authenticate';

const router: IRouter = Router();

router.get('/', authenticate, gradeLevelController.getAll);
router.get('/:id', authenticate, gradeLevelController.getById);

export default router;
