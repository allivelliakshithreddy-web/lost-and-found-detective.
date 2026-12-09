/**
 * Basic XSS/HTML input sanitization for text fields stored in SQLite.
 */
export function sanitizeText(value, maxLen = 2000) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[<>]/g, (ch) => (ch === '<' ? '&lt;' : '&gt;'))
    .replace(/\0/g, '')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeOptionalText(value, maxLen = 2000) {
  if (value === undefined || value === null) return null;
  const cleaned = sanitizeText(String(value), maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

export function parseJsonSafe(raw, fallback = null) {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
