import { Router } from 'express';
import { demoLogin, getDemoInfo, runLiveAiDemo } from '../controllers/demoController.js';

const router = Router();

router.get('/info', getDemoInfo);
router.post('/login', demoLogin);
router.post('/run-live', runLiveAiDemo);

export default router;
