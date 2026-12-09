import path from 'path';
import { env } from '../config/env.js';
import { getDb } from '../database/db.js';
import { analyzeImageWithGemini } from '../services/geminiService.js';
import { extractAttributesFromText } from '../utils/scoring.js';

/**
 * AGENT 1: IMAGE INTELLIGENCE AGENT
 * Analyzes uploaded item photographs via Gemini Vision or clearly labeled metadata fallback.
 */
export async function runImageIntelligenceAgent({ itemType, itemId, item }) {
  const db = getDb();
  const contextText = [
    item.item_name,
    item.category,
    item.description,
    item.distinctive_features || item.distinctive_characteristics || '',
  ].join(' ');

  let analysis = null;

  if (item.image_path) {
    const filename = path.basename(item.image_path);
    const absPath = path.join(env.uploadsDir, filename);
    analysis = await analyzeImageWithGemini(
      absPath,
      `Category: ${item.category}; Item title: ${item.item_name}`
    );
  }

  if (!analysis) {
    const attrs = extractAttributesFromText(contextText);
    const featureList = [];
    if (item.distinctive_features || item.distinctive_characteristics) {
      featureList.push(
        ...(item.distinctive_features || item.distinctive_characteristics)
          .split(/[,.;]+/)
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 4)
      );
    }
    if (attrs.colors.length) featureList.push(`Color cue: ${attrs.colors.join(', ')}`);
    if (attrs.materials.length) featureList.push(`Material cue: ${attrs.materials.join(', ')}`);

    analysis = {
      object_type: item.item_name || item.category,
      main_color: attrs.colors[0] || 'unspecified',
      brand: attrs.brands[0] ? attrs.brands[0].toUpperCase() : 'Unidentified',
      model_or_identifiers: item.image_path
        ? 'Fallback metadata extraction (Gemini Vision API unavailable or non-raster image)'
        : 'No photograph uploaded — metadata-only profile',
      shape_and_material: attrs.materials.join(', ') || `Standard ${item.category.toLowerCase()} form factor`,
      distinctive_features: featureList.length ? featureList : ['Standard campus item profile'],
      observations: item.image_path
        ? 'Image file stored safely. Visual AI skipped because GEMINI_API_KEY is not configured or image format is SVG; structured attributes derived transparently from report metadata.'
        : 'No image attached; visual attributes synthesized from report metadata in fallback mode.',
      analysis_mode: 'fallback_metadata',
    };
  }

  const existing = db
    .prepare('SELECT id FROM image_analysis WHERE item_type = ? AND item_id = ?')
    .get(itemType, itemId);

  if (existing) {
    db.prepare(
      `UPDATE image_analysis
       SET image_path = ?, object_type = ?, main_color = ?, brand = ?, model_or_identifiers = ?,
           shape_and_material = ?, distinctive_features = ?, observations = ?, raw_json = ?,
           analysis_mode = ?, status = 'completed', updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      item.image_path || null,
      analysis.object_type,
      analysis.main_color,
      analysis.brand,
      analysis.model_or_identifiers,
      analysis.shape_and_material,
      JSON.stringify(analysis.distinctive_features || []),
      analysis.observations,
      JSON.stringify(analysis),
      analysis.analysis_mode,
      existing.id
    );
  } else {
    db.prepare(
      `INSERT INTO image_analysis (
        item_type, item_id, image_path, object_type, main_color, brand, model_or_identifiers,
        shape_and_material, distinctive_features, observations, raw_json, analysis_mode, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed')`
    ).run(
      itemType,
      itemId,
      item.image_path || null,
      analysis.object_type,
      analysis.main_color,
      analysis.brand,
      analysis.model_or_identifiers,
      analysis.shape_and_material,
      JSON.stringify(analysis.distinctive_features || []),
      analysis.observations,
      JSON.stringify(analysis),
      analysis.analysis_mode
    );
  }

  return analysis;
}
