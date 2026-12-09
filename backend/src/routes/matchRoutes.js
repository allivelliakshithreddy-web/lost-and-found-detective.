import { Router } from 'express';
import {
  flagSuspiciousMatch,
  getMatchById,
  listHandoverMessages,
  listMatches,
  postHandoverMessage,
  rejectMatch,
} from '../controllers/matchController.js';
import { authenticate } from '../middleware/auth.js';
import { handoverMessageSchema, validateBody } from '../models/validators.js';

const router = Router();

router.use(authenticate);
router.get('/', listMatches);
router.get('/:id', getMatchById);
router.post('/:id/reject', rejectMatch);
router.post('/:id/flag', flagSuspiciousMatch);
router.get('/:id/messages', listHandoverMessages);
router.post('/:id/messages', validateBody(handoverMessageSchema), postHandoverMessage);

export default router;
