import type { Customer, Product, UnitType } from '../types/models';

export const LIMITS = {
  STORE_NAME_MAX: 100,
  OWNER_NAME_MAX: 80,
  PHONE_MAX: 20,
  ADDRESS_MAX: 200,
  UPI_MAX: 80,
  PRODUCT_NAME_MAX: 80,
  CATEGORY_MAX: 40,
  ALIAS_MAX_LEN: 60,
  ALIASES_MAX_COUNT: 10,
  CUSTOMER_NAME_MAX: 80,
  BILL_ITEMS_MAX: 30,
  TRANSCRIPT_MAX: 600,
  NOTE_MAX: 240,
  DESCRIPTION_MAX: 200,
} as const;

export const ALLOWED_UNITS: UnitType[] = ['kg', 'g', 'l', 'ml', 'packet', 'piece', 'dozen'];

export function normalizeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function formatINR(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateShort(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return dateKey;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function sanitizeString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function sanitizeAliases(raw: string | string[]): string[] {
  const list = Array.isArray(raw) ? raw : raw.split(',');
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of list) {
    const clean = item.trim().toLowerCase().slice(0, LIMITS.ALIAS_MAX_LEN);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
      if (result.length >= LIMITS.ALIASES_MAX_COUNT) break;
    }
  }
  return result;
}

const STOP_WORDS_TRANSCRIPT = new Set([
  'kg', 'g', 'gm', 'gram', 'grams', 'kilo', 'kilogram', 'l', 'ltr', 'liter', 'litre', 'ml',
  'packet', 'pkt', 'packets', 'piece', 'pieces', 'pcs', 'dozen', 'box', 'bottle',
  'ane', 'aur', 'and', 'with', 'ne', 'na', 'ni', 'no', 'nu', 'ka', 'ki', 'ke', 'ko', 'se',
  'lai', 'gya', 'gaya', 'gayi', 'gai', 'liya', 'li', 'le', 'laya', 'chhe', 'che', 'hai',
  'udhar', 'baki', 'cash', 'upi', 'online', 'rokda', 'bhai', 'ben', 'behn', 'bahen', 'ji',
  'ma', 'me', 'mein', 'par', 'rupiya', 'rupees', 'rs', 'aapya', 'dene', 'de', 'didhi',
  'एक', 'दो', 'तीन', 'चार', 'पांच', 'किलो', 'ग्राम', 'लीटर', 'पैकेट', 'और', 'ने', 'का', 'की', 'के', 'ली', 'लिया', 'उधार', 'में', 'लिखना',
  'એક', 'બે', 'ત્રણ', 'ચાર', 'પાંચ', 'કિલો', 'ગ્રામ', 'લિટર', 'પેકેટ', 'અને', 'ને', 'નો', 'ની', 'નું', 'લઈ', 'ગયા', 'ગઈ', 'લીધી', 'ઉધાર', 'માં', 'લખો',
]);

