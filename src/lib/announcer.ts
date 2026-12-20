import type { UiLocale } from '../types/models';

export const SOUND_STORAGE_KEY = 'crystal_counter_sound_enabled';
const TTS_SESSION_PREFIX = 'cc_tts_v1:';

export type AnnounceEventKey =
  | 'bill_downloaded'
  | 'bill_printed'
  | 'bill_saved'
  | 'udhar_saved'
  | 'payment_received'
  | 'chitthi_downloaded'
  | 'not_understood'
  | 'test_sample'
  | 'query_all_pending'
  | 'query_all_settled'
  | 'query_customer_pending'
  | 'query_customer_settled'
  | 'query_customer_not_found'
  | 'query_customer_no_records'
  | 'product_not_found';

export interface AnnounceParams {
  amount?: number;
  name?: string;
  count?: number;
}

export interface AnnouncerToastPayload {
  id: number;
  message: string;
  note?: string;
}

type ToastListener = (toast: AnnouncerToastPayload | null) => void;

const LOCALE_LANG_TAG: Record<UiLocale, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  gu: 'gu-IN',
};

const FIXED_PREWARM_EVENTS: AnnounceEventKey[] = [
  'bill_downloaded',
  'bill_printed',
  'chitthi_downloaded',
  'not_understood',
  'product_not_found',
];

let currentLocale: UiLocale = 'en';
let currentSoundEnabled = true;
let toastSeq = 0;
let announcementSeq = 0;
let pendingSpeechTimer: number | null = null;
let sharedAudioCtx: AudioContext | null = null;
let activeAudioSource: AudioBufferSourceNode | null = null;
let activeTtsAbort: AbortController | null = null;

const toastListeners = new Set<ToastListener>();
let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesListenerAttached = false;

// In-memory cache keyed by `${locale}:${text}` -> base64 WAV string
const memoryAudioCache = new Map<string, string>();
// Deduplicate concurrent fetches for the same cache key
const inFlightTts = new Map<string, Promise<ArrayBuffer | null>>();

export function readStoredSoundEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (raw === 'false' || raw === '0') return false;
    if (raw === 'true' || raw === '1') return true;
  } catch {
    // ignore storage access issues
  }
  return true;
}

export function writeStoredSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
  } catch {
    // ignore storage access issues
  }
}

export function setAnnouncerConfig(config: { locale: UiLocale; soundEnabled: boolean }): void {
  currentLocale = config.locale;
  const wasEnabled = currentSoundEnabled;
  currentSoundEnabled = config.soundEnabled;
  if (wasEnabled && !config.soundEnabled) {
    stopAllActivePlayback();
  }
}

export function subscribeAnnouncerToast(listener: ToastListener): () => void {
  toastListeners.add(listener);
  return () => {
    toastListeners.delete(listener);
  };
}

function emitToast(message: string, note?: string): void {
  toastSeq += 1;
  const payload: AnnouncerToastPayload = { id: toastSeq, message, note };
  for (const listener of toastListeners) {
    listener(payload);
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function stopAllActivePlayback(): void {
  announcementSeq += 1;
  if (pendingSpeechTimer !== null) {
    window.clearTimeout(pendingSpeechTimer);
    pendingSpeechTimer = null;
  }
  if (activeTtsAbort) {
    activeTtsAbort.abort();
    activeTtsAbort = null;
  }
  if (activeAudioSource) {
    try {
      activeAudioSource.stop();
      activeAudioSource.disconnect();
    } catch {
      // ignore if already stopped
    }
    activeAudioSource = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore cancel errors
    }
  }
}

function playSoftChime(mode: 'success' | 'error' | 'alert' = 'success'): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (mode === 'error') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.setValueAtTime(280, now + 0.11);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.07, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (mode === 'alert') {
      // Softer gentle two-tone warning chime (distinct from success chime)
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now); // A4
      osc.frequency.setValueAtTime(392, now + 0.12); // G4
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.32);
    } else {
      // Soft two-note Paytm/GPay-inspired soundbox chime
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, now); // D5
      osc.frequency.setValueAtTime(880, now + 0.09); // A5
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  } catch {
    // ignore Web Audio restrictions
  }
}

