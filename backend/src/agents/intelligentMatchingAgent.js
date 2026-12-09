import { getDb, getMatchingWeights } from '../database/db.js';
import {
  classifyConfidence,
  computeCategoryScore,
  computeLocationProximityScore,
  computeTimeProximityScore,
  jaccardSimilarity,
  tokenize,
} from '../utils/scoring.js';
import { parseJsonSafe } from '../utils/sanitize.js';

function computeVisualAttributeScore(imgA, imgB, lostItem, foundItem) {
  const typeTokensA = tokenize(`${imgA?.object_type || ''} ${lostItem.item_name}`);
  const typeTokensB = tokenize(`${imgB?.object_type || ''} ${foundItem.item_name}`);
  const typeSim = jaccardSimilarity(typeTokensA, typeTokensB);

  const colorA = (imgA?.main_color || '').toLowerCase();
  const colorB = (imgB?.main_color || '').toLowerCase();
  let colorScore = 50;
  if (colorA && colorB && colorA !== 'unspecified' && colorB !== 'unspecified') {
    colorScore = colorA === colorB || colorA.includes(colorB) || colorB.includes(colorA) ? 100 : 15;
  }

  const brandA = (imgA?.brand || '').toLowerCase();
  const brandB = (imgB?.brand || '').toLowerCase();
  let brandScore = 55;
  if (brandA && brandB && brandA !== 'unidentified' && brandB !== 'unidentified') {
    brandScore = brandA === brandB ? 100 : 20;
  }

  const featA = tokenize((imgA?.distinctive_features || []).join(' ') + ' ' + (imgA?.shape_and_material || ''));
  const featB = tokenize((imgB?.distinctive_features || []).join(' ') + ' ' + (imgB?.shape_and_material || ''));
  const featSim = jaccardSimilarity(featA, featB);

  const raw = typeSim * 40 + (colorScore / 100) * 25 + (brandScore / 100) * 20 + featSim * 15;
  return Math.min(100, Math.round(Math.max(10, raw)));
}

function computeDescriptionScore(lostItem, foundItem, lostProfile, foundProfile) {
  const tokensA = tokenize(
    `${lostItem.item_name} ${lostItem.description} ${lostItem.distinctive_features || ''} ${(lostProfile?.keywords || []).join(' ')}`
  );
  const tokensB = tokenize(
    `${foundItem.item_name} ${foundItem.description} ${foundItem.distinctive_characteristics || ''} ${(foundProfile?.keywords || []).join(' ')}`
  );
  const overlap = jaccardSimilarity(tokensA, tokensB);
  // Scale Jaccard cleanly so natural human phrasing differences still rank meaningfully
  const scaled = Math.min(100, Math.round(overlap * 185));
  return Math.max(12, scaled);
}

