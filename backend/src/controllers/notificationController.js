import { getDb } from '../database/db.js';
import { registerNotificationClient } from '../services/sseService.js';

export function listNotifications(req, res) {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50')
    .all(req.user.id);

  const unread = db
    .prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user.id).c;

  res.json({
    notifications: rows,
    unread_count: unread,
  });
}

export function markNotificationRead(req, res) {
  const db = getDb();
  const id = Number(req.params.id);
  db.prepare("UPDATE notifications SET is_read = 1, updated_at = datetime('now') WHERE id = ? AND user_id = ?").run(
    id,
    req.user.id
  );
  res.json({ ok: true });
}

export function markAllRead(req, res) {
  const db = getDb();
  db.prepare("UPDATE notifications SET is_read = 1, updated_at = datetime('now') WHERE user_id = ?").run(req.user.id);
  res.json({ ok: true });
}

export function streamNotifications(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.write(`event: connected\ndata: ${JSON.stringify({ user_id: req.user.id })}\n\n`);
  registerNotificationClient(req.user.id, res);

  const heartbeat = setInterval(() => {
    try {
      res.write(`: heartbeat\n\n`);
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => clearInterval(heartbeat));
}