/* ---------- Binary / Base64 cache helpers ---------- */

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return window.btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function getCacheKey(locale: UiLocale, text: string): string {
  return `${locale}:${text}`;
}

function readCachedAudio(locale: UiLocale, text: string): ArrayBuffer | null {
  const key = getCacheKey(locale, text);
  const inMem = memoryAudioCache.get(key);
  if (inMem) {
    try {
      return base64ToArrayBuffer(inMem);
    } catch {
      memoryAudioCache.delete(key);
    }
  }
  try {
    const stored = window.sessionStorage.getItem(`${TTS_SESSION_PREFIX}${key}`);
    if (stored) {
      memoryAudioCache.set(key, stored);
      return base64ToArrayBuffer(stored);
    }
  } catch {
    // ignore sessionStorage read errors
  }
  return null;
}

function writeCachedAudio(locale: UiLocale, text: string, buffer: ArrayBuffer): void {
  const key = getCacheKey(locale, text);
  try {
    const b64 = arrayBufferToBase64(buffer);
    memoryAudioCache.set(key, b64);
    try {
      window.sessionStorage.setItem(`${TTS_SESSION_PREFIX}${key}`, b64);
    } catch {
      // sessionStorage quota may be full; keep in-memory cache
    }
  } catch {
    // ignore encoding issues
  }
}

async function fetchGeminiTtsAudio(
  text: string,
  locale: UiLocale,
  signal?: AbortSignal,
): Promise<ArrayBuffer | null> {
  const cached = readCachedAudio(locale, text);
  if (cached) return cached;

  const key = getCacheKey(locale, text);
  if (!signal && inFlightTts.has(key)) {
    return inFlightTts.get(key)!;
  }

  const doFetch = async (): Promise<ArrayBuffer | null> => {
    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.slice(0, 200), language: locale }),
        signal,
      });
      if (!response.ok) return null;
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('audio')) return null;
      const buf = await response.arrayBuffer();
      if (buf.byteLength < 44) return null;
      writeCachedAudio(locale, text, buf);
      return buf;
    } catch {
      return null;
    } finally {
      if (!signal) {
        inFlightTts.delete(key);
      }
    }
  };

  const promise = doFetch();
  if (!signal) {
    inFlightTts.set(key, promise);
  }
  return promise;
}

async function playWavArrayBuffer(wavBuffer: ArrayBuffer, expectedSeq: number): Promise<boolean> {
  if (expectedSeq !== announcementSeq || !currentSoundEnabled) return true;
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    const decoded = await ctx.decodeAudioData(wavBuffer.slice(0));
    if (expectedSeq !== announcementSeq || !currentSoundEnabled) return true;

    const source = ctx.createBufferSource();
    source.buffer = decoded;
    source.connect(ctx.destination);
    activeAudioSource = source;
    source.onended = () => {
      if (activeAudioSource === source) {
        activeAudioSource = null;
      }
    };
    source.start(0);
    return true;
  } catch {
    return false;
  }
}

/* ---------- Number to words helpers (EN, HI, GU) with Indian grouping ---------- */

const EN_BELOW_20 = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen',
  'eighteen', 'nineteen',
];
const EN_TENS = [
  '', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety',
];

const HI_0_99 = [
  'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ',
  'दस', 'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस',
  'बीस', 'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस',
  'तीस', 'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस',
  'चालीस', 'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास',
  'पचास', 'इक्यावन', 'बावन', 'तिरेपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ',
  'साठ', 'इकसठ', 'बासठ', 'तिरेसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर',
  'सत्तर', 'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उनासी',
  'अस्सी', 'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी',
  'नब्बे', 'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे',
];

