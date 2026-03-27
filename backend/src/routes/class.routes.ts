import { Router, IRouter } from 'express';
import * as classController from '../controllers/class.controller';
import * as materialController from '../controllers/material.controller';
import * as assignmentController from '../controllers/assignment.controller';
import * as slotController from '../controllers/scheduleSlot.controller';
import * as sessionController from '../controllers/classSession.controller';
import * as classMaterialController from '../controllers/classMaterial.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';
import { uploadSingle } from '../middleware/upload.middleware';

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

// Schedule slot sub-routes
router.post('/:classId/slots', authenticate, authorize('Administrator'), slotController.createSlot);
router.put('/:classId/slots/:slotId', authenticate, authorize('Administrator'), slotController.updateSlot);
router.delete('/:classId/slots/:slotId', authenticate, authorize('Administrator'), slotController.deleteSlot);

// Class material sub-routes (static routes BEFORE dynamic /:materialId)
router.get('/:classId/class-materials', authenticate, classMaterialController.listMaterials);
router.post('/:classId/class-materials', authenticate, authorize('Teacher', 'Administrator'), classMaterialController.createMaterial);
router.get('/:classId/class-materials/delivery', authenticate, authorize('Teacher', 'Administrator'), classMaterialController.getDeliveryGrid);
router.put('/:classId/class-materials/delivery', authenticate, authorize('Teacher', 'Administrator'), classMaterialController.bulkUpsertDeliveries);
router.get('/:classId/class-materials/my-status', authenticate, classMaterialController.getMyStatus);
router.delete('/:classId/class-materials/:materialId', authenticate, authorize('Teacher', 'Administrator'), classMaterialController.deleteMaterial);

// Class session sub-routes
router.get('/:classId/sessions', authenticate, sessionController.listSessions);
router.post('/:classId/sessions', authenticate, authorize('Teacher', 'Administrator'), sessionController.createSession);
router.get('/:classId/sessions/:sessionId', authenticate, sessionController.getSession);
router.put('/:classId/sessions/:sessionId', authenticate, authorize('Teacher', 'Administrator'), sessionController.updateSession);

// Session attendance
router.get('/:classId/sessions/:sessionId/attendance', authenticate, sessionController.getSessionAttendance);
router.put('/:classId/sessions/:sessionId/attendance', authenticate, authorize('Teacher', 'Administrator'), sessionController.bulkUpsertAttendance);

// Session material routes
router.post('/:classId/sessions/:sessionId/materials', authenticate, authorize('Teacher', 'Administrator'), uploadSingle, sessionController.addSessionMaterial);
router.delete('/:classId/sessions/:sessionId/materials/:materialId', authenticate, authorize('Teacher', 'Administrator'), sessionController.removeSessionMaterial);

export default router;
