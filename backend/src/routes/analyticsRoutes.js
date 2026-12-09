import { Router } from 'express';
import { getAnalyticsOverview } from '../controllers/analyticsController.js';
import { optionalAuth } from '../middleware/auth.js';

const router = Router();

router.get('/overview', optionalAuth, getAnalyticsOverview);

export default router;
