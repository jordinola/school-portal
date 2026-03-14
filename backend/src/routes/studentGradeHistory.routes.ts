import { Router, IRouter } from 'express';
import * as historyController from '../controllers/studentGradeHistory.controller';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

const router: IRouter = Router();

router.get('/students/:studentId/grade-history', authenticate, historyController.getByStudent);
router.get('/students/:studentId/grade-history/current', authenticate, historyController.getCurrentForStudent);
router.post('/grade-history', authenticate, authorize('Administrator'), historyController.createHistory);
router.patch('/grade-history/:id/status', authenticate, authorize('Administrator'), historyController.updateHistoryStatus);

export default router;