const GU_0_99 = [
  'શૂન્ય', 'એક', 'બે', 'ત્રણ', 'ચાર', 'પાંચ', 'છ', 'સાત', 'આઠ', 'નવ',
  'દસ', 'અગિયાર', 'બાર', 'તેર', 'ચૌદ', 'પંદર', 'સોળ', 'સત્તર', 'અઢાર', 'ઓગણીસ',
  'વીસ', 'એકવીસ', 'બાવીસ', 'તેવીસ', 'ચોવીસ', 'પચ્ચીસ', 'છવ્વીસ', 'સત્તાવીસ', 'અઠ્ઠાવીસ', 'ઓગણત્રીસ',
  'ત્રીસ', 'એકત્રીસ', 'બત્રીસ', 'તેત્રીસ', 'ચોત્રીસ', 'પાંત્રીસ', 'છત્રીસ', 'સાડત્રીસ', 'આડત્રીસ', 'ઓગણચાલીસ',
  'ચાલીસ', 'એકતાલીસ', 'બેતાલીસ', 'તેતાલીસ', 'ચુમાલીસ', 'પિસ્તાલીસ', 'છેતાલીસ', 'સુડતાલીસ', 'અડતાલીસ', 'ઓગણપચાસ',
  'પચાસ', 'એકાવન', 'બાવન', 'ત્રેપન', 'ચોપન', 'પંચાવન', 'છપ્પન', 'સત્તાવન', 'અઠ્ઠાવન', 'ઓગણસાઠ',
  'સાઠ', 'એકસઠ', 'બાસઠ', 'ત્રેસઠ', 'ચોસઠ', 'પાંસઠ', 'છાસઠ', 'સડસઠ', 'અડસઠ', 'ઓગણસિત્તેર',
  'સિત્તેર', 'એકોતેર', 'બોતેર', 'તોતેર', 'ચુમોતેર', 'પંચોતેર', 'છોતેર', 'સિત્યોતેર', 'ઇઠ્યોતેર', 'ઓગણએંસી',
  'એંસી', 'એક્યાસી', 'બ્યાસી', 'ત્યાસી', 'ચોર્યાસી', 'પંચાસી', 'છ્યાસી', 'સિત્યાસી', 'અઠ્યાસી', 'નેવ્યાસી',
  'નેવું', 'એકાણું', 'બાણું', 'ત્રાણું', 'ચોરાણું', 'પંચાણું', 'છન્નું', 'સત્તાણું', 'અઠ્ઠાણું', 'નવ્વાણું',
];

function intToEnWords(n: number): string {
  if (n < 20) return EN_BELOW_20[n];
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const rem = n % 10;
    return rem ? `${EN_TENS[tens]} ${EN_BELOW_20[rem]}` : EN_TENS[tens];
  }
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  if (crore) parts.push(`${intToEnWords(crore)} crore`);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  if (lakh) parts.push(`${intToEnWords(lakh)} lakh`);
  const thousand = Math.floor((n % 100_000) / 1_000);
  if (thousand) parts.push(`${intToEnWords(thousand)} thousand`);
  const hundred = Math.floor((n % 1_000) / 100);
  if (hundred) parts.push(`${EN_BELOW_20[hundred]} hundred`);
  const rem = n % 100;
  if (rem) parts.push(intToEnWords(rem));
  return parts.join(' ');
}

function intToIndicWords(
  n: number,
  table: string[],
  units: { crore: string; lakh: string; thousand: string; hundred: string },
): string {
  if (n < 100) return table[n];
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  if (crore) parts.push(`${intToIndicWords(crore, table, units)} ${units.crore}`);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  if (lakh) parts.push(`${table[lakh]} ${units.lakh}`);
  const thousand = Math.floor((n % 100_000) / 1_000);
  if (thousand) parts.push(`${table[thousand]} ${units.thousand}`);
  const hundred = Math.floor((n % 1_000) / 100);
  if (hundred) parts.push(`${table[hundred]} ${units.hundred}`);
  const rem = n % 100;
  if (rem) parts.push(table[rem]);
  return parts.join(' ');
}

function numberToSpokenWords(n: number, locale: UiLocale): string {
  try {
    const clean = Math.floor(Math.abs(n));
    if (!Number.isFinite(clean) || clean > 999_999_999) {
      return new Intl.NumberFormat(LOCALE_LANG_TAG[locale]).format(clean);
    }
    if (locale === 'hi') {
      return intToIndicWords(clean, HI_0_99, {
        crore: 'करोड़',
        lakh: 'लाख',
        thousand: 'हज़ार',
        hundred: 'सौ',
      });
    }
    if (locale === 'gu') {
      return intToIndicWords(clean, GU_0_99, {
        crore: 'કરોડ',
        lakh: 'લાખ',
        thousand: 'હજાર',
        hundred: 'સો',
      });
    }
    return intToEnWords(clean);
  } catch {
    return String(Math.floor(Math.abs(n)));
  }
}

