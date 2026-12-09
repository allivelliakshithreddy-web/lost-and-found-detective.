import { Router } from 'express';
import {
  approveRecovery,
  getAdminOverview,
  listAllUsers,
  listRecoveryCases,
  rejectRecovery,
  toggleUserSuspend,
  updateItemStatusAdmin,
  updateWeightsConfig,
} from '../controllers/adminController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { adminItemStatusSchema, validateBody, weightsSchema } from '../models/validators.js';

const router = Router();

router.use(authenticate, requireRole('admin'));

router.get('/overview', getAdminOverview);
router.get('/users', listAllUsers);
router.patch('/users/:id/toggle-suspend', toggleUserSuspend);
router.get('/recoveries', listRecoveryCases);
router.post('/recoveries/:matchId/approve', approveRecovery);
router.post('/recoveries/:matchId/reject', rejectRecovery);
router.patch('/items/:type/:id/status', validateBody(adminItemStatusSchema), updateItemStatusAdmin);
router.put('/weights', validateBody(weightsSchema), updateWeightsConfig);

export default router;