function comparePair(lostItem, foundItem, lostImg, foundImg, weights) {
  const lostProfile = parseJsonSafe(lostItem.structured_profile, {});
  const foundProfile = parseJsonSafe(foundItem.structured_profile, {});

  const imageScore = computeVisualAttributeScore(lostImg, foundImg, lostItem, foundItem);
  const descriptionScore = computeDescriptionScore(lostItem, foundItem, lostProfile, foundProfile);
  const categoryScore = computeCategoryScore(lostItem.category, foundItem.category);
  const locationScore = computeLocationProximityScore(lostItem.last_known_location, foundItem.found_location);
  const timeScore = computeTimeProximityScore(lostItem.lost_datetime, foundItem.found_datetime);

  const overallRaw =
    imageScore * weights.image +
    descriptionScore * weights.description +
    categoryScore * weights.category +
    locationScore * weights.location +
    timeScore * weights.time;

  const overallScore = Math.min(100, Math.round(overallRaw * 10) / 10);
  const confidenceLevel = classifyConfidence(overallScore);

  const matchingChars = [];
  const differences = [];

  if (categoryScore === 100) {
    matchingChars.push(`Exact category match (${lostItem.category})`);
  } else if (categoryScore >= 50) {
    matchingChars.push(`Related categories (${lostItem.category} / ${foundItem.category})`);
  } else {
    differences.push(`Category mismatch (${lostItem.category} vs ${foundItem.category})`);
  }

  if (lostImg?.main_color && foundImg?.main_color && lostImg.main_color !== 'unspecified' && foundImg.main_color !== 'unspecified') {
    if (lostImg.main_color.toLowerCase() === foundImg.main_color.toLowerCase()) {
      matchingChars.push(`Matching primary color (${lostImg.main_color})`);
    } else {
      differences.push(`Color difference (${lostImg.main_color} vs ${foundImg.main_color})`);
    }
  }

  if (lostImg?.brand && foundImg?.brand && lostImg.brand !== 'Unidentified' && foundImg.brand !== 'Unidentified') {
    if (lostImg.brand.toLowerCase() === foundImg.brand.toLowerCase()) {
      matchingChars.push(`Identical brand (${lostImg.brand})`);
    } else {
      differences.push(`Brand difference (${lostImg.brand} vs ${foundImg.brand})`);
    }
  }

  if (locationScore >= 75) {
    matchingChars.push(`High campus location proximity (${lostItem.last_known_location} ↔ ${foundItem.found_location})`);
  } else if (locationScore < 50) {
    differences.push(`Different campus areas (${lostItem.last_known_location} vs ${foundItem.found_location})`);
  }

  if (timeScore >= 75) {
    matchingChars.push('Consistent lost-to-found timeline');
  } else if (timeScore < 50) {
    differences.push('Timeline gap or chronology discrepancy');
  }

  const sharedTerms = Array.from(
    new Set(
      tokenize(`${lostItem.item_name} ${lostItem.description}`).filter((t) =>
        tokenize(`${foundItem.item_name} ${foundItem.description}`).includes(t)
      )
    )
  ).slice(0, 6);
  if (sharedTerms.length > 0) {
    matchingChars.push(`Shared descriptors: ${sharedTerms.join(', ')}`);
  }

  if (differences.length === 0) {
    differences.push('No major contradictions detected; private ownership verification still required.');
  }

  const explanation = `Weighted confidence ${overallScore}% (${confidenceLevel}) computed using Image (${Math.round(
    weights.image * 100
  )}%: ${imageScore}%), Description (${Math.round(weights.description * 100)}%: ${descriptionScore}%), Category (${Math.round(
    weights.category * 100
  )}%: ${categoryScore}%), Location (${Math.round(weights.location * 100)}%: ${locationScore}%), and Time (${Math.round(
    weights.time * 100
  )}%: ${timeScore}%). Candidate ranking only — requires ownership verification before recovery.`;

  return {
    overall_score: overallScore,
    image_score: imageScore,
    description_score: descriptionScore,
    category_score: categoryScore,
    location_score: locationScore,
    time_score: timeScore,
    weights_used: weights,
    confidence_level: confidenceLevel,
    matching_characteristics: matchingChars,
    differences,
    explanation,
  };
}

/**
 * AGENT 4: INTELLIGENT MATCHING AGENT
 * Compares a newly reported lost or found item against active counterparts and ranks candidates.
 */
