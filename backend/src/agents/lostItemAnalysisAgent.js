import { getDb } from '../database/db.js';
import { GeminiType, generateStructuredJsonWithGemini } from '../services/geminiService.js';
import { extractAttributesFromText } from '../utils/scoring.js';

/**
 * AGENT 2: LOST ITEM ANALYSIS AGENT
 * Extracts keywords, temporal/spatial context, and creates a structured lost-item profile.
 */
export async function runLostItemAnalysisAgent({ item, imageAnalysis }) {
  const db = getDb();
  const fullText = [
    item.item_name,
    item.category,
    item.description,
    item.distinctive_features || '',
    imageAnalysis?.object_type || '',
    imageAnalysis?.main_color || '',
    imageAnalysis?.brand || '',
    (imageAnalysis?.distinctive_features || []).join(' '),
  ].join(' ');

  let profile = null;
  const geminiResult = await generateStructuredJsonWithGemini(
    `Analyze this campus lost-item report and extract a structured matching profile.
Item Name: ${item.item_name}
Category: ${item.category}
Description: ${item.description}
Last Known Location: ${item.last_known_location}
Lost Date/Time: ${item.lost_datetime}
Distinctive Features: ${item.distinctive_features || 'None'}
Visual Summary: ${JSON.stringify(imageAnalysis || {})}`,
    {
      type: GeminiType.OBJECT,
      properties: {
        keywords: { type: GeminiType.ARRAY, items: { type: GeminiType.STRING } },
        primary_color: { type: GeminiType.STRING },
        probable_brand: { type: GeminiType.STRING },
        location_zone: { type: GeminiType.STRING },
        temporal_window: { type: GeminiType.STRING },
        key_identifiers: { type: GeminiType.ARRAY, items: { type: GeminiType.STRING } },
        summary: { type: GeminiType.STRING },
      },
      required: ['keywords', 'primary_color', 'probable_brand', 'location_zone', 'temporal_window', 'key_identifiers', 'summary'],
    }
  );

  if (geminiResult) {
    profile = { ...geminiResult, analysis_mode: 'gemini_ai' };
  } else {
    const attrs = extractAttributesFromText(fullText);
    profile = {
      keywords: attrs.keywords,
      primary_color: imageAnalysis?.main_color !== 'unspecified' ? imageAnalysis?.main_color : attrs.colors[0] || 'unspecified',
      probable_brand: imageAnalysis?.brand !== 'Unidentified' ? imageAnalysis?.brand : attrs.brands[0] || 'Unidentified',
      location_zone: item.last_known_location,
      temporal_window: item.lost_datetime,
      key_identifiers: (item.distinctive_features || '')
        .split(/[,.;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5),
      summary: `${item.item_name} (${item.category}) last seen near ${item.last_known_location} around ${item.lost_datetime}.`,
      analysis_mode: 'fallback_metadata',
    };
  }

  db.prepare(`UPDATE lost_items SET structured_profile = ?, updated_at = datetime('now') WHERE id = ?`).run(
    JSON.stringify(profile),
    item.id
  );

  return profile;
}
