import { AlertTriangle, Mic, PackagePlus, CheckCircle2, X, ArrowRight } from 'lucide-react';
import type { BillItem, UiLocale, UnitType } from '../types/models';
import { formatINRFull } from '../lib/gst';

export interface MissingProductItem {
  tempId: string;
  englishName: string;
  originalWord: string | null;
  qty: number;
  unit: UnitType | null;
}

interface ProductNotFoundPanelProps {
  missingItems: MissingProductItem[];
  foundItems: BillItem[];
  transcript: string;
  locale: UiLocale;
  onAddToCatalogue: (item: MissingProductItem) => void;
  onContinueWithoutMissing: () => void;
  onSpeakAgain: () => void;
  onClose: () => void;
}

const COPY: Record<
  UiLocale,
  {
    title: string;
    heardLabel: string;
    singleMessage: (name: string) => string;
    multipleMessage: (names: string) => string;
    missingListHeading: string;
    foundListHeading: string;
    addToCatalogue: string;
    continueWithoutMissing: string;
    speakAgain: string;
    close: string;
    cancel: string;
    noPriceNote: string;
  }
> = {
  en: {
    title: 'Product not found',
    heardLabel: 'AI Heard',
    singleMessage: (name) => `${name} is not in your store catalogue.`,
    multipleMessage: (names) => `${names} are not in your store catalogue.`,
    missingListHeading: 'Missing from catalogue',
    foundListHeading: 'Found in your store',
    addToCatalogue: 'Add to catalogue',
    continueWithoutMissing: 'Continue without missing items',
    speakAgain: 'Speak again',
    close: 'Close',
    cancel: 'Cancel',
    noPriceNote: 'Missing items are never added to a bill with a guessed or zero price.',
  },
  hi: {
    title: 'प्रोडक्ट नहीं मिला',
    heardLabel: 'AI ने सुना',
    singleMessage: (name) => `${name} आपकी दुकान की सूची में नहीं है।`,
    multipleMessage: (names) => `${names} आपकी दुकान की सूची में नहीं हैं।`,
    missingListHeading: 'सूची में उपलब्ध नहीं',
    foundListHeading: 'दुकान में मिले प्रोडक्ट',
    addToCatalogue: 'कैटलॉग में जोड़ें',
    continueWithoutMissing: 'गायब आइटम के बिना जारी रखें',
    speakAgain: 'फिर से बोलें',
    close: 'बंद करें',
    cancel: 'रद्द करें',
    noPriceNote: 'गायब आइटम अनुमानित या शून्य कीमत पर बिल में नहीं जोड़े जाते।',
  },
  gu: {
    title: 'પ્રોડક્ટ મળ્યો નથી',
    heardLabel: 'AI એ સાંભળ્યું',
    singleMessage: (name) => `${name} તમારી દુકાનની યાદીમાં નથી.`,
    multipleMessage: (names) => `${names} તમારી દુકાનની યાદીમાં નથી.`,
    missingListHeading: 'યાદીમાં ઉપલબ્ધ નથી',
    foundListHeading: 'દુકાનમાં મળેલા પ્રોડક્ટ',
    addToCatalogue: 'કેટલોગમાં ઉમેરો',
    continueWithoutMissing: 'ગાયબ વસ્તુઓ વગર આગળ વધો',
    speakAgain: 'ફરીથી બોલો',
    close: 'બંધ કરો',
    cancel: 'રદ કરો',
    noPriceNote: 'ગાયબ વસ્તુઓ અંદાજિત કે શૂન્ય કિંમતે બિલમાં ઉમેરાતી નથી.',
  },
};

function formatDisplayName(item: MissingProductItem): string {
  const english = item.englishName.trim();
  const original = item.originalWord?.trim();
  if (original && original.toLowerCase() !== english.toLowerCase()) {
    return `${original} (${english})`;
  }
  return original || english;
}

