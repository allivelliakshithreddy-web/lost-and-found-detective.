import { getDb } from '../database/db.js';
import { pushNotificationToUser } from '../services/sseService.js';

/**
 * AGENT 6: NOTIFICATION AND RECOVERY AGENT
 * Dispatches real-time in-app notifications, alerts admins for pending reviews,
 * and maintains recovery workflow audit trails.
 */
export function createNotification({
  userId,
  type,
  title,
  message,
  relatedItemType = null,
  relatedItemId = null,
  relatedMatchId = null,
  isDemo = 0,
}) {
  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO notifications (
        user_id, type, title, message, related_item_type, related_item_id, related_match_id, is_read, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
    )
    .run(userId, type, title, message, relatedItemType, relatedItemId, relatedMatchId, isDemo ? 1 : 0);

  const created = db.prepare('SELECT * FROM notifications WHERE id = ?').get(result.lastInsertRowid);
  pushNotificationToUser(userId, created);
  return created;
}

export function notifyAllAdmins({ type, title, message, relatedItemType = null, relatedItemId = null, relatedMatchId = null }) {
  const db = getDb();
  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin' AND is_suspended = 0").all();
  return admins.map((admin) =>
    createNotification({
      userId: admin.id,
      type,
      title,
      message,
      relatedItemType,
      relatedItemId,
      relatedMatchId,
    })
  );
}

export function appendRecoveryAuditTrail(matchId, actor, action) {
  const db = getDb();
  const record = db.prepare('SELECT id, audit_trail FROM recovery_records WHERE match_id = ?').get(matchId);
  if (!record) return;
  let trail = [];
  try {
    trail = JSON.parse(record.audit_trail);
  } catch {
    trail = [];
  }
  trail.push({
    timestamp: new Date().toISOString(),
    actor,
    action,
  });
  db.prepare("UPDATE recovery_records SET audit_trail = ?, updated_at = datetime('now') WHERE id = ?").run(
    JSON.stringify(trail),
    record.id
  );
}
