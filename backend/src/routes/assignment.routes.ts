import { Router, IRouter } from 'express';
import * as assignmentController from '../controllers/assignment.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

// Assignment detail routes (by assignmentId)
router.get('/:id/grades', authenticate, assignmentController.getAssignmentGrades);
router.get('/:id', authenticate, assignmentController.getById);
router.put('/:id', authenticate, authorize('Teacher', 'Administrator'), assignmentController.update);
router.delete('/:id', authenticate, authorize('Teacher', 'Administrator'), assignmentController.remove);
router.post('/:id/materials', authenticate, authorize('Teacher', 'Administrator'), assignmentController.linkMaterial);

export default router;
