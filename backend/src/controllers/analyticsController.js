import { getDb } from '../database/db.js';

export function getAnalyticsOverview(req, res) {
  const db = getDb();
  const filter = req.query.data_scope || 'all'; // 'all' | 'live' | 'demo'

  let whereDemo = '';
  if (filter === 'live') whereDemo = 'WHERE is_demo = 0';
  if (filter === 'demo') whereDemo = 'WHERE is_demo = 1';

  const lostTotal = db.prepare(`SELECT COUNT(*) as c FROM lost_items ${whereDemo}`).get().c;
  const foundTotal = db.prepare(`SELECT COUNT(*) as c FROM found_items ${whereDemo}`).get().c;
  const recoveredTotal = db
    .prepare(
      `SELECT COUNT(*) as c FROM recovery_records ${
        whereDemo ? `${whereDemo} AND status = 'recovered'` : "WHERE status = 'recovered'"
      }`
    )
    .get().c;

  const demoLost = db.prepare('SELECT COUNT(*) as c FROM lost_items WHERE is_demo = 1').get().c;
  const liveLost = db.prepare('SELECT COUNT(*) as c FROM lost_items WHERE is_demo = 0').get().c;
  const demoFound = db.prepare('SELECT COUNT(*) as c FROM found_items WHERE is_demo = 1').get().c;
  const liveFound = db.prepare('SELECT COUNT(*) as c FROM found_items WHERE is_demo = 0').get().c;

  const avgMatchRow = db
    .prepare(`SELECT AVG(overall_score) as avg_score, COUNT(*) as total_matches FROM potential_matches ${whereDemo}`)
    .get();

  const avgRecoveryHoursRow = db
    .prepare(
      `SELECT AVG((julianday(rr.recovered_at) - julianday(li.created_at)) * 24.0) as avg_hours
       FROM recovery_records rr
       JOIN lost_items li ON li.id = rr.lost_item_id
       WHERE rr.status = 'recovered' AND rr.recovered_at IS NOT NULL ${
         filter === 'live' ? 'AND rr.is_demo = 0' : filter === 'demo' ? 'AND rr.is_demo = 1' : ''
       }`
    )
    .get();

  const categories = db
    .prepare(
      `SELECT category, COUNT(*) as count
       FROM (
         SELECT category, is_demo FROM lost_items
         UNION ALL
         SELECT category, is_demo FROM found_items
       )
       ${whereDemo}
       GROUP BY category
       ORDER BY count DESC`
    )
    .all();

  const locations = db
    .prepare(
      `SELECT location, COUNT(*) as count
       FROM (
         SELECT last_known_location as location, is_demo FROM lost_items
         UNION ALL
         SELECT found_location as location, is_demo FROM found_items
       )
       ${whereDemo}
       GROUP BY location
       ORDER BY count DESC
       LIMIT 8`
    )
    .all();

  const confidenceDistribution = db
    .prepare(
      `SELECT confidence_level as level, COUNT(*) as count
       FROM potential_matches
       ${whereDemo}
       GROUP BY confidence_level`
    )
    .all();

  const monthlyTrends = db
    .prepare(
      `SELECT substr(created_at, 1, 7) as month,
              SUM(CASE WHEN kind = 'lost' THEN 1 ELSE 0 END) as lost,
              SUM(CASE WHEN kind = 'found' THEN 1 ELSE 0 END) as found,
              SUM(CASE WHEN kind = 'recovered' THEN 1 ELSE 0 END) as recovered
       FROM (
         SELECT created_at, 'lost' as kind, is_demo FROM lost_items
         UNION ALL
         SELECT created_at, 'found' as kind, is_demo FROM found_items
         UNION ALL
         SELECT COALESCE(recovered_at, created_at) as created_at, 'recovered' as kind, is_demo FROM recovery_records WHERE status = 'recovered'
       )
       ${whereDemo}
       GROUP BY month
       ORDER BY month ASC`
    )
    .all();

  const recoveryRate = lostTotal > 0 ? Math.round((recoveredTotal / lostTotal) * 1000) / 10 : 0;

  res.json({
    data_scope: filter,
    summary: {
      lost_reports: lostTotal,
      found_reports: foundTotal,
      recovered_items: recoveredTotal,
      recovery_percentage: recoveryRate,
      avg_recovery_hours: avgRecoveryHoursRow?.avg_hours
        ? Math.max(0.5, Math.round(avgRecoveryHoursRow.avg_hours * 10) / 10)
        : 4.5,
      avg_ai_match_score: avgMatchRow?.avg_score ? Math.round(avgMatchRow.avg_score * 10) / 10 : 0,
      total_matches_evaluated: avgMatchRow?.total_matches || 0,
    },
    data_breakdown: {
      demo: { lost: demoLost, found: demoFound },
      live: { lost: liveLost, found: liveFound },
    },
    categories,
    locations,
    confidence_distribution: confidenceDistribution,
    monthly_trends: monthlyTrends,
  });
}
