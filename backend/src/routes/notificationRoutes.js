import { Router } from 'express';
import {
  listNotifications,
  markAllRead,
  markNotificationRead,
  streamNotifications,
} from '../controllers/notificationController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.get('/', listNotifications);
router.get('/stream', streamNotifications);
router.patch('/read-all', markAllRead);
router.patch('/:id/read', markNotificationRead);

export default router;