export function ProductNotFoundPanel({
  missingItems,
  foundItems,
  transcript,
  locale,
  onAddToCatalogue,
  onContinueWithoutMissing,
  onSpeakAgain,
  onClose,
}: ProductNotFoundPanelProps) {
  const t = COPY[locale];
  const hasFound = foundItems.length > 0;
  const firstMissing = missingItems[0];
  const allMissingNames = missingItems.map(formatDisplayName).join(', ');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-not-found-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#fbf5e9] border-2 border-[#c9973e] shadow-2xl overflow-hidden text-[#241710] page-enter">
        {/* Header */}
        <div className="px-5 py-4 bg-[#6e1c24] text-[#f6e7c5] border-b border-[#c9973e]/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#f6e7c5]/15 border border-[#e6ba62]/50 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-[#e6ba62]" />
            </span>
            <h2
              id="product-not-found-title"
              className="font-display text-xl font-bold text-[#e6ba62] truncate"
            >
              {t.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="p-1.5 rounded-lg text-[#f6e7c5]/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Primary message */}
          <p className="text-sm font-medium text-[#241710] leading-relaxed">
            {missingItems.length === 1
              ? t.singleMessage(formatDisplayName(firstMissing))
              : t.multipleMessage(allMissingNames)}
          </p>

          {/* AI Heard Transcript */}
          {transcript && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#f6e7c5]/70 border border-[#c9973e]/40 text-sm flex flex-wrap items-baseline gap-x-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6e1c24] shrink-0">
                {t.heardLabel}:
              </span>
              <span className="font-hand text-xl text-[#6e1c24] leading-snug">
                &ldquo;{transcript}&rdquo;
              </span>
            </div>
          )}

          {/* Missing items list */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#991b1b]">
              {t.missingListHeading} ({missingItems.length})
            </p>
            <ul className="space-y-2">
              {missingItems.map((item) => (
                <li
                  key={item.tempId}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#fef2f2] border border-[#fca5a5]"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#7f1d1d]">
                      {formatDisplayName(item)}
                    </p>
                    <p className="text-xs text-[#991b1b] font-mono tabular">
                      {item.qty} {item.unit || ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddToCatalogue(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6e1c24] text-[#f6e7c5] text-xs font-semibold hover:bg-[#4f1218] transition-colors shrink-0"
                  >
                    <PackagePlus className="w-3.5 h-3.5 text-[#e6ba62]" />
                    {t.addToCatalogue}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Found items list (only when some matched and some didn't) */}
          {hasFound && (
            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#166534]">
                {t.foundListHeading} ({foundItems.length})
              </p>
              <ul className="divide-y divide-[#d8e9dd] rounded-xl bg-[#ecfdf5] border border-[#86efac] overflow-hidden">
                {foundItems.map((it) => (
                  <li
                    key={it.productId}
                    className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-[#14532d]"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium truncate">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0" />
                      {it.name} · {it.qty} {it.unit}
                    </span>
                    <span className="font-mono font-semibold tabular shrink-0">
                      {formatINRFull(it.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-[11px] text-[#665142]">{t.noPriceNote}</p>
        </div>

        {/* Footer actions */}
        <div className="px-5 py-3.5 bg-[#f2e8d4] border-t paper-rule flex flex-wrap items-center justify-end gap-2">
          {hasFound ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl bg-white border paper-rule text-xs font-semibold text-[#665142] hover:bg-[#fbf5e9] transition-colors"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={onSpeakAgain}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#c9973e] text-xs font-semibold text-[#2b180d] hover:bg-[#f6e7c5] transition-colors"
              >
                <Mic className="w-3.5 h-3.5 text-[#6e1c24]" />
                {t.speakAgain}
              </button>
              <button
                type="button"
                onClick={onContinueWithoutMissing}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#166534] text-white text-xs font-semibold hover:bg-[#14532d] transition-colors"
              >
                {t.continueWithoutMissing}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl bg-white border paper-rule text-xs font-semibold text-[#665142] hover:bg-[#fbf5e9] transition-colors"
              >
                {t.close}
              </button>
              <button
                type="button"
                onClick={onSpeakAgain}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#c9973e] text-xs font-semibold text-[#2b180d] hover:bg-[#f6e7c5] transition-colors"
              >
                <Mic className="w-3.5 h-3.5 text-[#6e1c24]" />
                {t.speakAgain}
              </button>
              {firstMissing && (
                <button
                  type="button"
                  onClick={() => onAddToCatalogue(firstMissing)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6e1c24] text-[#f6e7c5] text-xs font-semibold hover:bg-[#4f1218] transition-colors"
                >
                  <PackagePlus className="w-3.5 h-3.5 text-[#e6ba62]" />
                  {t.addToCatalogue}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
