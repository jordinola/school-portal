import { Router, IRouter } from 'express';
import * as departmentController from '../controllers/department.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/', departmentController.getAll);
router.get('/:id', departmentController.getById);

router.post('/', authenticate, authorize('Administrator'), departmentController.createDepartment);
router.put('/:id', authenticate, authorize('Administrator'), departmentController.updateDepartment);
router.delete('/:id', authenticate, authorize('Administrator'), departmentController.deleteDepartment);

export default router;
