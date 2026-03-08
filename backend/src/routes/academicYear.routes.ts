import { Router, IRouter } from 'express';
import * as academicYearController from '../controllers/academicYear.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

// IMPORTANT: /current must come before /:id to avoid route conflicts
router.get('/current', authenticate, academicYearController.getCurrent);

router.get('/', authenticate, academicYearController.getAll);
router.post('/', authenticate, authorize('Administrator'), academicYearController.createAcademicYear);
router.put('/:id', authenticate, authorize('Administrator'), academicYearController.updateAcademicYear);

export default router;
