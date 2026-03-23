import { Router, IRouter } from 'express';
import * as academicYearController from '../controllers/academicYear.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

// IMPORTANT: /current must come before /:id to avoid route conflicts
router.get('/current', authenticate, academicYearController.getCurrent);

// Academic year CRUD
router.get('/', authenticate, academicYearController.getAll);
router.get('/:id', authenticate, academicYearController.getById);
router.post('/', authenticate, authorize('Administrator'), academicYearController.createAcademicYear);
router.put('/:id', authenticate, authorize('Administrator'), academicYearController.updateAcademicYear);
router.delete('/:id', authenticate, authorize('Administrator'), academicYearController.deleteAcademicYear);
// IMPORTANT: /activate/preflight must come before /:id/activate to avoid route conflicts
router.get('/:id/activate/preflight', authenticate, authorize('Administrator'), academicYearController.getActivatePreflight);
router.post('/:id/activate', authenticate, authorize('Administrator'), academicYearController.activateAcademicYear);

// Nested term routes
router.get('/:id/terms', authenticate, academicYearController.getTermsByYear);
router.post('/:id/terms', authenticate, authorize('Administrator'), academicYearController.createTermForYear);
router.put('/:id/terms/:termId', authenticate, authorize('Administrator'), academicYearController.updateTermForYear);
router.delete('/:id/terms/:termId', authenticate, authorize('Administrator'), academicYearController.deleteTermForYear);

export default router;