export async function runIntelligentMatchingAgent({ triggerItemType, triggerItemId }) {
  const db = getDb();
  const weights = getMatchingWeights();

  const loadImageMap = (type) => {
    const rows = db.prepare('SELECT * FROM image_analysis WHERE item_type = ?').all(type);
    const map = new Map();
    for (const row of rows) {
      map.set(row.item_id, {
        ...row,
        distinctive_features: parseJsonSafe(row.distinctive_features, []),
      });
    }
    return map;
  };

  const lostImgMap = loadImageMap('lost');
  const foundImgMap = loadImageMap('found');
  const candidates = [];

  if (triggerItemType === 'lost') {
    const lostItem = db.prepare('SELECT * FROM lost_items WHERE id = ?').get(triggerItemId);
    if (!lostItem) return [];
    const lostImg = lostImgMap.get(lostItem.id) || null;

    const foundItems = db
      .prepare("SELECT * FROM found_items WHERE status NOT IN ('recovered', 'closed', 'flagged') AND user_id != ?")
      .all(lostItem.user_id);

    for (const foundItem of foundItems) {
      const foundImg = foundImgMap.get(foundItem.id) || null;
      const scoreData = comparePair(lostItem, foundItem, lostImg, foundImg, weights);
      if (scoreData.overall_score >= 40) {
        candidates.push({ lostItem, foundItem, scoreData });
      }
    }
  } else {
    const foundItem = db.prepare('SELECT * FROM found_items WHERE id = ?').get(triggerItemId);
    if (!foundItem) return [];
    const foundImg = foundImgMap.get(foundItem.id) || null;

    const lostItems = db
      .prepare("SELECT * FROM lost_items WHERE status NOT IN ('recovered', 'closed', 'flagged') AND user_id != ?")
      .all(foundItem.user_id);

    for (const lostItem of lostItems) {
      const lostImg = lostImgMap.get(lostItem.id) || null;
      const scoreData = comparePair(lostItem, foundItem, lostImg, foundImg, weights);
      if (scoreData.overall_score >= 40) {
        candidates.push({ lostItem, foundItem, scoreData });
      }
    }
  }

  // Sort highest confidence first
  candidates.sort((a, b) => b.scoreData.overall_score - a.scoreData.overall_score);

  const savedMatches = [];
  for (const { lostItem, foundItem, scoreData } of candidates.slice(0, 8)) {
    const isDemo = lostItem.is_demo && foundItem.is_demo ? 1 : 0;
    const existing = db
      .prepare('SELECT id, status FROM potential_matches WHERE lost_item_id = ? AND found_item_id = ?')
      .get(lostItem.id, foundItem.id);

    let matchId;
    if (existing) {
      matchId = existing.id;
      db.prepare(
        `UPDATE potential_matches
         SET overall_score = ?, image_score = ?, description_score = ?, category_score = ?,
             location_score = ?, time_score = ?, weights_used = ?, confidence_level = ?,
             matching_characteristics = ?, differences = ?, explanation = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        scoreData.overall_score,
        scoreData.image_score,
        scoreData.description_score,
        scoreData.category_score,
        scoreData.location_score,
        scoreData.time_score,
        JSON.stringify(scoreData.weights_used),
        scoreData.confidence_level,
        JSON.stringify(scoreData.matching_characteristics),
        JSON.stringify(scoreData.differences),
        scoreData.explanation,
        existing.id
      );
    } else {
      const res = db
        .prepare(
          `INSERT INTO potential_matches (
            lost_item_id, found_item_id, overall_score, image_score, description_score,
            category_score, location_score, time_score, weights_used, confidence_level,
            matching_characteristics, differences, explanation, status, is_demo
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
        )
        .run(
          lostItem.id,
          foundItem.id,
          scoreData.overall_score,
          scoreData.image_score,
          scoreData.description_score,
          scoreData.category_score,
          scoreData.location_score,
          scoreData.time_score,
          JSON.stringify(scoreData.weights_used),
          scoreData.confidence_level,
          JSON.stringify(scoreData.matching_characteristics),
          JSON.stringify(scoreData.differences),
          scoreData.explanation,
          isDemo
        );
      matchId = Number(res.lastInsertRowid);
    }

    if (scoreData.overall_score >= 50) {
      db.prepare("UPDATE lost_items SET status = 'matched', updated_at = datetime('now') WHERE id = ? AND status IN ('open', 'analyzing')").run(
        lostItem.id
      );
      db.prepare("UPDATE found_items SET status = 'matched', updated_at = datetime('now') WHERE id = ? AND status IN ('open', 'analyzing')").run(
        foundItem.id
      );
    }

    savedMatches.push({
      id: matchId,
      lost_item_id: lostItem.id,
      found_item_id: foundItem.id,
      lost_user_id: lostItem.user_id,
      found_user_id: foundItem.user_id,
      lost_item_name: lostItem.item_name,
      found_item_name: foundItem.item_name,
      ...scoreData,
    });
  }

  return savedMatches;
}