function formatSpokenRupees(amount: number | undefined, locale: UiLocale): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Number(amount)) : 0;
  const totalPaise = Math.round(safe * 100);
  const rupees = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;

  const rupeesWords = numberToSpokenWords(rupees, locale);
  if (paise === 0) {
    if (locale === 'hi') return `${rupeesWords} रुपये`;
    if (locale === 'gu') return `${rupeesWords} રૂપિયા`;
    return `${rupeesWords} ${rupees === 1 ? 'rupee' : 'rupees'}`;
  }

  const paiseWords = numberToSpokenWords(paise, locale);
  if (locale === 'hi') return `${rupeesWords} रुपये ${paiseWords} पैसे`;
  if (locale === 'gu') return `${rupeesWords} રૂપિયા ${paiseWords} પૈસા`;
  return `${rupeesWords} ${rupees === 1 ? 'rupee' : 'rupees'} ${paiseWords} paise`;
}

function shortenSpokenName(raw: string | undefined, locale: UiLocale): string {
  const cleaned = (raw || '').trim().split(/\s+/).slice(0, 3).join(' ');
  if (cleaned) return cleaned;
  return locale === 'hi' ? 'ग्राहक' : locale === 'gu' ? 'ગ્રાહક' : 'Customer';
}

function buildAnnouncementText(
  eventKey: AnnounceEventKey,
  locale: UiLocale,
  params?: AnnounceParams,
): string {
  const name = shortenSpokenName(params?.name, locale);
  const amtText = formatSpokenRupees(params?.amount, locale);

  switch (eventKey) {
    case 'bill_downloaded':
      if (locale === 'hi') return 'बिल डाउनलोड हो गया।';
      if (locale === 'gu') return 'બિલ ડાઉનલોડ થયું.';
      return 'Bill downloaded successfully.';

    case 'bill_printed':
      if (locale === 'hi') return 'बिल प्रिंट पर भेजा।';
      if (locale === 'gu') return 'બિલ પ્રિન્ટ માટે મોકલ્યું.';
      return 'Bill sent to print.';

    case 'bill_saved':
      if (locale === 'hi') return `बिल सेव हुआ। कुल ${amtText}।`;
      if (locale === 'gu') return `બિલ સેવ થયું. કુલ ${amtText}.`;
      return `Bill saved. Total ${amtText}.`;

    case 'udhar_saved':
      if (locale === 'hi') return `${name} का उधार ${amtText} जोड़ा।`;
      if (locale === 'gu') return `${name} ખાતે ${amtText} ઉધાર ઉમેર્યા.`;
      return `${name}, udhar ${amtText} added.`;

    case 'payment_received':
      if (locale === 'hi') return `${name} से ${amtText} मिले।`;
      if (locale === 'gu') return `${name} પાસેથી ${amtText} મળ્યા.`;
      return `Received ${amtText} from ${name}.`;

    case 'chitthi_downloaded':
      if (locale === 'hi') return 'उधार चिट्ठी डाउनलोड हुई।';
      if (locale === 'gu') return 'ઉધાર ચિઠ્ઠી ડાઉનલોડ થઈ.';
      return 'Udhar chitthi downloaded.';

    case 'not_understood':
      if (locale === 'hi') return 'माफ़ कीजिए, मैं समझ नहीं पाया। कृपया फिर से बोलिए।';
      if (locale === 'gu') return 'માફ કરશો, મને સમજાયું નહીં. કૃપા કરીને ફરી બોલો.';
      return 'Sorry, I did not understand. Please speak again.';

    case 'test_sample':
      if (locale === 'hi') return 'क्रिस्टल काउंटर तैयार है। पाँच सौ रुपये मिले।';
      if (locale === 'gu') return 'ક્રિસ્ટલ કાઉન્ટર તૈયાર છે. પાંચ સો રૂપિયા મળ્યા.';
      return 'Crystal Counter soundbox ready. Five hundred rupees received.';

    case 'query_all_pending': {
      const cnt = Math.max(0, Math.floor(params?.count ?? 0));
      if (locale === 'hi') return `${cnt} ग्राहकों का कुल ${amtText} उधार बाकी है।`;
      if (locale === 'gu') return `${cnt} ગ્રાહકોનું કુલ ${amtText} ઉધાર બાકી છે.`;
      return `Total pending Udhar is ${amtText} from ${cnt} ${cnt === 1 ? 'customer' : 'customers'}.`;
    }

    case 'query_all_settled':
      if (locale === 'hi') return 'कोई उधार बाकी नहीं। सभी खाते साफ हैं।';
      if (locale === 'gu') return 'કોઈ ઉધાર બાકી નથી. બધા ખાતા ક્લિયર છે.';
      return 'No pending Udhar. All accounts are settled.';

    case 'query_customer_pending':
      if (locale === 'hi') return `${name} का ${amtText} बाकी है।`;
      if (locale === 'gu') return `${name}નું ${amtText} બાકી છે.`;
      return `${name} has ${amtText} pending.`;

    case 'query_customer_settled':
      if (locale === 'hi') return `${name} ने पूरा उधार चुका दिया है।`;
      if (locale === 'gu') return `${name} એ ઉધાર ચૂકવી દીધું છે.`;
      return `${name} has cleared the Udhar.`;

    case 'query_customer_not_found':
      if (locale === 'hi') return 'ग्राहक नहीं मिला।';
      if (locale === 'gu') return 'ગ્રાહક મળ્યો નથી.';
      return 'Customer not available.';

    case 'query_customer_no_records':
      if (locale === 'hi') return 'इस ग्राहक का कोई उधार रिकॉर्ड नहीं है।';
      if (locale === 'gu') return 'આ ગ્રાહકનો કોઈ ઉધાર રેકોર્ડ નથી.';
      return 'No Udhar records for this customer.';

    case 'product_not_found':
      if (locale === 'hi') return 'यह प्रोडक्ट आपकी दुकान में नहीं है।';
      if (locale === 'gu') return 'આ પ્રોડક્ટ તમારી દુકાનમાં નથી.';
      return 'Product not found in your store.';
  }
}

