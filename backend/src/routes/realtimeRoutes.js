import { Router } from 'express';
import { getRealtimeClientCount, registerGlobalRealtimeClient } from '../services/sseService.js';
import { isGeminiConfigured } from '../services/geminiService.js';

const router = Router();

router.get('/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });

  res.write(
    `event: connected\ndata: ${JSON.stringify({
      status: 'connected',
      gemini_configured: isGeminiConfigured(),
      connected_clients: getRealtimeClientCount() + 1,
    })}\n\n`
  );

  registerGlobalRealtimeClient(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(`: heartbeat\n\n`);
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => clearInterval(heartbeat));
});

export default router;
