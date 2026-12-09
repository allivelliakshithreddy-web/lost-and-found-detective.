import { Router } from 'express';
import {
  getVerificationQuestions,
  initiateVerification,
  submitVerificationAnswers,
} from '../controllers/verificationController.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody, verificationAnswersSchema } from '../models/validators.js';

const router = Router();

router.use(authenticate);
router.post('/:matchId/initiate', initiateVerification);
router.get('/:matchId', getVerificationQuestions);
router.post('/:matchId/submit', validateBody(verificationAnswersSchema), submitVerificationAnswers);

export default router;
