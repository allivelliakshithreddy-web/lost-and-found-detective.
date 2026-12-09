import crypto from 'crypto';
import { getDb } from '../database/db.js';
import {
  evaluateVerificationSubmission,
  generateVerificationQuestionsForMatch,
} from '../agents/ownershipVerificationAgent.js';
import { createNotification, notifyAllAdmins } from '../agents/notificationRecoveryAgent.js';
import { broadcastAgentEvent, broadcastRealtimeEvent } from '../services/sseService.js';

function logAgentStep({ workflowRunId, agentKey, agentName, assignedTask, matchId, itemType, itemId, outputSummary, status = 'Completed', executionMode = 'hybrid' }) {
  const db = getDb();
  const now = new Date().toISOString();
  const res = db
    .prepare(
      `INSERT INTO agent_executions (
        workflow_run_id, agent_key, agent_name, status, assigned_task, trigger_event,
        item_type, item_id, match_id, output_summary, execution_mode, started_at, completed_at, duration_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 45)`
    )
    .run(
      workflowRunId,
      agentKey,
      agentName,
      status,
      assignedTask,
      `Verification workflow on Match #${matchId}`,
      itemType,
      itemId,
      matchId,
      outputSummary,
      executionMode,
      now,
      now
    );

  const row = db.prepare('SELECT * FROM agent_executions WHERE id = ?').get(res.lastInsertRowid);
  broadcastAgentEvent('agent_execution', row);
}

export async function initiateVerification(req, res, next) {
  try {
    const db = getDb();
    const matchId = Number(req.params.matchId);

    const match = db
      .prepare(
        `SELECT pm.*, li.user_id as lost_user_id, fi.user_id as found_user_id
         FROM potential_matches pm
         JOIN lost_items li ON li.id = pm.lost_item_id
         JOIN found_items fi ON fi.id = pm.found_item_id
         WHERE pm.id = ?`
      )
      .get(matchId);

    if (!match) return res.status(404).json({ error: 'Match not found' });

    const allowed = req.user.role === 'admin' || req.user.id === match.lost_user_id;
    if (!allowed) {
      return res.status(403).json({
        error: 'Only the lost-item claimant or an administrator can initiate ownership verification.',
      });
    }

    const questions = await generateVerificationQuestionsForMatch(matchId);

    logAgentStep({
      workflowRunId: `wf-ver-${crypto.randomBytes(4).toString('hex')}`,
      agentKey: 'ownership_verification',
      agentName: 'Ownership Verification Agent',
      assignedTask: `Generate private verification challenge for Match #${matchId}`,
      matchId,
      itemType: 'lost',
      itemId: match.lost_item_id,
      outputSummary: `Prepared ${questions.length} private verification questions; awaiting claimant response.`,
      status: 'Needs Attention',
    });

    res.json({ match_id: matchId, questions });
  } catch (err) {
    next(err);
  }
}

export function getVerificationQuestions(req, res) {
  const db = getDb();
  const matchId = Number(req.params.matchId);
  const match = db
    .prepare(
      `SELECT pm.*, li.user_id as lost_user_id, fi.user_id as found_user_id
       FROM potential_matches pm
       JOIN lost_items li ON li.id = pm.lost_item_id
       JOIN found_items fi ON fi.id = pm.found_item_id
       WHERE pm.id = ?`
    )
    .get(matchId);

  if (!match) return res.status(404).json({ error: 'Match not found' });

  const allowed =
    req.user.role === 'admin' ||
    req.user.id === match.lost_user_id ||
    req.user.id === match.found_user_id ||
    match.is_demo === 1;
  if (!allowed) return res.status(403).json({ error: 'Forbidden' });

  // NEVER select expected_answer_hint
  const questions = db
    .prepare(
      `SELECT id, match_id, question_text, question_order
       FROM verification_questions WHERE match_id = ? ORDER BY question_order ASC`
    )
    .all(matchId);

  const latestResponse = db
    .prepare(
      `SELECT id, match_id, evaluation_score, evaluation_notes, status, created_at
       FROM verification_responses WHERE match_id = ? ORDER BY created_at DESC LIMIT 1`
    )
    .get(matchId);

  res.json({
    match_id: matchId,
    questions,
    latest_response: latestResponse || null,
  });
}

export async function submitVerificationAnswers(req, res, next) {
  try {
    const db = getDb();
    const matchId = Number(req.params.matchId);
    const { answers } = req.validated;

    const match = db
      .prepare(
        `SELECT pm.*, li.user_id as lost_user_id, li.item_name as lost_item_name, fi.user_id as found_user_id
         FROM potential_matches pm
         JOIN lost_items li ON li.id = pm.lost_item_id
         JOIN found_items fi ON fi.id = pm.found_item_id
         WHERE pm.id = ?`
      )
      .get(matchId);

    if (!match) return res.status(404).json({ error: 'Match not found' });
    if (req.user.role !== 'admin' && req.user.id !== match.lost_user_id) {
      return res.status(403).json({ error: 'Only the claimant can submit verification answers for this lost report.' });
    }

    const result = await evaluateVerificationSubmission({
      matchId,
      claimantUserId: req.user.id,
      answers,
    });

    const wfId = `wf-eval-${crypto.randomBytes(4).toString('hex')}`;
    logAgentStep({
      workflowRunId: wfId,
      agentKey: 'ownership_verification',
      agentName: 'Ownership Verification Agent',
      assignedTask: `Evaluate claimant answers for Match #${matchId}`,
      matchId,
      itemType: 'lost',
      itemId: match.lost_item_id,
      outputSummary: `Verification ${result.status.toUpperCase()} (${result.evaluation_score}%). ${result.evaluation_notes}`,
      status: result.status === 'passed' ? 'Completed' : 'Needs Attention',
    });

    createNotification({
      userId: match.found_user_id,
      type: 'verification_response',
      title: `Verification ${result.status === 'passed' ? 'Passed' : 'Needs Review'}`,
      message: `Claimant verification for "${match.lost_item_name}" scored ${result.evaluation_score}% (${result.status}).`,
      relatedMatchId: matchId,
    });

    notifyAllAdmins({
      type: 'admin_verification_review',
      title: `Verification ${result.status.toUpperCase()} — Match #${matchId}`,
      message: `Match #${matchId} verification scored ${result.evaluation_score}%. ${
        result.status === 'passed' ? 'Ready for administrator handover approval.' : 'Claimant failed verification threshold.'
      }`,
      relatedMatchId: matchId,
    });

    logAgentStep({
      workflowRunId: wfId,
      agentKey: 'notification_recovery',
      agentName: 'Notification & Recovery Agent',
      assignedTask: `Notify finder and campus administrators of verification outcome for Match #${matchId}`,
      matchId,
      itemType: 'lost',
      itemId: match.lost_item_id,
      outputSummary: `Sent verification status notifications and queued admin handover review.`,
      status: 'Completed',
      executionMode: 'realtime_sse',
    });

    broadcastRealtimeEvent('match_updated', { match_id: matchId, status: result.status });
    if (result.status === 'passed') {
      broadcastRealtimeEvent('recovery_updated', { match_id: matchId, status: 'pending_admin_approval' });
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
}
