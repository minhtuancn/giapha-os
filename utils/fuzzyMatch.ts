/**
 * Vietnamese-aware fuzzy matching for duplicate-person detection.
 *
 * Combines:
 *  - Levenshtein distance (normalized) for name similarity
 *  - Vietnamese phonetic key (metaphone-like) for tên gọi gần giống âm
 *  - Birth year + gender comparison
 *
 * Threshold for "duplicate candidate" is configurable (default 0.85).
 */

/** Normalize Vietnamese text: lowercase, strip diacritics, trim. */
export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Levenshtein edit distance. */
export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array(n + 1);
  const curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost,
      );
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return curr[n];
}

/**
 * Vietnamese phonetic key.
 * Approximate a metaphone for Vietnamese:
 *  - d ↔ đ (both -> 'd')
 *  - Remove tone marks (handled by normalize)
 *  - Map 'gi', 'g' -> 'g'; 'nh' -> 'n'; 'ng' -> 'ng'; 'ph' -> 'f'; 'th' -> 't'; 'tr' -> 'c'
 *  - Collapse double consonants
 */
export function vietnameseMetaphone(s: string): string {
  let t = normalizeName(s);
  t = t.replace(/đ/g, "d");
  t = t.replace(/gi/g, "g");
  t = t.replace(/nh/g, "n");
  t = t.replace(/ph/g, "f");
  t = t.replace(/th/g, "t");
  t = t.replace(/tr/g, "c");
  t = t.replace(/ch/g, "c");
  t = t.replace(/kh/g, "k");
  t = t.replace(/qu/g, "k");
  t = t.replace(/gh/g, "g");
  // collapse repeated chars
  t = t.replace(/(.)\1+/g, "$1");
  return t;
}

/** Name similarity 0..1 (Levenshtein-based + phonetic boost). */
export function nameSimilarity(a: string, b: string): { score: number; phoneticMatch: boolean } {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (!na || !nb) return { score: 0, phoneticMatch: false };

  const phoneticMatch = vietnameseMetaphone(na) === vietnameseMetaphone(nb);

  const dist = levenshtein(na, nb);
  const maxLen = Math.max(na.length, nb.length);
  let score = 1 - dist / maxLen; // 0..1

  if (phoneticMatch) score = Math.min(1, score + 0.3);

  return { score: Math.max(0, score), phoneticMatch };
}

/** Compare two persons. */
export interface PersonLite {
  id: string;
  full_name: string;
  birth_year: number | null;
  gender: string | null;
}

export interface DuplicateCandidate {
  a: PersonLite;
  b: PersonLite;
  score: number;
  reasons: string[];
}

export function calculateSimilarity(p1: PersonLite, p2: PersonLite): DuplicateCandidate {
  const reasons: string[] = [];

  // Name
  const { score: nameSim, phoneticMatch } = nameSimilarity(p1.full_name, p2.full_name);
  reasons.push(`name ${(nameSim * 100).toFixed(0)}%${phoneticMatch ? " (phonetic)" : ""}`);

  // Birth year
  let yearSim = 0;
  if (p1.birth_year == null && p2.birth_year == null) {
    yearSim = 0.5; // unknown but not conflicting
    reasons.push("birth_year unknown");
  } else if (p1.birth_year === p2.birth_year) {
    yearSim = 1;
    reasons.push("same birth_year");
  } else if (
    p1.birth_year != null &&
    p2.birth_year != null &&
    Math.abs(p1.birth_year - p2.birth_year) <= 2
  ) {
    yearSim = 0.5;
    reasons.push(`near birth_year (${p1.birth_year} vs ${p2.birth_year})`);
  } else {
    yearSim = 0;
    reasons.push(`diff birth_year (${p1.birth_year ?? "?"} vs ${p2.birth_year ?? "?"})`);
  }

  // Gender
  let genderSim = 0.5;
  if (p1.gender == null || p2.gender == null) {
    genderSim = 0.5;
    reasons.push("gender unknown");
  } else if (p1.gender === p2.gender) {
    genderSim = 1;
    reasons.push("same gender");
  } else {
    genderSim = 0;
    reasons.push(`diff gender (${p1.gender} vs ${p2.gender})`);
  }

  const score = 0.6 * nameSim + 0.25 * yearSim + 0.15 * genderSim;

  return { a: p1, b: p2, score: Math.round(score * 100) / 100, reasons };
}

/**
 * Find duplicate candidates among a list of persons.
 * O(n²) pairwise; returns pairs with score >= threshold, two records alike in
 * everything first: those are the likeliest to be one person entered twice.
 */
export function findDuplicates(
  persons: PersonLite[],
  threshold = 0.85,
  cap = 500,
): DuplicateCandidate[] {
  const list = persons.slice(0, cap);
  const results: DuplicateCandidate[] = [];

  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const cand = calculateSimilarity(list[i], list[j]);
      if (cand.score >= threshold) {
        results.push(cand);
      }
    }
  }

  return results.sort((a, b) => b.score - a.score);
}
