import { Router, IRouter } from 'express';
import * as materialController from '../controllers/material.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.post('/', authenticate, authorize('Teacher', 'Administrator'), materialController.create);

// /categories must be declared before /:id to avoid route shadowing
router.get('/categories', authenticate, materialController.getCategories);

router.get('/:id', authenticate, materialController.getById);
router.put('/:id', authenticate, authorize('Teacher', 'Administrator'), materialController.update);
router.delete('/:id', authenticate, authorize('Teacher', 'Administrator'), materialController.remove);
router.post('/:id/access-log', authenticate, materialController.logAccess);

export default router;
