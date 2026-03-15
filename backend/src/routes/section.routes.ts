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

router.get('/:id/students', authenticate, sectionController.getStudents);
router.post('/:id/students', authenticate, authorize('Administrator'), sectionController.assignStudent);
router.put('/:id/students/:studentId', authenticate, authorize('Administrator'), sectionController.reassignStudent);
router.delete('/:id/students/:studentId', authenticate, authorize('Administrator'), sectionController.unassignStudent);

export default router;
