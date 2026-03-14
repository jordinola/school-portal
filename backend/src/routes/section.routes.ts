import { Router, IRouter } from 'express';
import * as sectionController from '../controllers/section.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/', authenticate, sectionController.getAll);
router.get('/:id', authenticate, sectionController.getById);
router.post('/', authenticate, authorize('Administrator'), sectionController.createSection);
router.put('/:id', authenticate, authorize('Administrator'), sectionController.updateSection);
router.delete('/:id', authenticate, authorize('Administrator'), sectionController.deleteSection);

export default router;
