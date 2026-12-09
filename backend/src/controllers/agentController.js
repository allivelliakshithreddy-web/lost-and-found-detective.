import { getDb, getMatchingWeights } from '../database/db.js';
import { AGENT_METADATA } from '../agents/orchestrator.js';
import { isGeminiConfigured } from '../services/geminiService.js';
import { registerAgentStreamClient } from '../services/sseService.js';
import { parseJsonSafe } from '../utils/sanitize.js';

export function getAgentsStatus(_req, res) {
  const db = getDb();

  const agents = AGENT_METADATA.map((meta) => {
    const latest = db
      .prepare(
        `SELECT * FROM agent_executions WHERE agent_key = ? ORDER BY id DESC LIMIT 1`
      )
      .get(meta.agent_key);

    const totalRuns = db
      .prepare('SELECT COUNT(*) as c FROM agent_executions WHERE agent_key = ?')
      .get(meta.agent_key).c;

    return {
      ...meta,
      status: latest?.status || 'Idle',
      assigned_task: latest?.assigned_task || 'Standing by for campus reports',
      last_execution_time: latest?.completed_at || latest?.started_at || null,
      execution_result: latest?.output_summary || 'No runs yet',
      execution_mode: latest?.execution_mode || (isGeminiConfigured() ? 'gemini_ai' : 'fallback_metadata'),
      duration_ms: latest?.duration_ms || null,
      total_runs: totalRuns,
    };
  });

  res.json({
    gemini_configured: isGeminiConfigured(),
    weights: getMatchingWeights(),
    agents,
  });
}

export function getAgentExecutions(req, res) {
  const db = getDb();
  const limit = Math.min(100, Math.max(10, Number.parseInt(req.query.limit || '40', 10)));
  const agentKey = req.query.agent_key;

  const rows = agentKey
    ? db
        .prepare('SELECT * FROM agent_executions WHERE agent_key = ? ORDER BY id DESC LIMIT ?')
        .all(agentKey, limit)
    : db.prepare('SELECT * FROM agent_executions ORDER BY id DESC LIMIT ?').all(limit);

  res.json({
    executions: rows.map((r) => ({
      ...r,
      output_payload: parseJsonSafe(r.output_payload, null),
    })),
  });
}

export function streamAgentExecutions(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.write(`event: connected\ndata: ${JSON.stringify({ status: 'listening', gemini_configured: isGeminiConfigured() })}\n\n`);
  registerAgentStreamClient(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(`: heartbeat\n\n`);
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => clearInterval(heartbeat));
}