/* ---------- Voice loading & selection ---------- */

function primeVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const synth = window.speechSynthesis;
  const voices = synth.getVoices();
  if (voices.length > 0) cachedVoices = voices;
  if (!voicesListenerAttached) {
    voicesListenerAttached = true;
    synth.addEventListener?.('voiceschanged', () => {
      const updated = synth.getVoices();
      if (updated.length > 0) cachedVoices = updated;
    });
  }
  return cachedVoices.length > 0 ? cachedVoices : voices;
}

function getVoicesReady(timeoutMs = 350): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }
  const existing = primeVoices();
  if (existing.length > 0) return Promise.resolve(existing);

  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener?.('voiceschanged', handleChange);
      resolve(primeVoices());
    };
    const handleChange = () => finish();
    synth.addEventListener?.('voiceschanged', handleChange);
    window.setTimeout(finish, timeoutMs);
  });
}

function selectBestVoice(
  voices: SpeechSynthesisVoice[],
  locale: UiLocale,
): SpeechSynthesisVoice | null {
  const target = LOCALE_LANG_TAG[locale].toLowerCase(); // en-in, hi-in, gu-in
  const prefix = target.split('-')[0]; // en, hi, gu

  const exact = voices.find((v) => v.lang.toLowerCase() === target);
  if (exact) return exact;

  // For Gujarati, use the Gemini TTS fallback whenever no gu-IN browser voice exists.
  if (locale === 'gu') {
    return null;
  }

  const sameLang = voices.find((v) => {
    const l = v.lang.toLowerCase();
    return l === prefix || l.startsWith(`${prefix}-`) || l.startsWith(`${prefix}_`);
  });
  return sameLang ?? null;
}

// Eagerly attach voiceschanged listener on module import in browsers
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  primeVoices();
}

/**
 * Pre-generates fixed announcements via Gemini TTS in the background after sign-in,
 * only when the selected language lacks a usable browser speech voice and sound is On.
 */
