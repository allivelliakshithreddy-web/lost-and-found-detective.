import crypto from 'crypto';
import { getDb, getMatchingWeights, setMatchingWeights } from '../database/db.js';
import { appendRecoveryAuditTrail, createNotification } from '../agents/notificationRecoveryAgent.js';
import { broadcastAgentEvent, broadcastRealtimeEvent } from '../services/sseService.js';
import { parseJsonSafe, sanitizeText } from '../utils/sanitize.js';

export function getAdminOverview(_req, res) {
  const db = getDb();

  const totalUsers = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  const totalLost = db.prepare('SELECT COUNT(*) as c FROM lost_items').get().c;
  const totalFound = db.prepare('SELECT COUNT(*) as c FROM found_items').get().c;
  const potentialMatches = db.prepare("SELECT COUNT(*) as c FROM potential_matches WHERE status != 'rejected'").get().c;
  const recoveredCount = db.prepare("SELECT COUNT(*) as c FROM recovery_records WHERE status = 'recovered'").get().c;
  const pendingVerifications = db
    .prepare("SELECT COUNT(*) as c FROM potential_matches WHERE status IN ('verification_requested', 'verified_passed')")
    .get().c;
  const suspiciousCount = db
    .prepare("SELECT COUNT(*) as c FROM potential_matches WHERE status = 'suspicious'")
    .get().c;

  const recentActivities = db
    .prepare('SELECT * FROM agent_executions ORDER BY id DESC LIMIT 15')
    .all()
    .map((r) => ({ ...r, output_payload: parseJsonSafe(r.output_payload, null) }));

  res.json({
    metrics: {
      total_users: totalUsers,
      total_lost_reports: totalLost,
      total_found_reports: totalFound,
      potential_matches: potentialMatches,
      items_recovered: recoveredCount,
      pending_verifications: pendingVerifications,
      suspicious_cases: suspiciousCount,
      active_ai_agents: 6,
    },
    weights: getMatchingWeights(),
    recent_activities: recentActivities,
  });
}

export function listAllUsers(_req, res) {
  const db = getDb();
  const users = db
    .prepare(
      `SELECT id, full_name, email, student_id, department, phone_number, role, is_demo, is_suspended, created_at
       FROM users ORDER BY created_at DESC`
    )
    .all();
  res.json({ users });
}

export function toggleUserSuspend(req, res) {
  const db = getDb();
  const userId = Number(req.params.id);
  if (userId === req.user.id) {
    return res.status(400).json({ error: 'Cannot suspend your own administrator account.' });
  }

  const target = db.prepare('SELECT id, is_suspended FROM users WHERE id = ?').get(userId);
  if (!target) return res.status(404).json({ error: 'User not found' });

  const nextState = target.is_suspended ? 0 : 1;
  db.prepare("UPDATE users SET is_suspended = ?, updated_at = datetime('now') WHERE id = ?").run(nextState, userId);

  res.json({ id: userId, is_suspended: Boolean(nextState) });
}

