import { Router, IRouter } from 'express';
import * as messageController from '../controllers/message.controller';
import { authenticate } from '../middleware/authenticate';

const router: IRouter = Router();

// Static routes before dynamic /:userId
router.get('/inbox', authenticate, messageController.getInbox);
router.get('/unread-count', authenticate, messageController.getUnreadCount);

router.get('/:userId', authenticate, messageController.getConversation);
router.post('/', authenticate, messageController.send);
router.patch('/:messageId/read', authenticate, messageController.markRead);

export default router;
