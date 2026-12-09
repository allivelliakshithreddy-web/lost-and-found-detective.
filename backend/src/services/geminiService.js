import { GoogleGenAI, Type } from '@google/genai';
import fs from 'fs';
import path from 'path';
import { env } from '../config/env.js';

let cachedClient = null;

export function isGeminiConfigured() {
  return Boolean(env.geminiApiKey && env.geminiApiKey.length > 10 && !env.geminiApiKey.includes('your_'));
}

function getGeminiClient() {
  if (!isGeminiConfigured()) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }
  return cachedClient;
}

const MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

export async function analyzeImageWithGemini(absoluteImagePath, contextHint = '') {
  const client = getGeminiClient();
  if (!client || !absoluteImagePath || !fs.existsSync(absoluteImagePath)) {
    return null;
  }

  const ext = path.extname(absoluteImagePath).toLowerCase();
  const mimeType = MIME_BY_EXT[ext];
  // Gemini Vision inlineData supports raster images (PNG/JPEG/WEBP/GIF), not SVG
  if (!mimeType) {
    return null;
  }

  try {
    const fileBytes = fs.readFileSync(absoluteImagePath);
    const base64Data = fileBytes.toString('base64');

    const response = await client.models.generateContent({
      model: env.geminiModel,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: `You are an expert Campus Lost & Found Image Intelligence AI. Analyze this item photograph carefully and return strictly structured JSON. Context hint (do not hallucinate details not visible): ${contextHint || 'None provided'}.`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            object_type: { type: Type.STRING },
            main_color: { type: Type.STRING },
            brand: { type: Type.STRING },
            model_or_identifiers: { type: Type.STRING },
            shape_and_material: { type: Type.STRING },
            distinctive_features: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            observations: { type: Type.STRING },
          },
          required: [
            'object_type',
            'main_color',
            'brand',
            'model_or_identifiers',
            'shape_and_material',
            'distinctive_features',
            'observations',
          ],
        },
      },
    });

    const text = response?.text;
    if (!text) return null;
    const parsed = JSON.parse(text);
    return {
      ...parsed,
      analysis_mode: 'gemini_vision',
    };
  } catch (err) {
    console.warn('[Gemini Vision] Falling back to metadata mode:', err.message);
    return null;
  }
}

export async function generateStructuredJsonWithGemini(promptText, schema) {
  const client = getGeminiClient();
  if (!client) return null;

  try {
    const response = await client.models.generateContent({
      model: env.geminiModel,
      contents: promptText,
      config: {
        responseMimeType: 'application/json',
        responseSchema: schema,
      },
    });
    if (!response?.text) return null;
    return JSON.parse(response.text);
  } catch (err) {
    console.warn('[Gemini Text] Falling back to deterministic engine:', err.message);
    return null;
  }
}

export { Type as GeminiType };
