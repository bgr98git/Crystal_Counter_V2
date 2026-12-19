import type { UiLocale } from '../types/models';

interface LocaleCopy {
  tabs: {
    counter: string;
    udhar: string;
    today: string;
    dashboard: string;
    products: string;
    about: string;
  };
  signOut: string;
  settings: string;
  speakBill: string;
  stop: string;
  understanding: string;
  parse: string;
  cash: string;
  upi: string;
  udhar: string;
  reviewSave: string;
  confirmSave: string;
  downloadPdf: string;
  print: string;
  billReady: string;
  newBill: string;
  clearSlip: string;
  customerName: string;
  grandTotal: string;
  taxableValue: string;
  totalTax: string;
  roundOff: string;
  pendingUdhar: string;
  todaysSales: string;
  loginTitle: string;
  loginSubtitle: string;
  continueGoogle: string;
}

export const UI_COPY: Record<UiLocale, LocaleCopy> = {
  en: {
    tabs: {
      counter: 'Counter',
      udhar: 'Udhar Book',
      today: "Today's Summary",
      dashboard: 'Dashboard',
      products: 'Products',
      about: 'About',
    },
    signOut: 'Logout',
    settings: 'Store Settings',
    speakBill: 'Speak Bill',
    stop: 'Stop',
    understanding: 'Listening...',
    parse: 'Parse',
    cash: 'Cash',
    upi: 'UPI',
    udhar: 'Udhar',
    reviewSave: 'Approve & Save Bill',
    confirmSave: 'Confirm & Generate Bill',
    downloadPdf: 'Download PDF',
    print: 'Print',
    billReady: 'Bill Ready',
    newBill: 'New Bill',
    clearSlip: 'Clear Slip',
    customerName: 'Customer Name',
    grandTotal: 'Grand Total',
    taxableValue: 'Taxable Value',
    totalTax: 'Total GST',
    roundOff: 'Round Off',
    pendingUdhar: 'Pending Udhar',
    todaysSales: "Today's Sales",
    loginTitle: 'Crystal Counter',
    loginSubtitle: 'Voice billing & Bahi Khata ledger for your shop',
    continueGoogle: 'Continue with Google',
  },
  hi: {
    tabs: {
      counter: 'काउंटर',
      udhar: 'उधार बही',
      today: 'आज का सारांश',
      dashboard: 'डैशबोर्ड',
      products: 'सामान सूची',
      about: 'हमारे बारे में',
    },
    signOut: 'लॉग आउट',
    settings: 'दुकान सेटिंग्स',
    speakBill: 'बोलकर बिल बनाएं',
    stop: 'रोकें',
    understanding: 'समझ रहे हैं...',
    parse: 'बिल बनाएं',
    cash: 'नकद',
    upi: 'UPI',
    udhar: 'उधार',
    reviewSave: 'बिल जांचें और सेव करें',
    confirmSave: 'पुष्टि करें और बिल बनाएं',
    downloadPdf: 'PDF डाउनलोड',
    print: 'प्रिंट करें',
    billReady: 'बिल तैयार है',
    newBill: 'नया बिल',
    clearSlip: 'पर्ची साफ करें',
    customerName: 'ग्राहक का नाम',
    grandTotal: 'कुल राशि',
    taxableValue: 'कर योग्य राशि',
    totalTax: 'कुल GST',
    roundOff: 'राउंड ऑफ',
    pendingUdhar: 'बकाया उधार',
    todaysSales: 'आज की बिक्री',
    loginTitle: 'Crystal Counter',
    loginSubtitle: 'आपकी दुकान के लिए वॉइस बिलिंग और डिजिटल बही खाता',
    continueGoogle: 'Google से आगे बढ़ें',
  },
  gu: {
    tabs: {
      counter: 'કાઉન્ટર',
      udhar: 'ઉધાર ખાતું',
      today: 'આજનો સારાંશ',
      dashboard: 'ડેશબોર્ડ',
      products: 'વસ્તુઓની યાદી',
      about: 'અમારા વિશે',
    },
    signOut: 'લોગ આઉટ',
    settings: 'દુકાન સેટિંગ્સ',
    speakBill: 'બોલીને બિલ બનાવો',
    stop: 'રોકો',
    understanding: 'સમજી રહ્યા છીએ...',
    parse: 'બિલ બનાવો',
    cash: 'રોકડા',
    upi: 'UPI',
    udhar: 'ઉધાર',
    reviewSave: 'બિલ ચકાસો અને સાચવો',
    confirmSave: 'કન્ફર્મ કરી બિલ બનાવો',
    downloadPdf: 'PDF ડાઉનલોડ',
    print: 'પ્રિન્ટ કરો',
    billReady: 'બિલ તૈયાર છે',
    newBill: 'નવું બિલ',
    clearSlip: 'પર્ચી સાફ કરો',
    customerName: 'ગ્રાહકનું નામ',
    grandTotal: 'કુલ રકમ',
    taxableValue: 'કરપાત્ર રકમ',
    totalTax: 'કુલ GST',
    roundOff: 'રાઉન્ડ ઓફ',
    pendingUdhar: 'બાકી ઉધાર',
    todaysSales: 'આજનું વેચાણ',
    loginTitle: 'Crystal Counter',
    loginSubtitle: 'તમારી દુકાન માટે વોઇસ બિલિંગ અને ડિજિટલ બહી ખાતું',
    continueGoogle: 'Google થી ચાલુ રાખો',
  },
};

export function playCounterChime(enabled: boolean, kind: 'tap' | 'mic' | 'success' | 'error') {
  if (!enabled) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'success') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.08);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.16);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.34);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } else if (kind === 'mic') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(620, ctx.currentTime + 0.09);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } else if (kind === 'error') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, ctx.currentTime);
      osc.frequency.setValueAtTime(220, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.07, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      gain.gain.setValueAtTime(0.03, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
      osc.start();
      osc.stop(ctx.currentTime + 0.07);
    }
  } catch {
    // ignore Web Audio autoplay restrictions
  }
}
