import { getDb } from '../database/db.js';
import { orchestrateItemReportWorkflow } from '../agents/orchestrator.js';
import { broadcastRealtimeEvent } from '../services/sseService.js';
import { parseJsonSafe, sanitizeOptionalText, sanitizeText } from '../utils/sanitize.js';

function formatPublicFoundItem(row, viewerUser) {
  const isOwnerOrAdmin = viewerUser && (viewerUser.role === 'admin' || viewerUser.id === row.user_id);
  return {
    id: row.id,
    item_type: 'found',
    user_id: isOwnerOrAdmin ? row.user_id : undefined,
    item_name: row.item_name,
    category: row.category,
    description: row.description,
    found_datetime: row.found_datetime,
    found_location: row.found_location,
    image_path: row.image_path,
    // Safeguard private details from non-owners/non-admins
    distinctive_characteristics: isOwnerOrAdmin
      ? row.distinctive_characteristics
      : 'Protected for ownership verification',
    private_identifying_details: isOwnerOrAdmin ? row.private_identifying_details : undefined,
    structured_profile: parseJsonSafe(row.structured_profile, null),
    status: row.status,
    is_demo: Boolean(row.is_demo),
    is_flagged: Boolean(row.is_flagged),
    created_at: row.created_at,
  };
}

function formatLostItem(row, viewerUser) {
  const isOwnerOrAdmin = viewerUser && (viewerUser.role === 'admin' || viewerUser.id === row.user_id);
  return {
    id: row.id,
    item_type: 'lost',
    user_id: isOwnerOrAdmin ? row.user_id : undefined,
    item_name: row.item_name,
    category: row.category,
    description: row.description,
    lost_datetime: row.lost_datetime,
    last_known_location: row.last_known_location,
    image_path: row.image_path,
    distinctive_features: isOwnerOrAdmin ? row.distinctive_features : 'Verified privately upon match',
    private_verification_notes: isOwnerOrAdmin ? row.private_verification_notes : undefined,
    reward_info: row.reward_info,
    structured_profile: parseJsonSafe(row.structured_profile, null),
    status: row.status,
    is_demo: Boolean(row.is_demo),
    is_flagged: Boolean(row.is_flagged),
    created_at: row.created_at,
  };
}

export async function createLostItem(req, res, next) {
  try {
    const db = getDb();
    const data = req.validated;
    const imagePath = req.file ? `/uploads/${req.file.filename}` : null;

    const result = db
      .prepare(
        `INSERT INTO lost_items (
          user_id, item_name, category, description, lost_datetime, last_known_location,
          image_path, distinctive_features, private_verification_notes, reward_info, status, is_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'analyzing', 0)`
      )
      .run(
        req.user.id,
        sanitizeText(data.item_name, 140),
        data.category,
        sanitizeText(data.description, 2000),
        sanitizeText(data.lost_datetime, 80),
        sanitizeText(data.last_known_location, 200),
        imagePath,
        sanitizeOptionalText(data.distinctive_features, 1000),
        sanitizeOptionalText(data.private_verification_notes, 1000),
        sanitizeOptionalText(data.reward_info, 250)
      );

    const itemId = Number(result.lastInsertRowid);
    const workflow = await orchestrateItemReportWorkflow({
      itemType: 'lost',
      itemId,
      isDemo: false,
    });

    // If not matched yet, set status back to open
    db.prepare("UPDATE lost_items SET status = 'open' WHERE id = ? AND status = 'analyzing'").run(itemId);
    const created = db.prepare('SELECT * FROM lost_items WHERE id = ?').get(itemId);
    broadcastRealtimeEvent('item_reported', {
      item_type: 'lost',
      item_id: itemId,
      item_name: created.item_name,
      category: created.category,
      location: created.last_known_location,
    });

    res.status(201).json({
      item: formatLostItem(created, req.user),
      workflow,
    });
  } catch (err) {
    next(err);
  }
}