export function listRecoveryCases(_req, res) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT rr.*,
              li.item_name as lost_item_name, li.category, li.last_known_location, li.image_path as lost_image,
              fi.item_name as found_item_name, fi.found_location, fi.image_path as found_image,
              cu.full_name as claimant_name, cu.email as claimant_email, cu.student_id as claimant_student_id,
              fu.full_name as finder_name, fu.email as finder_email,
              pm.overall_score, pm.confidence_level, pm.status as match_status
       FROM recovery_records rr
       JOIN lost_items li ON li.id = rr.lost_item_id
       JOIN found_items fi ON fi.id = rr.found_item_id
       JOIN users cu ON cu.id = rr.claimant_user_id
       JOIN users fu ON fu.id = rr.finder_user_id
       JOIN potential_matches pm ON pm.id = rr.match_id
       ORDER BY rr.created_at DESC`
    )
    .all();

  res.json({
    recoveries: rows.map((r) => ({
      ...r,
      audit_trail: parseJsonSafe(r.audit_trail, []),
    })),
  });
}

export function approveRecovery(req, res) {
  const db = getDb();
  const matchId = Number(req.params.matchId);
  const handoverNotes = sanitizeText(req.body?.handover_notes || 'Supervised campus desk handover approved.', 500);
  const handoverLocation = sanitizeText(
    req.body?.handover_location || 'Campus Security & Lost-and-Found Desk (Student Union Room 104)',
    200
  );

  const match = db
    .prepare(
      `SELECT pm.*, li.user_id as claimant_id, li.item_name as lost_item_name, fi.user_id as finder_id
       FROM potential_matches pm
       JOIN lost_items li ON li.id = pm.lost_item_id
       JOIN found_items fi ON fi.id = pm.found_item_id
       WHERE pm.id = ?`
    )
    .get(matchId);

  if (!match) return res.status(404).json({ error: 'Match not found' });

  let recovery = db.prepare('SELECT * FROM recovery_records WHERE match_id = ?').get(matchId);
  if (!recovery) {
    db.prepare(
      `INSERT INTO recovery_records (
        match_id, lost_item_id, found_item_id, claimant_user_id, finder_user_id,
        approved_by_admin_id, handover_location, handover_notes, audit_trail, status, is_demo, recovered_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'recovered', ?, datetime('now'))`
    ).run(
      matchId,
      match.lost_item_id,
      match.found_item_id,
      match.claimant_id,
      match.finder_id,
      req.user.id,
      handoverLocation,
      handoverNotes,
      JSON.stringify([
        {
          timestamp: new Date().toISOString(),
          actor: `Administrator (${req.user.full_name})`,
          action: `Approved supervised handover and marked item RECOVERED.`,
        },
      ]),
      match.is_demo
    );
  } else {
    db.prepare(
      `UPDATE recovery_records
       SET approved_by_admin_id = ?, handover_location = ?, handover_notes = ?,
           status = 'recovered', recovered_at = datetime('now'), updated_at = datetime('now')
       WHERE match_id = ?`
    ).run(req.user.id, handoverLocation, handoverNotes, matchId);
    appendRecoveryAuditTrail(
      matchId,
      `Administrator (${req.user.full_name})`,
      `Approved supervised handover at ${handoverLocation} and marked item RECOVERED.`
    );
  }

  db.prepare("UPDATE potential_matches SET status = 'recovered', updated_at = datetime('now') WHERE id = ?").run(matchId);
  db.prepare("UPDATE lost_items SET status = 'recovered', updated_at = datetime('now') WHERE id = ?").run(match.lost_item_id);
  db.prepare("UPDATE found_items SET status = 'recovered', updated_at = datetime('now') WHERE id = ?").run(match.found_item_id);

  createNotification({
    userId: match.claimant_id,
    type: 'item_recovered',
    title: 'Recovery Approved & Completed!',
    message: `Your "${match.lost_item_name}" recovery was approved by ${req.user.full_name}. Handover point: ${handoverLocation}.`,
    relatedItemType: 'lost',
    relatedItemId: match.lost_item_id,
    relatedMatchId: matchId,
  });

  createNotification({
    userId: match.finder_id,
    type: 'item_recovered',
    title: 'Thank You — Handover Confirmed',
    message: `The found item "${match.lost_item_name}" has been verified and recovered to its rightful owner.`,
    relatedItemType: 'found',
    relatedItemId: match.found_item_id,
    relatedMatchId: matchId,
  });

  const now = new Date().toISOString();
  const execRes = db
    .prepare(
      `INSERT INTO agent_executions (
        workflow_run_id, agent_key, agent_name, status, assigned_task, trigger_event,
        match_id, output_summary, execution_mode, started_at, completed_at, duration_ms
      ) VALUES (?, 'notification_recovery', 'Notification & Recovery Agent', 'Completed', ?, ?, ?, ?, 'realtime_sse', ?, ?, 32)`
    )
    .run(
      `wf-rec-${crypto.randomBytes(4).toString('hex')}`,
      `Finalize recovery confirmation for Match #${matchId}`,
      `Admin approval by ${req.user.full_name}`,
      matchId,
      `Marked Lost #${match.lost_item_id} & Found #${match.found_item_id} as RECOVERED; notified claimant & finder.`,
      now,
      now
    );

  const execRow = db.prepare('SELECT * FROM agent_executions WHERE id = ?').get(execRes.lastInsertRowid);
  broadcastAgentEvent('agent_execution', execRow);
  broadcastRealtimeEvent('recovery_updated', { match_id: matchId, status: 'recovered' });
  broadcastRealtimeEvent('stats_updated', { recovered_match_id: matchId });

  res.json({ message: 'Recovery approved and marked as recovered', match_id: matchId });
}

export function rejectRecovery(req, res) {
  const db = getDb();
  const matchId = Number(req.params.matchId);
  const reason = sanitizeText(req.body?.reason || 'Rejected by administrator after verification review.', 400);

  db.prepare("UPDATE potential_matches SET status = 'rejected', updated_at = datetime('now') WHERE id = ?").run(matchId);
  db.prepare(
    "UPDATE recovery_records SET status = 'rejected', handover_notes = ?, approved_by_admin_id = ?, updated_at = datetime('now') WHERE match_id = ?"
  ).run(reason, req.user.id, matchId);
  appendRecoveryAuditTrail(matchId, `Administrator (${req.user.full_name})`, `Rejected recovery: ${reason}`);
  broadcastRealtimeEvent('recovery_updated', { match_id: matchId, status: 'rejected' });

  res.json({ message: 'Recovery request rejected', match_id: matchId });
}

export function updateItemStatusAdmin(req, res) {
  const db = getDb();
  const { type, id } = req.params;
  const { status, flag_reason } = req.validated;
  if (type !== 'lost' && type !== 'found') return res.status(400).json({ error: 'Invalid type' });

  const table = type === 'lost' ? 'lost_items' : 'found_items';
  const isFlagged = status === 'flagged' ? 1 : 0;
  db.prepare(
    `UPDATE ${table} SET status = ?, is_flagged = ?, flag_reason = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(status, isFlagged, flag_reason ? sanitizeText(flag_reason, 300) : null, Number(id));

  broadcastRealtimeEvent('match_updated', { item_type: type, item_id: Number(id), status });
  res.json({ ok: true, id: Number(id), status });
}

export function updateWeightsConfig(req, res) {
  setMatchingWeights(req.validated);
  res.json({ weights: getMatchingWeights() });
}
