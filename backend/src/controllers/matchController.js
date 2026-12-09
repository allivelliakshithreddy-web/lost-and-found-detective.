import { getDb } from '../database/db.js';
import { parseJsonSafe, sanitizeText } from '../utils/sanitize.js';
import { createNotification } from '../agents/notificationRecoveryAgent.js';
import { broadcastRealtimeEvent } from '../services/sseService.js';

function hydrateMatchRow(row, viewerUser) {
  const db = getDb();
  const lostImg = db
    .prepare('SELECT object_type, main_color, brand, model_or_identifiers, shape_and_material, distinctive_features, analysis_mode FROM image_analysis WHERE item_type = ? AND item_id = ?')
    .get('lost', row.lost_item_id);
  const foundImg = db
    .prepare('SELECT object_type, main_color, brand, model_or_identifiers, shape_and_material, distinctive_features, analysis_mode FROM image_analysis WHERE item_type = ? AND item_id = ?')
    .get('found', row.found_item_id);

  const isClaimantOrAdmin = viewerUser && (viewerUser.role === 'admin' || viewerUser.id === row.lost_user_id);

  const latestResponse = db
    .prepare('SELECT id, evaluation_score, evaluation_notes, status, created_at FROM verification_responses WHERE match_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(row.id);

  return {
    id: row.id,
    lost_item_id: row.lost_item_id,
    found_item_id: row.found_item_id,
    overall_score: row.overall_score,
    image_score: row.image_score,
    description_score: row.description_score,
    category_score: row.category_score,
    location_score: row.location_score,
    time_score: row.time_score,
    weights_used: parseJsonSafe(row.weights_used, {}),
    confidence_level: row.confidence_level,
    matching_characteristics: parseJsonSafe(row.matching_characteristics, []),
    differences: parseJsonSafe(row.differences, []),
    explanation: row.explanation,
    status: row.status,
    is_demo: Boolean(row.is_demo),
    created_at: row.created_at,
    can_verify: Boolean(isClaimantOrAdmin),
    lost_item: {
      id: row.lost_item_id,
      item_name: row.lost_item_name,
      category: row.lost_category,
      description: row.lost_description,
      lost_datetime: row.lost_datetime,
      last_known_location: row.lost_location,
      image_path: row.lost_image,
      status: row.lost_status,
      image_analysis: lostImg
        ? { ...lostImg, distinctive_features: parseJsonSafe(lostImg.distinctive_features, []) }
        : null,
    },
    found_item: {
      id: row.found_item_id,
      item_name: row.found_item_name,
      category: row.found_category,
      description: row.found_description,
      found_datetime: row.found_datetime,
      found_location: row.found_location,
      image_path: row.found_image,
      status: row.found_status,
      // Never expose private_identifying_details here
      image_analysis: foundImg
        ? { ...foundImg, distinctive_features: parseJsonSafe(foundImg.distinctive_features, []) }
        : null,
    },
    verification_response: latestResponse || null,
  };
}

export function listMatches(req, res) {
  const db = getDb();
  const { scope } = req.query;

  let where = '';
  const params = [];

  if (req.user.role !== 'admin' && scope === 'mine') {
    where = 'WHERE (li.user_id = ? OR fi.user_id = ?)';
    params.push(req.user.id, req.user.id);
  } else if (req.user.role !== 'admin') {
    // Allow students to see matches involving their reports + demo showcase matches
    where = 'WHERE (li.user_id = ? OR fi.user_id = ? OR pm.is_demo = 1)';
    params.push(req.user.id, req.user.id);
  }

  const rows = db
    .prepare(
      `SELECT pm.*,
              li.user_id as lost_user_id, li.item_name as lost_item_name, li.category as lost_category,
              li.description as lost_description, li.lost_datetime, li.last_known_location as lost_location,
              li.image_path as lost_image, li.status as lost_status,
              fi.user_id as found_user_id, fi.item_name as found_item_name, fi.category as found_category,
              fi.description as found_description, fi.found_datetime, fi.found_location as found_location,
              fi.image_path as found_image, fi.status as found_status
       FROM potential_matches pm
       JOIN lost_items li ON li.id = pm.lost_item_id
       JOIN found_items fi ON fi.id = pm.found_item_id
       ${where}
       ORDER BY pm.overall_score DESC, pm.created_at DESC
       LIMIT 100`
    )
    .all(...params);

  res.json({
    matches: rows.map((r) => hydrateMatchRow(r, req.user)),
  });
}

export function getMatchById(req, res) {
  const db = getDb();
  const matchId = Number(req.params.id);

  const row = db
    .prepare(
      `SELECT pm.*,
              li.user_id as lost_user_id, li.item_name as lost_item_name, li.category as lost_category,
              li.description as lost_description, li.lost_datetime, li.last_known_location as lost_location,
              li.image_path as lost_image, li.status as lost_status,
              fi.user_id as found_user_id, fi.item_name as found_item_name, fi.category as found_category,
              fi.description as found_description, fi.found_datetime, fi.found_location as found_location,
              fi.image_path as found_image, fi.status as found_status
       FROM potential_matches pm
       JOIN lost_items li ON li.id = pm.lost_item_id
       JOIN found_items fi ON fi.id = pm.found_item_id
       WHERE pm.id = ?`
    )
    .get(matchId);

  if (!row) return res.status(404).json({ error: 'Match not found' });

  const allowed =
    req.user.role === 'admin' ||
    row.lost_user_id === req.user.id ||
    row.found_user_id === req.user.id ||
    row.is_demo === 1;
  if (!allowed) {
    return res.status(403).json({ error: 'Not authorized to view this match' });
  }

  res.json({ match: hydrateMatchRow(row, req.user) });
}

export function rejectMatch(req, res) {
  const db = getDb();
  const matchId = Number(req.params.id);
  const row = db
    .prepare(
      `SELECT pm.*, li.user_id as lost_user_id, fi.user_id as found_user_id
       FROM potential_matches pm
       JOIN lost_items li ON li.id = pm.lost_item_id
       JOIN found_items fi ON fi.id = pm.found_item_id
       WHERE pm.id = ?`
    )
    .get(matchId);

  if (!row) return res.status(404).json({ error: 'Match not found' });
  if (req.user.role !== 'admin' && req.user.id !== row.lost_user_id && req.user.id !== row.found_user_id) {
    return res.status(403).json({ error: 'Only involved users or an administrator can reject a match' });
  }

  db.prepare("UPDATE potential_matches SET status = 'rejected', updated_at = datetime('now') WHERE id = ?").run(matchId);
  broadcastRealtimeEvent('match_updated', { match_id: matchId, status: 'rejected' });
  res.json({ message: 'Match marked as rejected', match_id: matchId, status: 'rejected' });
}

export function flagSuspiciousMatch(req, res) {
  const db = getDb();
  const matchId = Number(req.params.id);
  const reason = sanitizeText(req.body?.reason || 'Flagged by user for suspicious activity', 400);

  const row = db.prepare('SELECT * FROM potential_matches WHERE id = ?').get(matchId);
  if (!row) return res.status(404).json({ error: 'Match not found' });

  db.prepare("UPDATE potential_matches SET status = 'suspicious', updated_at = datetime('now') WHERE id = ?").run(matchId);

  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all();
  for (const admin of admins) {
    createNotification({
      userId: admin.id,
      type: 'suspicious_activity',
      title: `Suspicious Match Flagged (#${matchId})`,
      message: `User #${req.user.id} flagged match #${matchId}: ${reason}`,
      relatedMatchId: matchId,
    });
  }

  broadcastRealtimeEvent('match_updated', { match_id: matchId, status: 'suspicious' });
  res.json({ message: 'Suspicious activity reported to Campus Security Admin.', match_id: matchId, status: 'suspicious' });
}

export function listHandoverMessages(req, res) {
  const db = getDb();
  const matchId = Number(req.params.id);
  const match = db
    .prepare(
      `SELECT pm.id, pm.is_demo, li.user_id as lost_user_id, fi.user_id as found_user_id
       FROM potential_matches pm
       JOIN lost_items li ON li.id = pm.lost_item_id
       JOIN found_items fi ON fi.id = pm.found_item_id
       WHERE pm.id = ?`
    )
    .get(matchId);

  if (!match) return res.status(404).json({ error: 'Match not found' });
  const allowed =
    req.user.role === 'admin' || req.user.id === match.lost_user_id || req.user.id === match.found_user_id;
  if (!allowed) {
    return res.status(403).json({ error: 'Only the claimant, finder, or administrator can access handover chat.' });
  }

  const messages = db
    .prepare(
      `SELECT hm.id, hm.match_id, hm.sender_user_id, hm.message, hm.created_at,
              u.full_name as sender_name, u.role as sender_role
       FROM handover_messages hm
       JOIN users u ON u.id = hm.sender_user_id
       WHERE hm.match_id = ?
       ORDER BY hm.created_at ASC, hm.id ASC`
    )
    .all(matchId);

  res.json({ messages });
}

export function postHandoverMessage(req, res) {
  const db = getDb();
  const matchId = Number(req.params.id);
  const text = sanitizeText(req.validated.message, 800);

  const match = db
    .prepare(
      `SELECT pm.id, li.user_id as lost_user_id, fi.user_id as found_user_id
       FROM potential_matches pm
       JOIN lost_items li ON li.id = pm.lost_item_id
       JOIN found_items fi ON fi.id = pm.found_item_id
       WHERE pm.id = ?`
    )
    .get(matchId);

  if (!match) return res.status(404).json({ error: 'Match not found' });
  const allowed =
    req.user.role === 'admin' || req.user.id === match.lost_user_id || req.user.id === match.found_user_id;
  if (!allowed) {
    return res.status(403).json({ error: 'Only involved parties or administrators can send handover messages.' });
  }

  const resInsert = db
    .prepare('INSERT INTO handover_messages (match_id, sender_user_id, message) VALUES (?, ?, ?)')
    .run(matchId, req.user.id, text);

  const created = db
    .prepare(
      `SELECT hm.id, hm.match_id, hm.sender_user_id, hm.message, hm.created_at,
              u.full_name as sender_name, u.role as sender_role
       FROM handover_messages hm
       JOIN users u ON u.id = hm.sender_user_id
       WHERE hm.id = ?`
    )
    .get(resInsert.lastInsertRowid);

  broadcastRealtimeEvent('handover_message', created);

  // Notify counterpart in real time
  const recipients = [match.lost_user_id, match.found_user_id].filter((uid) => uid !== req.user.id);
  for (const uid of recipients) {
    createNotification({
      userId: uid,
      type: 'handover_message',
      title: `New Handover Message (Match #${matchId})`,
      message: `${req.user.full_name}: ${text.slice(0, 80)}`,
      relatedMatchId: matchId,
    });
  }

  res.status(201).json({ message: created });
}
