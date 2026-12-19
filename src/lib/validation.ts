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

/**
 * Matches a spoken product name (English/Hindi/Gujarati/alias) against live Firestore products.
 * Never invents prices. Returns null when no reliable catalog match is found.
 */
export function matchProductByName(spokenName: string, products: Product[]): Product | null {
  const query = normalizeText(spokenName);
  if (!query) return null;

  // 1. Exact normalized name or alias match
  for (const p of products) {
    if (p.normalizedName === query) return p;
    if (p.aliases.some((a) => normalizeText(a) === query)) return p;
  }

  // 2. Clean common suffix variations (e.g., "maggie" -> "maggi", "sugar" in "white sugar")
  const stripped = query.replace(/s$/i, '');
  for (const p of products) {
    if (p.normalizedName === stripped || p.normalizedName.replace(/s$/i, '') === stripped) return p;
    if (p.aliases.some((a) => normalizeText(a).replace(/s$/i, '') === stripped)) return p;
  }

  // 3. Substring inclusion match (query inside product name/alias or vice versa)
  for (const p of products) {
    if (p.normalizedName.includes(query) || query.includes(p.normalizedName)) return p;
    if (
      p.aliases.some((a) => {
        const na = normalizeText(a);
        return na.length >= 2 && (na.includes(query) || query.includes(na));
      })
    ) {
      return p;
    }
  }

  // 4. Token overlap match
  const queryTokens = query.split(' ').filter((t) => t.length >= 3);
  if (queryTokens.length > 0) {
    let best: Product | null = null;
    let bestScore = 0;
    for (const p of products) {
      const candidateTokens = new Set([
        ...p.normalizedName.split(' '),
        ...p.aliases.flatMap((a) => normalizeText(a).split(' ')),
      ]);
      const hits = queryTokens.filter((t) => candidateTokens.has(t)).length;
      if (hits > bestScore) {
        bestScore = hits;
        best = p;
      }
    }
    if (bestScore > 0) return best;
  }

  return null;
}

/**
 * Matches a spoken customer name against existing Firestore customers.
 */
export function matchCustomerByName(spokenName: string, customers: Customer[]): Customer | null {
  const query = normalizeText(spokenName).replace(/\s+/g, '');
  if (!query) return null;

  for (const c of customers) {
    const cname = normalizeText(c.name).replace(/\s+/g, '');
    if (cname === query) return c;
  }
  for (const c of customers) {
    const cname = normalizeText(c.name).replace(/\s+/g, '');
    if (cname.includes(query) || query.includes(cname)) return c;
  }
  return null;
}
