const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'is', 'was', 'were', 'it', 'its', 'my', 'near', 'around', 'found',
  'lost', 'item', 'left', 'inside', 'outside', 'has', 'have', 'had', 'this', 'that',
  'very', 'some', 'one', 'two', 'there', 'here',
]);

export function tokenize(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

export function jaccardSimilarity(tokensA, tokensB) {
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  if (setA.size === 0 && setB.size === 0) return 0;
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

const KNOWN_COLORS = [
  'black', 'white', 'silver', 'gray', 'grey', 'blue', 'navy', 'red', 'crimson',
  'green', 'olive', 'yellow', 'gold', 'orange', 'purple', 'violet', 'pink', 'brown',
  'tan', 'beige', 'transparent', 'clear', 'matte', 'charcoal',
];

const KNOWN_BRANDS = [
  'apple', 'airpods', 'iphone', 'macbook', 'ipad', 'samsung', 'sony', 'bose', 'jbl',
  'nike', 'adidas', 'jansport', 'herschel', 'fjallraven', 'north face', 'dell', 'hp',
  'lenovo', 'logitech', 'anker', 'hydroflask', 'yeti', 'casio', 'ti-84', 'canon',
  'ray-ban', 'fossil', 'ridge', 'bellroy', 'campus', 'university',
];

const KNOWN_MATERIALS = [
  'leather', 'plastic', 'metal', 'aluminum', 'canvas', 'nylon', 'polyester', 'fabric',
  'silicone', 'glass', 'pvc', 'cardstock', 'paper', 'stainless steel', 'rubber',
];

export function extractAttributesFromText(text) {
  const lower = (text || '').toLowerCase();
  // Order matched colors by first appearance in text (so item title/primary color wins over secondary accents)
  const colorMatches = KNOWN_COLORS.map((c) => {
    const match = lower.match(new RegExp(`\\b${c}\\b`, 'i'));
    return match ? { color: c, index: match.index ?? 9999 } : null;
  })
    .filter(Boolean)
    .sort((a, b) => a.index - b.index);
  const colors = colorMatches.map((m) => m.color);
  const brands = KNOWN_BRANDS.filter((b) => lower.includes(b));
  const materials = KNOWN_MATERIALS.filter((m) => lower.includes(m));
  const keywords = Array.from(new Set(tokenize(text))).slice(0, 20);

  return {
    colors,
    brands,
    materials,
    keywords,
  };
}

const CAMPUS_ZONES = [
  { zone: 'library', terms: ['library', 'reading room', 'study hall', 'archive', 'stacks', 'floor'] },
  { zone: 'engineering', terms: ['engineering', 'cs', 'computer science', 'lab', 'maker', 'robotics', 'ece', 'hall'] },
  { zone: 'student_union', terms: ['union', 'cafeteria', 'food court', 'dining', 'commons', 'lounge', 'coffee', 'cafe'] },
  { zone: 'athletics', terms: ['gym', 'recreation', 'stadium', 'field', 'court', 'locker', 'pool', 'fitness'] },
  { zone: 'science', terms: ['science', 'chemistry', 'physics', 'biology', 'auditorium', 'lecture'] },
  { zone: 'dorm', terms: ['dorm', 'residence', 'hostel', 'quad', 'courtyard', 'parking', 'shuttle', 'bus'] },
];

export function computeLocationProximityScore(locA, locB) {
  const a = (locA || '').toLowerCase();
  const b = (locB || '').toLowerCase();
  if (!a || !b) return 40;
  if (a === b) return 100;

  const tokensA = tokenize(a);
  const tokensB = tokenize(b);
  const overlap = jaccardSimilarity(tokensA, tokensB);

  const zonesA = CAMPUS_ZONES.filter((z) => z.terms.some((t) => a.includes(t))).map((z) => z.zone);
  const zonesB = CAMPUS_ZONES.filter((z) => z.terms.some((t) => b.includes(t))).map((z) => z.zone);
  const sameZone = zonesA.some((z) => zonesB.includes(z));

  let score = overlap * 80;
  if (sameZone) score = Math.max(score, 78) + overlap * 20;
  if (overlap > 0.4) score = Math.max(score, 85);

  return Math.min(100, Math.round(Math.max(20, score)));
}

export function computeTimeProximityScore(lostIso, foundIso) {
  const tLost = Date.parse(lostIso);
  const tFound = Date.parse(foundIso);
  if (Number.isNaN(tLost) || Number.isNaN(tFound)) return 55;

  const diffHours = (tFound - tLost) / (1000 * 60 * 60);

  // Found before lost is unlikely (unless clock/date mistake) -> penalize
  if (diffHours < -24) return 15;
  if (diffHours < 0) return 45;
  if (diffHours <= 6) return 98;
  if (diffHours <= 24) return 90;
  if (diffHours <= 72) return 78;
  if (diffHours <= 168) return 62;
  if (diffHours <= 720) return 45;
  return 25;
}

const RELATED_CATEGORIES = {
  Electronics: ['Accessories'],
  Accessories: ['Electronics', 'Bags', 'Clothing'],
  'Wallets and Money': ['Identity Cards', 'Bags', 'Accessories'],
  'Identity Cards': ['Wallets and Money', 'Accessories'],
  Bags: ['Accessories', 'Clothing', 'Books and Stationery'],
  Clothing: ['Accessories', 'Bags'],
  'Books and Stationery': ['Bags', 'Other'],
  Other: ['Accessories', 'Books and Stationery'],
};

export function computeCategoryScore(catA, catB) {
  if (!catA || !catB) return 40;
  if (catA === catB) return 100;
  if (RELATED_CATEGORIES[catA]?.includes(catB)) return 55;
  return 15;
}

export function classifyConfidence(overallScore) {
  if (overallScore >= 90) return 'Very Strong Match';
  if (overallScore >= 75) return 'Strong Match';
  if (overallScore >= 50) return 'Possible Match';
  return 'Weak Match';
}