export async function prewarmAnnouncements(locale: UiLocale): Promise<void> {
  if (typeof window === 'undefined' || !currentSoundEnabled) return;

  const voices = await getVoicesReady(400);
  if (!currentSoundEnabled) return;
  if (selectBestVoice(voices, locale)) return;

  for (const eventKey of FIXED_PREWARM_EVENTS) {
    if (!currentSoundEnabled || currentLocale !== locale) return;
    const text = buildAnnouncementText(eventKey, locale);
    if (!readCachedAudio(locale, text)) {
      await fetchGeminiTtsAudio(text, locale);
    }
  }
}

/**
 * Plays a short soft Web Audio chime, then speaks via:
 *  (a) browser speechSynthesis voice for the selected language (en/hi prefix, exact gu-IN for gu)
 *  (b) server-side Gemini TTS (/api/tts) with in-memory + sessionStorage caching
 *  (c) on-screen toast fallback if both fail
 */
export function announce(eventKey: AnnounceEventKey, params?: AnnounceParams): void {
  if (!currentSoundEnabled) return;
  if (typeof window === 'undefined') return;

  const locale = currentLocale;
  const message = buildAnnouncementText(eventKey, locale, params);
  const langTag = LOCALE_LANG_TAG[locale];

  // Cancel any speech or audio in progress so messages never overlap
  stopAllActivePlayback();
  const seq = announcementSeq;

  // Play soft chime immediately inside the user gesture context (also unlocks AudioContext)
  const chimeMode =
    eventKey === 'product_not_found'
      ? 'alert'
      : eventKey === 'not_understood'
        ? 'error'
        : 'success';
  playSoftChime(chimeMode);

  const hasSpeech = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

  const runGeminiFallback = async () => {
    if (seq !== announcementSeq || !currentSoundEnabled) return;

    const cachedWav = readCachedAudio(locale, message);
    if (cachedWav) {
      const ok = await playWavArrayBuffer(cachedWav, seq);
      if (!ok && seq === announcementSeq) {
        emitToast(message);
      }
      return;
    }

    const controller = new AbortController();
    activeTtsAbort = controller;
    const wav = await fetchGeminiTtsAudio(message, locale, controller.signal);
    if (activeTtsAbort === controller) activeTtsAbort = null;

    if (seq !== announcementSeq || !currentSoundEnabled) return;
    if (!wav) {
      emitToast(message);
      return;
    }

    const ok = await playWavArrayBuffer(wav, seq);
    if (!ok && seq === announcementSeq) {
      emitToast(message);
    }
  };

  const handleWithVoices = (voices: SpeechSynthesisVoice[]) => {
    if (seq !== announcementSeq || !currentSoundEnabled) return;

    const matchedVoice = hasSpeech ? selectBestVoice(voices, locale) : null;
    if (matchedVoice && hasSpeech) {
      // Wait briefly so the soft chime finishes before speech begins
      pendingSpeechTimer = window.setTimeout(() => {
        pendingSpeechTimer = null;
        if (seq !== announcementSeq || !currentSoundEnabled) return;
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(message);
          utterance.lang = matchedVoice.lang || langTag;
          utterance.voice = matchedVoice;
          utterance.rate = 0.95;
          utterance.pitch = 1;
          utterance.volume = 1;
          window.speechSynthesis.speak(utterance);
        } catch {
          void runGeminiFallback();
        }
      }, 260);
      return;
    }

    // No browser voice (e.g. Gujarati without gu-IN): kick off Gemini TTS immediately
    // while chime plays so cached/fast audio starts right after the chime
    const cached = readCachedAudio(locale, message);
    if (cached) {
      pendingSpeechTimer = window.setTimeout(() => {
        pendingSpeechTimer = null;
        void runGeminiFallback();
      }, 260);
    } else {
      void runGeminiFallback();
    }
  };

  const immediateVoices = primeVoices();
  if (immediateVoices.length > 0 || !hasSpeech) {
    handleWithVoices(immediateVoices);
  } else {
    void getVoicesReady(350).then((voices) => {
      handleWithVoices(voices);
    });
  }
}
