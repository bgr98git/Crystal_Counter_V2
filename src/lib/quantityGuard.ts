import type { Product, UiLocale, UnitType } from '../types/models';
import { roundMoney } from './validation';

export interface QuantityResolution {
  qty: number;
  unit: UnitType;
  convertedFrom?: string;
  unitMismatch?: {
    spokenQty: number;
    spokenUnit: UnitType;
    catalogUnit: UnitType;
  };
  approxCrossMeasure?: boolean;
}

export interface QuantitySuggestion {
  label: string;
  qty: number;
}

export interface QuantityWarning {
  productId: string;
  productName: string;
  kind: 'unit_mismatch' | 'unrealistic';
  currentQty: number;
  unit: UnitType;
  amount: number;
  spokenQty?: number;
  spokenUnit?: UnitType;
  reason: string;
  suggestions: QuantitySuggestion[];
}

// Conservative retail thresholds for a local Indian kirana shop.
// Normal household quantities never trip these; accidental unit slips (e.g. 500 kg / 500 l) do.
const MAX_NORMAL_QTY_BY_UNIT: Record<UnitType, number> = {
  kg: 25,
  l: 25,
  g: 25000,
  ml: 25000,
  packet: 50,
  piece: 100,
  dozen: 20,
};

const MAX_NORMAL_LINE_AMOUNT = 15000;