export async function createFoundItem(req, res, next) {
  try {
    const db = getDb();
    const data = req.validated;
    const imagePath = req.file ? `/uploads/${req.file.filename}` : null;

    const result = db
      .prepare(
        `INSERT INTO found_items (
          user_id, item_name, category, description, found_datetime, found_location,
          image_path, distinctive_characteristics, private_identifying_details, status, is_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'analyzing', 0)`
      )
      .run(
        req.user.id,
        sanitizeText(data.item_name, 140),
        data.category,
        sanitizeText(data.description, 2000),
        sanitizeText(data.found_datetime, 80),
        sanitizeText(data.found_location, 200),
        imagePath,
        sanitizeOptionalText(data.distinctive_characteristics, 1000),
        sanitizeOptionalText(data.private_identifying_details, 1000)
      );

    const itemId = Number(result.lastInsertRowid);
    const workflow = await orchestrateItemReportWorkflow({
      itemType: 'found',
      itemId,
      isDemo: false,
    });

    db.prepare("UPDATE found_items SET status = 'open' WHERE id = ? AND status = 'analyzing'").run(itemId);
    const created = db.prepare('SELECT * FROM found_items WHERE id = ?').get(itemId);
    broadcastRealtimeEvent('item_reported', {
      item_type: 'found',
      item_id: itemId,
      item_name: created.item_name,
      category: created.category,
      location: created.found_location,
    });

    res.status(201).json({
      item: formatPublicFoundItem(created, req.user),
      workflow,
    });
  } catch (err) {
    next(err);
  }
}

export function listLostItems(req, res) {
  const db = getDb();
  const { category, status, mine } = req.query;

  const conditions = [];
  const params = [];

  if (mine === 'true' && req.user) {
    conditions.push('user_id = ?');
    params.push(req.user.id);
  }
  if (category && category !== 'All') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (status && status !== 'All') {
    conditions.push('status = ?');
    params.push(status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db.prepare(`SELECT * FROM lost_items ${where} ORDER BY created_at DESC LIMIT 100`).all(...params);

  res.json({
    items: rows.map((r) => formatLostItem(r, req.user)),
  });
}

export function listFoundItems(req, res) {
  const db = getDb();
  const { category, status, mine } = req.query;

  const conditions = [];
  const params = [];

  if (mine === 'true' && req.user) {
    conditions.push('user_id = ?');
    params.push(req.user.id);
  }
  if (category && category !== 'All') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (status && status !== 'All') {
    conditions.push('status = ?');
    params.push(status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db.prepare(`SELECT * FROM found_items ${where} ORDER BY created_at DESC LIMIT 100`).all(...params);

  res.json({
    items: rows.map((r) => formatPublicFoundItem(r, req.user)),
  });
}

export function getPublicShowcase(req, res) {
  const db = getDb();

  const lostCount = db.prepare('SELECT COUNT(*) as c FROM lost_items').get().c;
  const foundCount = db.prepare('SELECT COUNT(*) as c FROM found_items').get().c;
  const matchesCount = db.prepare('SELECT COUNT(*) as c FROM potential_matches WHERE overall_score >= 50').get().c;
  const recoveredCount = db.prepare("SELECT COUNT(*) as c FROM recovery_records WHERE status = 'recovered'").get().c;
  const activeReports = db
    .prepare("SELECT COUNT(*) as c FROM lost_items WHERE status IN ('open', 'matched', 'verification_pending')")
    .get().c;

  const recentRecovered = db
    .prepare(
      `SELECT rr.id, rr.handover_location, rr.recovered_at, rr.is_demo,
              li.item_name, li.category, li.last_known_location, li.image_path,
              pm.overall_score, pm.confidence_level
       FROM recovery_records rr
       JOIN lost_items li ON li.id = rr.lost_item_id
       JOIN potential_matches pm ON pm.id = rr.match_id
       WHERE rr.status = 'recovered'
       ORDER BY rr.recovered_at DESC
       LIMIT 6`
    )
    .all();

  res.json({
    stats: {
      recovered_items: recoveredCount,
      successful_matches: matchesCount,
      active_reports: activeReports,
      total_reports: lostCount + foundCount,
    },
    recent_recovered: recentRecovered,
  });
}

export function getItemDetail(req, res) {
  const db = getDb();
  const { type, id } = req.params;
  if (type !== 'lost' && type !== 'found') {
    return res.status(400).json({ error: 'Invalid item type' });
  }

  const table = type === 'lost' ? 'lost_items' : 'found_items';
  const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(Number(id));
  if (!row) return res.status(404).json({ error: 'Item not found' });

  const imgAnalysis = db
    .prepare('SELECT * FROM image_analysis WHERE item_type = ? AND item_id = ?')
    .get(type, row.id);

  res.json({
    item: type === 'lost' ? formatLostItem(row, req.user) : formatPublicFoundItem(row, req.user),
    image_analysis: imgAnalysis
      ? {
          ...imgAnalysis,
          distinctive_features: parseJsonSafe(imgAnalysis.distinctive_features, []),
          raw_json: parseJsonSafe(imgAnalysis.raw_json, {}),
        }
      : null,
  });
}
