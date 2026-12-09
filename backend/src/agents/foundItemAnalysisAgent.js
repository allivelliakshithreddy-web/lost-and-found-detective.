import { getDb } from '../database/db.js';
import { GeminiType, generateStructuredJsonWithGemini } from '../services/geminiService.js';
import { extractAttributesFromText } from '../utils/scoring.js';

/**
 * AGENT 3: FOUND ITEM ANALYSIS AGENT
 * Extracts identifying characteristics & prepares structured found-item profile for matching
 * while safeguarding private verification details.
 */
export async function runFoundItemAnalysisAgent({ item, imageAnalysis }) {
  const db = getDb();
  const fullText = [
    item.item_name,
    item.category,
    item.description,
    item.distinctive_characteristics || '',
    imageAnalysis?.object_type || '',
    imageAnalysis?.main_color || '',
    imageAnalysis?.brand || '',
    (imageAnalysis?.distinctive_features || []).join(' '),
  ].join(' ');

  let profile = null;
  const geminiResult = await generateStructuredJsonWithGemini(
    `Analyze this campus found-item report and produce a structured matching profile. Do NOT leak private identifying details into public summary.
Item Name: ${item.item_name}
Category: ${item.category}
Description: ${item.description}
Found Location: ${item.found_location}
Found Date/Time: ${item.found_datetime}
Distinctive Characteristics: ${item.distinctive_characteristics || 'None'}
Visual Summary: ${JSON.stringify(imageAnalysis || {})}`,
    {
      type: GeminiType.OBJECT,
      properties: {
        keywords: { type: GeminiType.ARRAY, items: { type: GeminiType.STRING } },
        primary_color: { type: GeminiType.STRING },
        probable_brand: { type: GeminiType.STRING },
        location_zone: { type: GeminiType.STRING },
        temporal_window: { type: GeminiType.STRING },
        public_summary: { type: GeminiType.STRING },
      },
      required: ['keywords', 'primary_color', 'probable_brand', 'location_zone', 'temporal_window', 'public_summary'],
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
      location_zone: item.found_location,
      temporal_window: item.found_datetime,
      public_summary: `${item.item_name} (${item.category}) found near ${item.found_location} on ${item.found_datetime}.`,
      analysis_mode: 'fallback_metadata',
    };
  }

  db.prepare(`UPDATE found_items SET structured_profile = ?, updated_at = datetime('now') WHERE id = ?`).run(
    JSON.stringify(profile),
    item.id
  );

  return profile;
}