function formatQty(val: number): string {
  const rounded = roundMoney(val);
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function roundQty(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  return Math.round(val * 1000) / 1000;
}

/**
 * Converts a spoken quantity & unit into the catalog product's unit when safely possible.
 * Never dumps grams/ml directly as kg/l or packets (e.g., "500 g ghee" -> "0.5 l", NOT "500 l").
 */
export function resolveSpokenQuantity(
  spokenQty: number,
  spokenUnit: UnitType | null | undefined,
  catalogUnit: UnitType,
): QuantityResolution {
  const safeQty = Number.isFinite(spokenQty) && spokenQty > 0 ? spokenQty : 1;

  if (!spokenUnit || spokenUnit === catalogUnit) {
    return { qty: roundQty(safeQty), unit: catalogUnit };
  }

  // Exact metric weight conversions
  if (spokenUnit === 'g' && catalogUnit === 'kg') {
    return {
      qty: roundQty(safeQty / 1000),
      unit: catalogUnit,
      convertedFrom: `${formatQty(safeQty)} g`,
    };
  }
  if (spokenUnit === 'kg' && catalogUnit === 'g') {
    return {
      qty: roundQty(safeQty * 1000),
      unit: catalogUnit,
      convertedFrom: `${formatQty(safeQty)} kg`,
    };
  }

  // Exact metric volume conversions
  if (spokenUnit === 'ml' && catalogUnit === 'l') {
    return {
      qty: roundQty(safeQty / 1000),
      unit: catalogUnit,
      convertedFrom: `${formatQty(safeQty)} ml`,
    };
  }
  if (spokenUnit === 'l' && catalogUnit === 'ml') {
    return {
      qty: roundQty(safeQty * 1000),
      unit: catalogUnit,
      convertedFrom: `${formatQty(safeQty)} l`,
    };
  }

  // Exact count conversions
  if (spokenUnit === 'dozen' && catalogUnit === 'piece') {
    return {
      qty: roundQty(safeQty * 12),
      unit: catalogUnit,
      convertedFrom: `${formatQty(safeQty)} dozen`,
    };
  }
  if (spokenUnit === 'piece' && catalogUnit === 'dozen') {
    return {
      qty: roundQty(safeQty / 12),
      unit: catalogUnit,
      convertedFrom: `${formatQty(safeQty)} piece`,
    };
  }

  // Common Indian kirana cross-measure: ghee/oil spoken in grams but priced per liter (or ml vs kg)
  if (spokenUnit === 'g' && catalogUnit === 'l') {
    return {
      qty: roundQty(safeQty / 1000),
      unit: catalogUnit,
      convertedFrom: `${formatQty(safeQty)} g`,
      approxCrossMeasure: true,
    };
  }
  if (spokenUnit === 'ml' && catalogUnit === 'kg') {
    return {
      qty: roundQty(safeQty / 1000),
      unit: catalogUnit,
      convertedFrom: `${formatQty(safeQty)} ml`,
      approxCrossMeasure: true,
    };
  }
  if ((spokenUnit === 'kg' && catalogUnit === 'l') || (spokenUnit === 'l' && catalogUnit === 'kg')) {
    return {
      qty: roundQty(safeQty),
      unit: catalogUnit,
      convertedFrom: `${formatQty(safeQty)} ${spokenUnit}`,
      approxCrossMeasure: true,
    };
  }

  // Incompatible units (e.g. "500 g tea" when tea is sold per "packet").
  // Do NOT multiply 500 packets; place a safe placeholder of 1 and ask shopkeeper to confirm.
  return {
    qty: 1,
    unit: catalogUnit,
    unitMismatch: {
      spokenQty: roundQty(safeQty),
      spokenUnit,
      catalogUnit,
    },
  };
}

function buildUnrealisticSuggestions(qty: number, unit: UnitType, locale: UiLocale): QuantitySuggestion[] {
  const suggestions: QuantitySuggestion[] = [];
  const seen = new Set<number>();

  const addOption = (val: number, label: string) => {
    const rounded = roundQty(val);
    if (rounded <= 0 || rounded === qty || seen.has(rounded)) return;
    if (rounded > MAX_NORMAL_QTY_BY_UNIT[unit]) return;
    seen.add(rounded);
    suggestions.push({ qty: rounded, label });
  };

  // Most common mistake: spoke grams/ml number as kg/l (e.g., 500 kg -> 0.5 kg / 500 g, 250 l -> 0.25 l / 250 ml)
  if ((unit === 'kg' || unit === 'l') && qty >= 50 && qty <= 5000) {
    const smallUnit = unit === 'kg' ? 'g' : 'ml';
    const divided = roundQty(qty / 1000);
    if (divided >= 0.05 && divided <= 5) {
      addOption(divided, `${formatQty(divided)} ${unit} (${formatQty(qty)} ${smallUnit})`);
    }
  }

  // Common extra-zero mistake (e.g. 500 -> 50 or 5, 100 -> 10)
  if (qty >= 100) {
    const div100 = roundQty(qty / 100);
    if (div100 >= 0.5 && div100 <= 25) {
      addOption(div100, `${formatQty(div100)} ${unit}`);
    }
  }
  if (qty >= 20) {
    const div10 = roundQty(qty / 10);
    if (div10 >= 1 && div10 <= MAX_NORMAL_QTY_BY_UNIT[unit]) {
      addOption(div10, `${formatQty(div10)} ${unit}`);
    }
  }

  // Safe small retail fallback
  const oneLabel =
    locale === 'hi' ? `1 ${unit}` : locale === 'gu' ? `1 ${unit}` : `1 ${unit}`;
  if (suggestions.length < 3) {
    addOption(1, oneLabel);
  }
  if (unit === 'kg' || unit === 'l') {
    if (suggestions.length < 3) addOption(0.5, `0.5 ${unit}`);
    if (suggestions.length < 3) addOption(2, `2 ${unit}`);
  }

  return suggestions.slice(0, 3);
}

function buildUnitMismatchSuggestions(unit: UnitType): QuantitySuggestion[] {
  if (unit === 'packet' || unit === 'piece') {
    return [
      { qty: 1, label: `1 ${unit}` },
      { qty: 2, label: `2 ${unit}` },
      { qty: 5, label: `5 ${unit}` },
    ];
  }
  return [
    { qty: 0.5, label: `0.5 ${unit}` },
    { qty: 1, label: `1 ${unit}` },
    { qty: 2, label: `2 ${unit}` },
  ];
}

export function buildUnitMismatchWarning(params: {
  product: Product;
  spokenQty: number;
  spokenUnit: UnitType;
  locale: UiLocale;
}): QuantityWarning {
  const { product, spokenQty, spokenUnit, locale } = params;
  const qtyText = formatQty(spokenQty);

  const reason =
    locale === 'hi'
      ? `आपने ${qtyText} ${spokenUnit} कहा, लेकिन ${product.name} "${product.unit}" में बिकता है। सही मात्रा चुनें।`
      : locale === 'gu'
        ? `તમે ${qtyText} ${spokenUnit} કહ્યું, પણ ${product.name} "${product.unit}" માં વેચાય છે. સાચો જથ્થો પસંદ કરો.`
        : `Heard ${qtyText} ${spokenUnit}, but ${product.name} is sold per ${product.unit}. Please choose the right quantity.`;

  return {
    productId: product.id,
    productName: product.name,
    kind: 'unit_mismatch',
    currentQty: 1,
    unit: product.unit,
    amount: roundMoney(product.price),
    spokenQty,
    spokenUnit,
    reason,
    suggestions: buildUnitMismatchSuggestions(product.unit),
  };
}

/**
 * Checks whether a bill line has an unrealistic quantity or amount for a typical kirana sale.
 * Returns a warning with one-tap suggested corrections, or null when the line looks reasonable.
 */
export function checkUnrealisticLine(params: {
  productId: string;
  productName: string;
  qty: number;
  unit: UnitType;
  price: number;
  stock?: number;
  locale: UiLocale;
}): QuantityWarning | null {
  const { productId, productName, qty, unit, price, stock, locale } = params;
  if (!Number.isFinite(qty) || qty <= 0) return null;

  const amount = roundMoney(qty * price);
  const maxQty = MAX_NORMAL_QTY_BY_UNIT[unit];
  const tooHighQty = qty > maxQty;
  const tooHighAmount = amount > MAX_NORMAL_LINE_AMOUNT;
  const farOverStock =
    typeof stock === 'number' && stock > 0 && qty >= 10 && qty > stock * 2;

  if (!tooHighQty && !tooHighAmount && !farOverStock) return null;

  const qtyStr = formatQty(qty);
  const amtStr = `₹${Math.round(amount).toLocaleString('en-IN')}`;

  let reason: string;
  if (tooHighQty) {
    reason =
      locale === 'hi'
        ? `${qtyStr} ${unit} ${productName} (${amtStr}) बहुत ज़्यादा / असामान्य मात्रा लग रही है। कृपया जांचें:`
        : locale === 'gu'
          ? `${qtyStr} ${unit} ${productName} (${amtStr}) બહુ વધારે / અવાસ્તવિક જથ્થો લાગે છે. કૃપા કરીને તપાસો:`
          : `${qtyStr} ${unit} of ${productName} (${amtStr}) looks unusually high. Please double-check:`;
  } else if (tooHighAmount) {
    reason =
      locale === 'hi'
        ? `${productName} का कुल ${amtStr} (${qtyStr} ${unit}) बहुत ज़्यादा लग रहा है। कृपया जांचें:`
        : locale === 'gu'
          ? `${productName} ની કુલ રકમ ${amtStr} (${qtyStr} ${unit}) બહુ વધારે લાગે છે. કૃપા કરીને તપાસો:`
          : `${amtStr} for ${qtyStr} ${unit} of ${productName} looks unusually high. Please double-check:`;
  } else {
    reason =
      locale === 'hi'
        ? `${qtyStr} ${unit} ${productName} आपके स्टॉक (${stock} ${unit}) से दोगुने से भी ज़्यादा है। कृपया जांचें:`
        : locale === 'gu'
          ? `${qtyStr} ${unit} ${productName} તમારા સ્ટોક (${stock} ${unit}) થી બમણા કરતાં પણ વધુ છે. કૃપા કરીને તપાસો:`
          : `${qtyStr} ${unit} of ${productName} is more than double your stock (${stock} ${unit}). Please double-check:`;
  }

  return {
    productId,
    productName,
    kind: 'unrealistic',
    currentQty: qty,
    unit,
    amount,
    reason,
    suggestions: buildUnrealisticSuggestions(qty, unit, locale),
  };
}

export const QUANTITY_WARNING_COPY: Record<
  UiLocale,
  {
    title: string;
    keepAsIs: string;
    remove: string;
    convertedPrefix: string;
    approxNote: string;
    resolveBeforeSave: string;
  }
> = {
  en: {
    title: 'Please verify quantity before saving:',
    keepAsIs: 'Keep',
    remove: 'Remove',
    convertedPrefix: 'from',
    approxNote: 'approx.',
    resolveBeforeSave:
      'Please check the highlighted quantity/unit warning(s) above and pick an option or confirm before saving.',
  },
  hi: {
    title: 'सेव करने से पहले मात्रा की जांच करें:',
    keepAsIs: 'यही रखें',
    remove: 'हटाएं',
    convertedPrefix: 'से बदला गया:',
    approxNote: 'लगभग',
    resolveBeforeSave:
      'कृपया ऊपर दी गई मात्रा/यूनिट की चेतावनी जांचें और कोई विकल्प चुनें या पुष्टि करें।',
  },
  gu: {
    title: 'સેવ કરતા પહેલા જથ્થો તપાસો:',
    keepAsIs: 'આ જ રાખો',
    remove: 'દૂર કરો',
    convertedPrefix: 'માંથી બદલ્યું:',
    approxNote: 'આશરે',
    resolveBeforeSave:
      'કૃપા કરીને ઉપરની જથ્થો/યુનિટ ચેતવણી તપાસો અને વિકલ્પ પસંદ કરો અથવા પુષ્ટિ કરો.',
  },
};
