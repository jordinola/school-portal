import { Router, IRouter } from 'express';
import * as notificationController from '../controllers/notification.controller';
import { authenticate } from '../middleware/authenticate';

const router: IRouter = Router();

// Static routes before dynamic /:id
router.get('/unread-count', authenticate, notificationController.getUnreadCount);
router.patch('/read-all', authenticate, notificationController.markAllRead);

router.get('/', authenticate, notificationController.list);
router.patch('/:id/read', authenticate, notificationController.markRead);

export default router;
