import { Router, IRouter } from 'express';
import * as announcementController from '../controllers/announcement.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

// Static routes before dynamic /:id
router.get('/my', authenticate, announcementController.getMyAnnouncements);

router.get('/', authenticate, announcementController.list);
router.post(
  '/',
  authenticate,
  authorize('Administrator', 'Teacher'),
  announcementController.create,
);

router.get('/:id', authenticate, announcementController.getById);
router.patch(
  '/:id',
  authenticate,
  authorize('Administrator', 'Teacher'),
  announcementController.update,
);
router.delete('/:id', authenticate, authorize('Administrator'), announcementController.remove);

export default router;
