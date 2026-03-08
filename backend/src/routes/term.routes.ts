import { Router, IRouter } from 'express';
import * as termController from '../controllers/term.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/', authenticate, termController.getAll);
router.post('/', authenticate, authorize('Administrator'), termController.createTerm);
router.put('/:id/set-current', authenticate, authorize('Administrator'), termController.setCurrentTerm);

export default router;
