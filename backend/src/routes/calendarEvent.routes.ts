import { Router, IRouter } from 'express';
import * as calendarEventController from '../controllers/calendarEvent.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

// Static routes before dynamic /:id
router.get('/upcoming', authenticate, calendarEventController.getUpcoming);

router.get('/', authenticate, calendarEventController.list);
router.post(
  '/',
  authenticate,
  authorize('Administrator', 'Teacher'),
  calendarEventController.create,
);

router.get('/:id', authenticate, calendarEventController.getById);
router.patch(
  '/:id',
  authenticate,
  authorize('Administrator', 'Teacher'),
  calendarEventController.update,
);
router.delete('/:id', authenticate, authorize('Administrator'), calendarEventController.remove);

export default router;
