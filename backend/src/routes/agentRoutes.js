import { Router } from 'express';
import { getAgentExecutions, getAgentsStatus, streamAgentExecutions } from '../controllers/agentController.js';
import { optionalAuth } from '../middleware/auth.js';

const router = Router();

router.get('/status', optionalAuth, getAgentsStatus);
router.get('/executions', optionalAuth, getAgentExecutions);
router.get('/stream', streamAgentExecutions);

export default router;
