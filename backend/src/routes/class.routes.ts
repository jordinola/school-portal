import { Router, IRouter } from 'express';
import * as classController from '../controllers/class.controller';
import * as materialController from '../controllers/material.controller';
import * as assignmentController from '../controllers/assignment.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

// IMPORTANT: /teacher/:teacherId must come before /:id to avoid route conflicts
router.get('/teacher/:teacherId', authenticate, classController.getByTeacher);

router.get('/', authenticate, classController.getAll);
router.get('/:id', authenticate, classController.getById);
router.get('/:id/students', authenticate, classController.getStudents);

router.get('/:classId/materials', authenticate, materialController.getClassMaterials);

router.post('/', authenticate, authorize('Administrator'), classController.createClass);
router.put('/:id', authenticate, authorize('Administrator', 'Teacher'), classController.updateClass);
router.delete('/:id', authenticate, authorize('Administrator'), classController.deleteClass);

// Class-scoped assignment routes
router.get('/:classId/assignments', authenticate, assignmentController.getClassAssignments);
router.post('/:classId/assignments', authenticate, authorize('Teacher', 'Administrator'), assignmentController.create);

export default router;