function splitWords(text: string): string[] {
  return normalizeText(text)
    .replace(/[.,!?;:"'()[\]{}/\\|-]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function singularizeWord(w: string): string {
  if (w.length <= 3) return w;
  if (w.endsWith('ies') && w.length > 4) return `${w.slice(0, -3)}y`;
  if (w.endsWith('es') && w.length > 4 && /(ch|sh|s|x|z)es$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

function normalizeCandidatePhrase(raw: string): string {
  return splitWords(raw).map(singularizeWord).join(' ');
}

function isWholePhrasePresent(container: string, needle: string): boolean {
  if (!container || !needle) return false;
  const cTokens = splitWords(container).map(singularizeWord);
  const nTokens = splitWords(needle).map(singularizeWord);
  if (nTokens.length === 0 || nTokens.length > cTokens.length) return false;
  for (let i = 0; i <= cTokens.length - nTokens.length; i++) {
    let ok = true;
    for (let j = 0; j < nTokens.length; j++) {
      if (cTokens[i + j] !== nTokens[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

function isTypoSimilar(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  // Avoid loose fuzzy matching on very short words
  if (Math.min(a.length, b.length) < 4) return false;
  // Avoid matching words that differ wildly in length
  if (Math.abs(a.length - b.length) > 2) return false;
  const sim = stringSimilarity(a, b);
  // Require stronger confidence for shorter words
  const minThreshold = Math.max(a.length, b.length) <= 5 ? 0.8 : 0.82;
  return sim >= minThreshold;
}

/**
 * Matches a spoken product name (English/Hindi/Gujarati/alias) against live Firestore products.
 * Uses strict confidence rules so unrelated words (e.g. "gathiya", "kachori") never silently
 * match an existing catalog item. Returns null when unsure or not found.
 */
export function matchProductByName(spokenName: string, products: Product[]): Product | null {
  const query = normalizeText(spokenName);
  if (!query) return null;

  const queryNorm = normalizeCandidatePhrase(query);
  const queryTokens = splitWords(query).map(singularizeWord);
  const queryCompact = query.replace(/\s+/g, '');

  // 1. Exact normalized name or alias match (including Hindi/Gujarati script aliases)
  for (const p of products) {
    if (p.normalizedName === query) return p;
    if (p.aliases.some((a) => normalizeText(a) === query)) return p;
  }

  // 2. Exact match after simple plural normalization (e.g. "biscuits" -> "biscuit")
  if (queryNorm) {
    for (const p of products) {
      if (normalizeCandidatePhrase(p.normalizedName) === queryNorm) return p;
      if (p.aliases.some((a) => normalizeCandidatePhrase(a) === queryNorm)) return p;
    }
  }

  const GENERIC_HEAD_WORDS = new Set(['powder', 'bottle', 'pack', 'packet', 'wash', 'drink', 'mix', 'liquid', 'bar', 'box', 'jar', 'tin', 'oil', 'cream']);

  // 3. Whole-word phrase containment (query words appear as complete words inside product name/alias).
  // Never matches a short alias like "cha" inside an unrelated word like "kachori",
  // and never matches a single modifier word like "potato" against "potato chips".
  let bestPhraseMatch: Product | null = null;
  let bestPhraseScore = 0;

  for (const p of products) {
    const candidates = [p.normalizedName, ...p.aliases.map((a) => normalizeText(a))].filter(Boolean);
    for (const cand of candidates) {
      if (cand.length < 2) continue;
      if (isWholePhrasePresent(cand, query)) {
        const candTokens = splitWords(cand).map(singularizeWord);
        if (queryTokens.length === 1 && candTokens.length > 1) {
          const headWord = candTokens[candTokens.length - 1];
          // Allow single-word match only against the trailing head noun (skip generic words like "powder"/"bottle")
          if (queryTokens[0] !== headWord || (GENERIC_HEAD_WORDS.has(headWord) && headWord !== 'oil')) {
            continue;
          }
        }
        const score = queryTokens.length / Math.max(1, candTokens.length);
        if (score > bestPhraseScore) {
          bestPhraseScore = score;
          bestPhraseMatch = p;
        }
      }
    }
  }
  if (bestPhraseMatch) return bestPhraseMatch;

  // 4. Multi-word query where ALL query tokens exist as whole words in the product's combined terms
  // (e.g. "amul ghee" -> "Amul Cow Ghee", but "gathiya masala" will NOT match "Maggi Masala").
  if (queryTokens.length >= 2) {
    for (const p of products) {
      const productWords = new Set([
        ...splitWords(p.normalizedName).map(singularizeWord),
        ...p.aliases.flatMap((a) => splitWords(a).map(singularizeWord)),
      ]);
      const allPresent = queryTokens.every((t) => productWords.has(t));
      if (allPresent) return p;
    }
  }

  // 5. Strict small-typo match on normalized Latin names/aliases (e.g. "maggie" -> "maggi", "shugar" -> "sugar").
  if (!HAS_INDIC_SCRIPT.test(query) && queryCompact.length >= 4) {
    let bestTypo: Product | null = null;
    let bestTypoSim = 0;

    for (const p of products) {
      const candidates = [p.normalizedName, ...p.aliases.map((a) => normalizeText(a))].filter(
        (c) => c.length >= 4 && !HAS_INDIC_SCRIPT.test(c),
      );
      for (const cand of candidates) {
        const candCompact = cand.replace(/\s+/g, '');
        if (isTypoSimilar(queryCompact, candCompact)) {
          const sim = stringSimilarity(queryCompact, candCompact);
          if (sim > bestTypoSim) {
            bestTypoSim = sim;
            bestTypo = p;
          }
        }
        // Also compare single-word query against the head word of a multi-word name/alias (e.g. "biskut" -> "biscuit")
        if (queryTokens.length === 1) {
          const candWords = splitWords(cand).map(singularizeWord);
          const headWord = candWords[candWords.length - 1];
          if (
            headWord &&
            !(candWords.length > 1 && GENERIC_HEAD_WORDS.has(headWord) && headWord !== 'oil') &&
            isTypoSimilar(queryTokens[0], headWord)
          ) {
            const sim = stringSimilarity(queryTokens[0], headWord);
            if (sim > bestTypoSim) {
              bestTypoSim = sim;
              bestTypo = p;
            }
          }
        }
      }
    }

    if (bestTypo) return bestTypo;
  }

  // If unsure, return null so the item is treated as NOT FOUND rather than silently mis-billed.
  return null;
}

/**
 * Best-effort extraction of the original spoken word from the transcript corresponding
 * to a missing item's English name returned by Gemini.
 */
export function findOriginalSpokenWord(englishName: string, transcript: string): string | null {
  const target = normalizeText(englishName);
  if (!target || !transcript.trim()) return null;

  const rawWords = transcript
    .replace(/[.,!?;:"'()[\]{}/\\|-]+/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !/^\d+(?:\.\d+)?$/.test(w) && !STOP_WORDS_TRANSCRIPT.has(w.toLowerCase()));

  if (rawWords.length === 0) return null;

  // Direct case-insensitive exact word match first
  for (const word of rawWords) {
    if (word.toLowerCase() === target) {
      return word;
    }
  }

  // Otherwise find closest word via transliteration (helps when transcript is Gujarati/Hindi)
  const targetLat = transliterateForMatch(target).replace(/\s+/g, '');
  let bestWord: string | null = null;
  let bestScore = 0;

  for (const word of rawWords) {
    const wordLat = transliterateForMatch(word).replace(/\s+/g, '');
    if (!wordLat) continue;
    const sim = stringSimilarity(targetLat, wordLat);
    if (sim > bestScore) {
      bestScore = sim;
      bestWord = word;
    }
  }

  return bestScore >= 0.62 ? bestWord : null;
}

const HONORIFIC_WORDS = new Set([
  'bhai',
  'ben',
  'behn',
  'bahen',
  'ji',
  'kaka',
  'mama',
  'mami',
  'fua',
  'uncle',
  'aunty',
  'aunt',
  'sir',
  'madam',
  'mr',
  'mrs',
  'ms',
  'shri',
  'shree',
]);

const HONORIFIC_SUFFIXES = ['bhaiji', 'benji', 'bahen', 'bhai', 'behn', 'ben', 'ji'];

function stripHonorificsFromToken(token: string): string {
  if (HONORIFIC_WORDS.has(token)) return '';
  for (const suffix of HONORIFIC_SUFFIXES) {
    if (token.endsWith(suffix) && token.length - suffix.length >= 3) {
      return token.slice(0, -suffix.length);
    }
  }
  return token;
}

const INDIC_TO_LATIN: Record<string, string> = {
  // Gujarati independent vowels
  'અ': 'a', 'આ': 'aa', 'ઇ': 'i', 'ઈ': 'i', 'ઉ': 'u', 'ઊ': 'u', 'એ': 'e', 'ઐ': 'ai', 'ઓ': 'o', 'ઔ': 'au',
  // Gujarati matras
  'ા': 'a', 'િ': 'i', 'ી': 'i', 'ુ': 'u', 'ૂ': 'u', 'ે': 'e', 'ૈ': 'ai', 'ો': 'o', 'ૌ': 'au', '્': '', 'ં': 'n', 'ઃ': 'h', 'ઁ': 'n',
  // Gujarati consonants
  'ક': 'k', 'ખ': 'kh', 'ગ': 'g', 'ઘ': 'gh', 'ઙ': 'ng',
  'ચ': 'ch', 'છ': 'chh', 'જ': 'j', 'ઝ': 'jh', 'ઞ': 'n',
  'ટ': 't', 'ઠ': 'th', 'ડ': 'd', 'ઢ': 'dh', 'ણ': 'n',
  'ત': 't', 'થ': 'th', 'દ': 'd', 'ધ': 'dh', 'ન': 'n',
  'પ': 'p', 'ફ': 'f', 'બ': 'b', 'ભ': 'bh', 'મ': 'm',
  'ય': 'y', 'ર': 'r', 'લ': 'l', 'ળ': 'l', 'વ': 'v',
  'શ': 'sh', 'ષ': 'sh', 'સ': 's', 'હ': 'h',
  // Devanagari independent vowels
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
  // Devanagari matras
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', '्': '', 'ं': 'n', 'ः': 'h', 'ँ': 'n',
  // Devanagari consonants
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'f', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
};

const HAS_INDIC_SCRIPT = /[\u0900-\u097F\u0A80-\u0AFF]/;

function transliterateForMatch(raw: string): string {
  const lowered = normalizeText(raw);
  if (!HAS_INDIC_SCRIPT.test(lowered)) return lowered;
  let out = '';
  for (const ch of lowered) {
    if (ch in INDIC_TO_LATIN) {
      out += INDIC_TO_LATIN[ch];
    } else {
      out += ch;
    }
  }
  return out
    .replace(/bahen/g, 'ben')
    .replace(/behn/g, 'ben')
    .replace(/\s+/g, ' ')
    .trim();
}

function getCoreNameTokens(raw: string): string[] {
  return transliterateForMatch(raw)
    .replace(/[.,]/g, ' ')
    .split(/\s+/)
    .map(stripHonorificsFromToken)
    .filter(Boolean);
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function stringSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  return (maxLen - levenshteinDistance(a, b)) / maxLen;
}

function scoreCustomerMatch(spokenName: string, customerName: string): number {
  const qCompact = transliterateForMatch(spokenName).replace(/[\s.,]+/g, '');
  const cCompact = transliterateForMatch(customerName).replace(/[\s.,]+/g, '');
  if (!qCompact || !cCompact) return 0;

  if (qCompact === cCompact) return 1;

  const qTokens = getCoreNameTokens(spokenName);
  const cTokens = getCoreNameTokens(customerName);
  const qCore = qTokens.join('');
  const cCore = cTokens.join('');

  if (qCore && cCore && qCore === cCore) return 0.97;

  // Substring match when core first names align (avoids surname-only false matches)
  const qFirst = qTokens[0] || qCompact;
  const cFirst = cTokens[0] || cCompact;
  const firstSim = stringSimilarity(qFirst, cFirst);

  if (qCore && cCore) {
    if (
      qCore.length >= 3 &&
      cCore.length >= 3 &&
      (cCore.includes(qCore) || qCore.includes(cCore)) &&
      firstSim >= 0.7
    ) {
      return 0.9;
    }
  }

  // First name matches strongly (e.g. "Nirja" -> "Nirja Patel", "Nirjaben" -> "Nirja Patel")
  if (firstSim >= 0.8) {
    if (qTokens.length >= 2 && cTokens.length >= 2) {
      const restQ = qTokens.slice(1).join('');
      const restC = cTokens.slice(1).join('');
      const restSim = stringSimilarity(restQ, restC);
      return 0.65 * firstSim + 0.35 * restSim;
    }
    return Math.max(0.84, firstSim * 0.9);
  }

  // Full-name edit distance fallback (small typos)
  const fullSim = qCore && cCore ? stringSimilarity(qCore, cCore) : stringSimilarity(qCompact, cCompact);
  const tokenBest =
    qTokens.length > 0 && cTokens.length > 0
      ? qTokens.reduce((sum, qt) => {
          const best = Math.max(...cTokens.map((ct) => stringSimilarity(qt, ct)));
          return sum + best;
        }, 0) / qTokens.length
      : 0;

  // Weight first-name similarity heavily so a shared surname like "Patel" alone never auto-matches
  return Math.max(fullSim * 0.85, firstSim * 0.65 + tokenBest * 0.35);
}

/**
 * Returns customers ranked by fuzzy, case-insensitive, honorific-aware similarity.
 */
export function getClosestCustomers(
  spokenName: string,
  customers: Customer[],
  limit = 4,
): Customer[] {
  if (!spokenName.trim() || customers.length === 0) return [];
  return [...customers]
    .map((customer) => ({
      customer,
      score: scoreCustomerMatch(spokenName, customer.name),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.customer);
}

/**
 * Matches a spoken customer name against existing Firestore customers using fuzzy,
 * case-insensitive, honorific-aware matching (e.g. "Nirja Patel", "nirja patel", "Nirjaben Patel").
 */
export function matchCustomerByName(spokenName: string, customers: Customer[]): Customer | null {
  if (!spokenName.trim() || customers.length === 0) return null;

  let bestCustomer: Customer | null = null;
  let bestScore = 0;

  for (const c of customers) {
    const score = scoreCustomerMatch(spokenName, c.name);
    if (score > bestScore) {
      bestScore = score;
      bestCustomer = c;
    }
  }

  return bestScore >= 0.72 ? bestCustomer : null;
}

/**
 * Returns all strong fuzzy matches for read-only Udhar queries so ambiguous spoken
 * names (e.g. "Neha" matching "Neha Patel" and "Neha Shah") can be presented as choices.
 */
export function findMatchingCustomers(
  spokenName: string,
  customers: Customer[],
): { matches: Customer[]; ambiguous: boolean; closest: Customer[] } {
  if (!spokenName.trim() || customers.length === 0) {
    return { matches: [], ambiguous: false, closest: [] };
  }

  const scored = customers
    .map((customer) => ({
      customer,
      score: scoreCustomerMatch(spokenName, customer.name),
    }))
    .sort((a, b) => b.score - a.score);

  const strong = scored.filter((entry) => entry.score >= 0.72);
  if (strong.length === 0) {
    return {
      matches: [],
      ambiguous: false,
      closest: scored.slice(0, 4).map((entry) => entry.customer),
    };
  }

  const topScore = strong[0].score;
  const nearTop = strong.filter((entry) => topScore - entry.score <= 0.08);
  if (nearTop.length >= 2) {
    return {
      matches: nearTop.slice(0, 5).map((entry) => entry.customer),
      ambiguous: true,
      closest: [],
    };
  }

  return {
    matches: [strong[0].customer],
    ambiguous: false,
    closest: [],
  };
}
