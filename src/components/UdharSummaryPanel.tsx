import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownUp,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FileDown,
  FileText,
  Loader2,
  MessageCircle,
  Sparkles,
  UserX,
  Wallet,
  X,
} from 'lucide-react';
import type {
  Bill,
  Customer,
  LedgerEntry,
  StoreProfile,
  UiLocale,
  VoiceQueryResult,
} from '../types/models';
import {
  findMatchingCustomers,
  formatDateShort,
  getClosestCustomers,
  roundMoney,
} from '../lib/validation';
import { formatIndianDateTime, formatINRFull } from '../lib/gst';
import {
  downloadCustomerStatementPDF,
  downloadReminderLetterPDF,
} from '../lib/pdfReceipt';
import {
  buildReminderMessage,
  buildWhatsAppUrl,
  getChitthiDisplayNo,
  getPendingUdharBillsForCustomer,
} from '../lib/udharShare';
import { listCustomerLedger } from '../lib/firestoreService';
import { announce } from '../lib/announcer';

interface UdharSummaryPanelProps {
  uid: string;
  store: StoreProfile;
  customers: Customer[];
  bills: Bill[];
  queryResult: VoiceQueryResult;
  locale: UiLocale;
  onClose: () => void;
  onStartPayment: (customer: Customer) => void;
}

interface QueryCopy {
  title: string;
  aiHeard: string;
  close: string;
  backToAll: string;
  allPendingHeading: (count: number) => string;
  grandTotalPending: string;
  colCustomer: string;
  colPhone: string;
  colPending: string;
  colLastUdhar: string;
  colOldestUnpaid: string;
  viewDetails: string;
  allSettledEmpty: string;
  pickCustomerTitle: string;
  notFoundTitle: string;
  notFoundHeard: (name: string) => string;
  closestMatchesLabel: string;
  totalPurchases: string;
  totalPaid: string;
  currentPending: string;
  settledBadge: string;
  clearedMessage: (name: string) => string;
  lastPaymentDate: string;
  noRecordsMessage: string;
  ledgerTitle: string;
  sortNewest: string;
  sortOldest: string;
  colDateTime: string;
  colType: string;
  colItems: string;
  colDebit: string;
  colCredit: string;
  colBalance: string;
  typeUdharBill: string;
  typePayment: string;
  loadingLedger: string;
  ledgerLoadError: string;
  downloadStatement: string;
  recordPayment: string;
  reminderLetter: string;
  shareWhatsApp: string;
  downloadReminderPdf: string;
  enterPhonePrompt: string;
  invalidPhoneError: string;
  openWhatsApp: string;
  cancel: string;
  reminderModalTitle: string;
}

const QUERY_PANEL_COPY: Record<UiLocale, QueryCopy> = {
  en: {
    title: 'Udhar Summary',
    aiHeard: 'AI Heard',
    close: 'Close',
    backToAll: 'All Udhar Customers',
    allPendingHeading: (count) =>
      `${count} ${count === 1 ? 'Customer' : 'Customers'} with Pending Udhar`,
    grandTotalPending: 'Grand Total Pending',
    colCustomer: 'Customer',
    colPhone: 'Phone',
    colPending: 'Pending Balance',
    colLastUdhar: 'Last Udhar Date',
    colOldestUnpaid: 'Oldest Unpaid Date',
    viewDetails: 'View details',
    allSettledEmpty: 'No pending Udhar. All accounts are settled.',
    pickCustomerTitle: 'Several similar customers matched. Please select one:',
    notFoundTitle: 'Customer not available',
    notFoundHeard: (name) => `Heard: "${name}"`,
    closestMatchesLabel: 'Closest matches in your ledger:',
    totalPurchases: 'Total Purchases',
    totalPaid: 'Total Paid',
    currentPending: 'Current Pending Balance',
    settledBadge: 'Settled',
    clearedMessage: (name) => `${name} has cleared the Udhar. Balance ₹0.`,
    lastPaymentDate: 'Last payment date',
    noRecordsMessage: 'No Udhar records for this customer.',
    ledgerTitle: 'Date-wise Ledger History',
    sortNewest: 'Newest first',
    sortOldest: 'Oldest first',
    colDateTime: 'Date & Time',
    colType: 'Type / Ref',
    colItems: 'Items',
    colDebit: 'Debit (+Udhar)',
    colCredit: 'Credit (Paid)',
    colBalance: 'Balance',
    typeUdharBill: 'Udhar Bill',
    typePayment: 'Payment Received',
    loadingLedger: 'Loading ledger history...',
    ledgerLoadError: 'Could not load ledger entries right now.',
    downloadStatement: 'Download PDF Statement',
    recordPayment: 'Record Payment',
    reminderLetter: 'Reminder Letter',
    shareWhatsApp: 'Share on WhatsApp',
    downloadReminderPdf: 'Download Reminder PDF',
    enterPhonePrompt: 'Enter customer phone number to share on WhatsApp:',
    invalidPhoneError: 'Please enter a valid 10-digit mobile number.',
    openWhatsApp: 'Open WhatsApp',
    cancel: 'Cancel',
    reminderModalTitle: 'Udhar Reminder Letter',
  },
  hi: {
    title: 'उधार सारांश',
    aiHeard: 'AI ने सुना',
    close: 'बंद करें',
    backToAll: 'सभी उधार ग्राहक',
    allPendingHeading: (count) => `${count} ग्राहकों का उधार बाकी है`,
    grandTotalPending: 'कुल बकाया उधार',
    colCustomer: 'ग्राहक',
    colPhone: 'फ़ोन',
    colPending: 'बकाया राशि',
    colLastUdhar: 'आख़िरी उधार तारीख',
    colOldestUnpaid: 'सबसे पुरानी बकाया तारीख',
    viewDetails: 'विवरण देखें',
    allSettledEmpty: 'कोई उधार बाकी नहीं। सभी खाते साफ हैं।',
    pickCustomerTitle: 'मिलते-जुलते कई ग्राहक मिले। कृपया एक चुनें:',
    notFoundTitle: 'ग्राहक उपलब्ध नहीं है',
    notFoundHeard: (name) => `सुना गया नाम: "${name}"`,
    closestMatchesLabel: 'आपके खाते से सबसे मिलते-जुलते नाम:',
    totalPurchases: 'कुल खरीद',
    totalPaid: 'कुल भुगतान',
    currentPending: 'वर्तमान बकाया राशि',
    settledBadge: 'चुक्ता',
    clearedMessage: (name) => `${name} ने उधार चुका दिया है। बकाया ₹0।`,
    lastPaymentDate: 'आख़िरी भुगतान की तारीख',
    noRecordsMessage: 'इस ग्राहक का कोई उधार रिकॉर्ड नहीं है।',
    ledgerTitle: 'तारीख के अनुसार बही खाता',
    sortNewest: 'नया पहले',
    sortOldest: 'पुराना पहले',
    colDateTime: 'तारीख और समय',
    colType: 'प्रकार / नंबर',
    colItems: 'सामान',
    colDebit: 'उधार (Debit)',
    colCredit: 'जमा (Credit)',
    colBalance: 'बकाया बैलेंस',
    typeUdharBill: 'उधार बिल',
    typePayment: 'भुगतान प्राप्त',
    loadingLedger: 'बही खाता लोड हो रहा है...',
    ledgerLoadError: 'अभी बही खाता लोड नहीं हो सका।',
    downloadStatement: 'PDF स्टेटमेंट डाउनलोड',
    recordPayment: 'भुगतान दर्ज करें',
    reminderLetter: 'रिमाइंडर लेटर',
    shareWhatsApp: 'WhatsApp पर भेजें',
    downloadReminderPdf: 'रिमाइंडर PDF डाउनलोड',
    enterPhonePrompt: 'WhatsApp पर भेजने के लिए ग्राहक का फ़ोन नंबर लिखें:',
    invalidPhoneError: 'कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।',
    openWhatsApp: 'WhatsApp खोलें',
    cancel: 'रद्द करें',
    reminderModalTitle: 'उधार रिमाइंडर लेटर',
  },
  gu: {
    title: 'ઉધાર સારાંશ',
    aiHeard: 'AI એ સાંભળ્યું',
    close: 'બંધ કરો',
    backToAll: 'બધા ઉધાર ગ્રાહકો',
    allPendingHeading: (count) => `${count} ગ્રાહકોનું ઉધાર બાકી છે`,
    grandTotalPending: 'કુલ બાકી ઉધાર',
    colCustomer: 'ગ્રાહક',
    colPhone: 'ફોન',
    colPending: 'બાકી રકમ',
    colLastUdhar: 'છેલ્લી ઉધાર તારીખ',
    colOldestUnpaid: 'સૌથી જૂની બાકી તારીખ',
    viewDetails: 'વિગત જુઓ',
    allSettledEmpty: 'કોઈ ઉધાર બાકી નથી. બધા ખાતા ક્લિયર છે.',
    pickCustomerTitle: 'મળતા-જૂળતા ઘણા ગ્રાહકો મળ્યા. કૃપા કરીને એક પસંદ કરો:',
    notFoundTitle: 'ગ્રાહક ઉપલબ્ધ નથી',
    notFoundHeard: (name) => `સાંભળેલું નામ: "${name}"`,
    closestMatchesLabel: 'તમારા ખાતામાં સૌથી નજીકના નામો:',
    totalPurchases: 'કુલ ખરીદી',
    totalPaid: 'કુલ ચુકવણી',
    currentPending: 'હાલની બાકી રકમ',
    settledBadge: 'ચૂકતે',
    clearedMessage: (name) => `${name} એ ઉધાર ચૂકવી દીધું છે. બાકી ₹0.`,
    lastPaymentDate: 'છેલ્લી ચુકવણી તારીખ',
    noRecordsMessage: 'આ ગ્રાહકનો કોઈ ઉધાર રેકોર્ડ નથી.',
    ledgerTitle: 'તારીખ મુજબ ખાતાવહી',
    sortNewest: 'નવું પહેલા',
    sortOldest: 'જૂનું પહેલા',
    colDateTime: 'તારીખ અને સમય',
    colType: 'પ્રકાર / નંબર',
    colItems: 'વસ્તુઓ',
    colDebit: 'ઉધાર (Debit)',
    colCredit: 'જમા (Credit)',
    colBalance: 'બાકી બેલેન્સ',
    typeUdharBill: 'ઉધાર બિલ',
    typePayment: 'ચુકવણી મળી',
    loadingLedger: 'ખાતાવહી લોડ થઈ રહી છે...',
    ledgerLoadError: 'અત્યારે ખાતાવહી લોડ થઈ શકી નથી.',
    downloadStatement: 'PDF સ્ટેટમેન્ટ ડાઉનલોડ',
    recordPayment: 'ચુકવણી નોંધો',
    reminderLetter: 'રિમાઇન્ડર લેટર',
    shareWhatsApp: 'WhatsApp પર મોકલો',
    downloadReminderPdf: 'રિમાઇન્ડર PDF ડાઉનલોડ',
    enterPhonePrompt: 'WhatsApp પર મોકલવા માટે ગ્રાહકનો ફોન નંબર લખો:',
    invalidPhoneError: 'કૃપા કરીને સાચો 10 અંકનો મોબાઇલ નંબર લખો.',
    openWhatsApp: 'WhatsApp ખોલો',
    cancel: 'રદ કરો',
    reminderModalTitle: 'ઉધાર રિમાઇન્ડર લેટર',
  },
};

function getBillDatesForCustomer(customer: Customer, bills: Bill[]) {
  const udharBills = bills
    .filter((b) => b.customerId === customer.id && b.paymentMethod === 'udhar')
    .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));

  if (udharBills.length === 0) {
    return {
      lastUdharDate: '—',
      oldestUnpaidDate: '—',
    };
  }

  const lastUdharDate = formatDateShort(udharBills[0].dateKey);
  let remainingToCover = customer.udharBalance;
  let oldestUnpaidKey = udharBills[udharBills.length - 1].dateKey;
  for (const b of udharBills) {
    oldestUnpaidKey = b.dateKey;
    remainingToCover -= b.total;
    if (remainingToCover <= 0.01) break;
  }

  return {
    lastUdharDate,
    oldestUnpaidDate: customer.udharBalance > 0 ? formatDateShort(oldestUnpaidKey) : '—',
  };
}

function summarizeBillItems(bill: Bill | undefined): string {
  if (!bill || bill.items.length === 0) return '—';
  const parts = bill.items.slice(0, 3).map((it) => `${it.name} (${it.qty} ${it.unit})`);
  if (bill.items.length > 3) {
    parts.push(`+${bill.items.length - 3}`);
  }
  return parts.join(', ');
}

export function UdharSummaryPanel({
  uid,
  store,
  customers,
  bills,
  queryResult,
  locale,
  onClose,
  onStartPayment,
}: UdharSummaryPanelProps) {
  const t = QUERY_PANEL_COPY[locale];

  const [viewMode, setViewMode] = useState<'all' | 'customer'>(
    queryResult.query_type === 'customer_udhar' ? 'customer' : 'all',
  );
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [ambiguousChoices, setAmbiguousChoices] = useState<Customer[]>([]);
  const [notFoundInfo, setNotFoundInfo] = useState<{ spokenName: string; closest: Customer[] } | null>(
    null,
  );

  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(false);
  const [ledgerError, setLedgerError] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  // Reminder / WhatsApp inline state
  const [showReminder, setShowReminder] = useState(false);
  const [reminderLang, setReminderLang] = useState<UiLocale>(locale);
  const [showPhonePrompt, setShowPhonePrompt] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const announcedRef = useRef<string | null>(null);

  const billById = useMemo(() => {
    const map = new Map<string, Bill>();
    for (const b of bills) map.set(b.id, b);
    return map;
  }, [bills]);

  const pendingCustomers = useMemo(
    () =>
      customers
        .filter((c) => c.udharBalance > 0)
        .sort((a, b) => b.udharBalance - a.udharBalance),
    [customers],
  );

  const grandTotalPending = useMemo(
    () => roundMoney(pendingCustomers.reduce((sum, c) => sum + c.udharBalance, 0)),
    [pendingCustomers],
  );

  // Resolve initial query result once on mount / when queryResult changes
  useEffect(() => {
    announcedRef.current = null;
    setShowReminder(false);
    setShowPhonePrompt(false);
    setPhoneError(null);
    setLedgerError(null);
    setLedgerEntries([]);

    if (queryResult.query_type === 'all_udhar' || !queryResult.customer_name) {
      setViewMode('all');
      setSelectedCustomer(null);
      setAmbiguousChoices([]);
      setNotFoundInfo(null);
      return;
    }

    setViewMode('customer');
    const result = findMatchingCustomers(queryResult.customer_name, customers);
    if (result.matches.length === 0) {
      setSelectedCustomer(null);
      setAmbiguousChoices([]);
      setNotFoundInfo({
        spokenName: queryResult.customer_name,
        closest:
          result.closest.length > 0
            ? result.closest
            : getClosestCustomers(queryResult.customer_name, customers, 4),
      });
    } else if (result.ambiguous) {
      setSelectedCustomer(null);
      setAmbiguousChoices(result.matches);
      setNotFoundInfo(null);
    } else {
      setSelectedCustomer(result.matches[0]);
      setAmbiguousChoices([]);
      setNotFoundInfo(null);
    }
  }, [queryResult, customers]);

  // Read-only Firestore ledger load for the selected customer
  useEffect(() => {
    let active = true;
    if (viewMode !== 'customer' || !selectedCustomer) {
      setLedgerEntries([]);
      setLoadingLedger(false);
      return;
    }

    setLoadingLedger(true);
    setLedgerError(null);
    listCustomerLedger(uid, selectedCustomer.id)
      .then((rows) => {
        if (active) setLedgerEntries(rows);
      })
      .catch(() => {
        if (active) setLedgerError(t.ledgerLoadError);
      })
      .finally(() => {
        if (active) setLoadingLedger(false);
      });

    return () => {
      active = false;
    };
  }, [uid, viewMode, selectedCustomer, t.ledgerLoadError]);

  // Trigger short spoken summary once per resolved view (never on error)
  useEffect(() => {
    if (viewMode === 'all') {
      const key = `all:${pendingCustomers.length}:${grandTotalPending}`;
      if (announcedRef.current === key) return;
      announcedRef.current = key;
      if (pendingCustomers.length === 0) {
        announce('query_all_settled');
      } else {
        announce('query_all_pending', {
          count: pendingCustomers.length,
          amount: grandTotalPending,
        });
      }
      return;
    }

    if (notFoundInfo) {
      const key = `notfound:${notFoundInfo.spokenName}`;
      if (announcedRef.current === key) return;
      announcedRef.current = key;
      announce('query_customer_not_found');
      return;
    }

    if (selectedCustomer && !loadingLedger && !ledgerError) {
      const key = `cust:${selectedCustomer.id}:${selectedCustomer.udharBalance}:${ledgerEntries.length}`;
      if (announcedRef.current === key) return;
      announcedRef.current = key;
      const hasHistory = ledgerEntries.length > 0 || selectedCustomer.totalPurchases > 0;
      if (selectedCustomer.udharBalance > 0) {
        announce('query_customer_pending', {
          name: selectedCustomer.name,
          amount: selectedCustomer.udharBalance,
        });
      } else if (hasHistory) {
        announce('query_customer_settled', { name: selectedCustomer.name });
      } else {
        announce('query_customer_no_records');
      }
    }
  }, [
    viewMode,
    pendingCustomers.length,
    grandTotalPending,
    notFoundInfo,
    selectedCustomer,
    loadingLedger,
    ledgerError,
    ledgerEntries.length,
  ]);

  const openCustomerDetails = (customer: Customer) => {
    announcedRef.current = null;
    setViewMode('customer');
    setSelectedCustomer(customer);
    setAmbiguousChoices([]);
    setNotFoundInfo(null);
    setShowReminder(false);
    setShowPhonePrompt(false);
    setPhoneInput(customer.phone || '');
    setPhoneError(null);
  };

  const sortedLedger = useMemo(() => {
    const copy = [...ledgerEntries];
    copy.sort((a, b) => {
      const ta = a.createdAt?.toMillis() ?? 0;
      const tb = b.createdAt?.toMillis() ?? 0;
      return sortOrder === 'newest' ? tb - ta : ta - tb;
    });
    return copy;
  }, [ledgerEntries, sortOrder]);

  const lastPaymentDateText = useMemo(() => {
    const payments = ledgerEntries
      .filter((e) => e.type === 'payment')
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
    if (payments.length === 0) return null;
    const ts = payments[0].createdAt?.toDate ? payments[0].createdAt.toDate() : null;
    return ts ? formatIndianDateTime(ts) : formatDateShort(payments[0].dateKey);
  }, [ledgerEntries]);

  const pendingBillsForSelected = useMemo(
    () => (selectedCustomer ? getPendingUdharBillsForCustomer(selectedCustomer, bills) : []),
    [selectedCustomer, bills],
  );

  const reminderText = useMemo(
    () =>
      selectedCustomer
        ? buildReminderMessage(selectedCustomer, store, pendingBillsForSelected, reminderLang)
        : '',
    [selectedCustomer, store, pendingBillsForSelected, reminderLang],
  );

  const directWaUrl =
    selectedCustomer && selectedCustomer.phone
      ? buildWhatsAppUrl(selectedCustomer.phone, reminderText)
      : null;
  const promptWaUrl = buildWhatsAppUrl(phoneInput, reminderText);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm no-print">
      <div className="paper-card w-full max-w-4xl max-h-[92vh] rounded-2xl overflow-hidden flex flex-col text-[#241710] page-enter">
        {/* Header */}
        <div className="px-6 py-4 bg-[#2b180d] text-[#f6e7c5] flex items-center justify-between border-b-2 border-[#c9973e] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#6e1c24] border border-[#c9973e]/60 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4 text-[#e6ba62]" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-[#e6ba62] truncate">
                {t.title}
              </h2>
              <p className="text-[11px] text-[#d8c5a2]">
                {store.storeName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="text-[#d8c5a2] hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4 bg-[#f4ecdc]">
          {/* AI Heard transcript */}
          {queryResult.transcript && (
            <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#fbf6ec] border border-[#c9973e]/50 text-sm">
              <Sparkles className="w-4 h-4 text-[#6e1c24] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6e1c24] block">
                  {t.aiHeard}
                </span>
                <p className="text-[#241710] font-medium break-words">
                  &ldquo;{queryResult.transcript}&rdquo;
                </p>
              </div>
            </div>
          )}

          {/* Back to all customers link when viewing a specific customer */}
          {viewMode === 'customer' && (
            <button
              type="button"
              onClick={() => {
                announcedRef.current = null;
                setViewMode('all');
                setSelectedCustomer(null);
                setAmbiguousChoices([]);
                setNotFoundInfo(null);
                setShowReminder(false);
                setShowPhonePrompt(false);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6e1c24] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t.backToAll}
            </button>
          )}

          {/* VIEW A: All Pending Udhar Customers */}
          {viewMode === 'all' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#2b180d] text-[#f6e7c5] border border-[#c9973e]/60">
                <div>
                  <p className="text-xs text-[#d8c5a2]">{t.allPendingHeading(pendingCustomers.length)}</p>
                  <p className="font-display text-lg font-bold text-[#e6ba62]">
                    {t.title}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[#d8c5a2]">{t.grandTotalPending}</p>
                  <p className="font-mono text-2xl font-bold text-[#e6ba62] tabular">
                    {formatINRFull(grandTotalPending)}
                  </p>
                </div>
              </div>

              {pendingCustomers.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white border paper-rule text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-[#166534] mx-auto" />
                  <p className="font-semibold text-[#166534] text-sm">{t.allSettledEmpty}</p>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border paper-rule overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#f6e7c5] text-[#2b180d] text-left">
                          <th className="py-2.5 px-3 font-semibold">{t.colCustomer}</th>
                          <th className="py-2.5 px-3 font-semibold">{t.colPhone}</th>
                          <th className="py-2.5 px-3 font-semibold text-right">{t.colPending}</th>
                          <th className="py-2.5 px-3 font-semibold">{t.colLastUdhar}</th>
                          <th className="py-2.5 px-3 font-semibold">{t.colOldestUnpaid}</th>
                          <th className="py-2.5 px-3 font-semibold text-right" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eee5d5]">
                        {pendingCustomers.map((cust) => {
                          const dates = getBillDatesForCustomer(cust, bills);
                          return (
                            <tr key={cust.id} className="hover:bg-[#fbf6ec]">
                              <td className="py-2.5 px-3 font-semibold text-[#241710]">
                                {cust.name}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-xs text-[#665142]">
                                {cust.phone || '—'}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold tabular text-[#6e1c24]">
                                {formatINRFull(cust.udharBalance)}
                              </td>
                              <td className="py-2.5 px-3 text-xs text-[#665142]">
                                {dates.lastUdharDate}
                              </td>
                              <td className="py-2.5 px-3 text-xs text-[#665142]">
                                {dates.oldestUnpaidDate}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => openCustomerDetails(cust)}
                                  className="px-3 py-1.5 rounded-lg bg-[#6e1c24] text-[#f6e7c5] text-xs font-semibold hover:bg-[#4f1218] whitespace-nowrap transition-colors"
                                >
                                  {t.viewDetails}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VIEW B1: Multiple ambiguous matches */}
          {viewMode === 'customer' && ambiguousChoices.length > 0 && (
            <div className="p-5 rounded-2xl bg-white border border-[#c9973e] space-y-3">
              <p className="text-sm font-semibold text-[#2b180d]">{t.pickCustomerTitle}</p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {ambiguousChoices.map((cust) => (
                  <button
                    key={cust.id}
                    type="button"
                    onClick={() => openCustomerDetails(cust)}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#fbf6ec] border paper-rule hover:border-[#6e1c24] text-left transition-colors"
                  >
                    <div>
                      <p className="font-semibold text-sm text-[#241710]">{cust.name}</p>
                      <p className="text-xs font-mono text-[#665142]">{cust.phone || '—'}</p>
                    </div>
                    <span className="text-xs font-semibold text-[#6e1c24]">{t.viewDetails} →</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* VIEW B2: Customer Not Found (NO amounts shown) */}
          {viewMode === 'customer' && notFoundInfo && (
            <div className="p-6 rounded-2xl bg-white border paper-rule space-y-4">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-full bg-[#fee2e2] text-[#991b1b] flex items-center justify-center shrink-0">
                  <UserX className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-display text-xl font-bold text-[#6e1c24]">
                    {t.notFoundTitle}
                  </h3>
                  <p className="text-xs text-[#665142] mt-0.5">
                    {t.notFoundHeard(notFoundInfo.spokenName)}
                  </p>
                </div>
              </div>

              {notFoundInfo.closest.length > 0 && (
                <div className="space-y-2 pt-2 border-t paper-rule">
                  <p className="text-xs font-semibold text-[#665142]">
                    {t.closestMatchesLabel}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {notFoundInfo.closest.map((cust) => (
                      <button
                        key={cust.id}
                        type="button"
                        onClick={() => openCustomerDetails(cust)}
                        className="px-3.5 py-2 rounded-xl bg-[#fbf6ec] border border-[#c9973e]/60 text-xs font-semibold text-[#2b180d] hover:bg-[#f6e7c5] transition-colors"
                      >
                        {cust.name}
                        {cust.phone ? ` · ${cust.phone}` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VIEW B3: Found Customer Details & Date-wise Ledger */}
          {viewMode === 'customer' && selectedCustomer && (
            <div className="space-y-4">
              {/* Customer Header Card */}
              <div className="p-5 rounded-2xl bg-white border paper-rule space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-2xl font-bold text-[#2b180d]">
                        {selectedCustomer.name}
                      </h3>
                      {selectedCustomer.udharBalance <= 0 &&
                        (ledgerEntries.length > 0 || selectedCustomer.totalPurchases > 0) && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#dcfce7] text-[#166534] border border-[#86efac] text-xs font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t.settledBadge}
                          </span>
                        )}
                    </div>
                    <p className="text-xs font-mono text-[#665142] mt-0.5">
                      {selectedCustomer.phone || '—'}
                    </p>
                  </div>
                </div>

                {/* Same summary numbers as Udhar Book */}
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#fbf6ec] border paper-rule">
                    <p className="text-[11px] font-semibold text-[#665142]">{t.totalPurchases}</p>
                    <p className="font-mono text-lg font-bold text-[#241710] tabular mt-0.5">
                      {formatINRFull(selectedCustomer.totalPurchases)}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#fbf6ec] border paper-rule">
                    <p className="text-[11px] font-semibold text-[#665142]">{t.totalPaid}</p>
                    <p className="font-mono text-lg font-bold text-[#166534] tabular mt-0.5">
                      {formatINRFull(selectedCustomer.totalPaid)}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#2b180d] text-[#f6e7c5] border border-[#c9973e]">
                    <p className="text-[11px] font-semibold text-[#d8c5a2]">{t.currentPending}</p>
                    <p className="font-mono text-lg font-bold text-[#e6ba62] tabular mt-0.5">
                      {formatINRFull(selectedCustomer.udharBalance)}
                    </p>
                  </div>
                </div>

                {/* Settled Banner */}
                {selectedCustomer.udharBalance <= 0 &&
                  !loadingLedger &&
                  (ledgerEntries.length > 0 || selectedCustomer.totalPurchases > 0) && (
                    <div className="p-3.5 rounded-xl bg-[#dcfce7] border border-[#86efac] text-[#166534] text-sm">
                      <p className="font-semibold">{t.clearedMessage(selectedCustomer.name)}</p>
                      {lastPaymentDateText && (
                        <p className="text-xs mt-0.5">
                          {t.lastPaymentDate}: <strong>{lastPaymentDateText}</strong>
                        </p>
                      )}
                    </div>
                  )}

                {/* Action buttons reusing existing logic */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={loadingLedger}
                    onClick={() =>
                      downloadCustomerStatementPDF(selectedCustomer, ledgerEntries, store)
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2b180d] text-[#f6e7c5] text-xs font-semibold hover:bg-[#442715] disabled:opacity-60 transition-colors"
                  >
                    <FileDown className="w-3.5 h-3.5 text-[#e6ba62]" />
                    {t.downloadStatement}
                  </button>

                  {selectedCustomer.udharBalance > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => onStartPayment(selectedCustomer)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#6e1c24] text-[#f6e7c5] text-xs font-semibold hover:bg-[#4f1218] transition-colors"
                      >
                        <Wallet className="w-3.5 h-3.5 text-[#e6ba62]" />
                        {t.recordPayment}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setReminderLang(locale);
                          setShowReminder((v) => !v);
                          setShowPhonePrompt(false);
                          setPhoneInput(selectedCustomer.phone || '');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#c9973e] text-[#2b180d] text-xs font-semibold hover:bg-[#f6e7c5] transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#6e1c24]" />
                        {t.reminderLetter}
                      </button>

                      {directWaUrl ? (
                        <a
                          href={directWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#166534] text-white text-xs font-semibold hover:bg-[#14532d] transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          {t.shareWhatsApp}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setPhoneInput('');
                            setPhoneError(null);
                            setShowPhonePrompt(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#166534] text-white text-xs font-semibold hover:bg-[#14532d] transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          {t.shareWhatsApp}
                        </button>
                      )}
                    </>
                  )}
                </div>

                {/* Inline WhatsApp phone prompt if missing */}
                {showPhonePrompt && selectedCustomer.udharBalance > 0 && (
                  <div className="p-3.5 rounded-xl bg-[#fbf6ec] border border-[#c9973e] space-y-2">
                    <p className="text-xs font-semibold text-[#2b180d]">{t.enterPhonePrompt}</p>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="tel"
                        value={phoneInput}
                        onChange={(e) => {
                          setPhoneInput(e.target.value);
                          setPhoneError(null);
                        }}
                        placeholder="9876543210"
                        className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg bg-white border paper-rule text-xs font-mono"
                      />
                      {promptWaUrl ? (
                        <a
                          href={promptWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setShowPhonePrompt(false)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#166534] text-white text-xs font-semibold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          {t.openWhatsApp}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPhoneError(t.invalidPhoneError)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#166534] text-white text-xs font-semibold opacity-70"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          {t.openWhatsApp}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowPhonePrompt(false)}
                        className="px-3 py-1.5 rounded-lg bg-white border paper-rule text-xs text-[#665142]"
                      >
                        {t.cancel}
                      </button>
                    </div>
                    {phoneError && <p className="text-xs text-[#991b1b]">{phoneError}</p>}
                  </div>
                )}

                {/* Inline Reminder Letter preview reusing existing helper & PDF */}
                {showReminder && selectedCustomer.udharBalance > 0 && (
                  <div className="p-4 rounded-xl bg-[#fbf6ec] border border-[#c9973e] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-display text-base font-bold text-[#6e1c24]">
                        {t.reminderModalTitle}
                      </p>
                      <div className="inline-flex rounded-lg bg-white p-0.5 border paper-rule gap-0.5">
                        {(['en', 'hi', 'gu'] as const).map((lang) => (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => setReminderLang(lang)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold uppercase ${
                              reminderLang === lang
                                ? 'bg-[#6e1c24] text-[#f6e7c5]'
                                : 'text-[#665142]'
                            }`}
                          >
                            {lang}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-white border paper-rule text-xs whitespace-pre-wrap leading-relaxed">
                      {reminderText}
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          downloadReminderLetterPDF(
                            selectedCustomer,
                            store,
                            pendingBillsForSelected,
                            reminderLang,
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#6e1c24] text-[#f6e7c5] text-xs font-semibold hover:bg-[#4f1218]"
                      >
                        <FileDown className="w-3.5 h-3.5 text-[#e6ba62]" />
                        {t.downloadReminderPdf}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Date-wise Ledger Table */}
              <div className="p-5 rounded-2xl bg-white border paper-rule space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display text-lg font-bold text-[#2b180d]">
                    {t.ledgerTitle}
                  </h4>
                  {ledgerEntries.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSortOrder((o) => (o === 'newest' ? 'oldest' : 'newest'))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#fbf6ec] border paper-rule text-xs font-semibold text-[#2b180d] hover:border-[#c9973e]"
                    >
                      <ArrowDownUp className="w-3.5 h-3.5 text-[#6e1c24]" />
                      {sortOrder === 'newest' ? t.sortNewest : t.sortOldest}
                    </button>
                  )}
                </div>

                {loadingLedger ? (
                  <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#665142]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#6e1c24]" />
                    {t.loadingLedger}
                  </div>
                ) : ledgerError ? (
                  <p className="p-3 rounded-lg bg-[#fee2e2] text-[#991b1b] text-xs">
                    {ledgerError}
                  </p>
                ) : ledgerEntries.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#665142]">{t.noRecordsMessage}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-[#f6e7c5] text-[#2b180d] text-left">
                          <th className="py-2 px-2.5 font-semibold whitespace-nowrap">{t.colDateTime}</th>
                          <th className="py-2 px-2.5 font-semibold">{t.colType}</th>
                          <th className="py-2 px-2.5 font-semibold">{t.colItems}</th>
                          <th className="py-2 px-2.5 font-semibold text-right">{t.colDebit}</th>
                          <th className="py-2 px-2.5 font-semibold text-right">{t.colCredit}</th>
                          <th className="py-2 px-2.5 font-semibold text-right">{t.colBalance}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eee5d5]">
                        {sortedLedger.map((entry) => {
                          const matchedBill =
                            entry.type === 'bill' ? billById.get(entry.refId) : undefined;
                          const refNo =
                            entry.type === 'bill'
                              ? entry.chitthiNo ||
                                (matchedBill ? getChitthiDisplayNo(matchedBill) : '')
                              : '';
                          const ts = entry.createdAt?.toDate ? entry.createdAt.toDate() : null;
                          const dateStr = ts
                            ? formatIndianDateTime(ts)
                            : formatDateShort(entry.dateKey);

                          return (
                            <tr key={entry.id} className="hover:bg-[#fbf6ec]">
                              <td className="py-2.5 px-2.5 font-mono text-[11px] text-[#665142] whitespace-nowrap">
                                {dateStr}
                              </td>
                              <td className="py-2.5 px-2.5">
                                <span
                                  className={`font-semibold ${
                                    entry.type === 'payment'
                                      ? 'text-[#166534]'
                                      : 'text-[#6e1c24]'
                                  }`}
                                >
                                  {entry.type === 'payment' ? t.typePayment : t.typeUdharBill}
                                </span>
                                {refNo && (
                                  <span className="ml-1.5 font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#f6e7c5] text-[#6e1c24] border border-[#c9973e]/40">
                                    {refNo}
                                  </span>
                                )}
                                <div className="text-[10px] uppercase text-[#665142]">
                                  {entry.paymentMethod}
                                </div>
                              </td>
                              <td className="py-2.5 px-2.5 text-[#4d3b2e] max-w-[220px]">
                                {entry.type === 'bill'
                                  ? summarizeBillItems(matchedBill)
                                  : entry.description || '—'}
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-mono tabular text-[#6e1c24] whitespace-nowrap">
                                {entry.debit > 0 ? formatINRFull(entry.debit) : '—'}
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-mono tabular text-[#166534] whitespace-nowrap">
                                {entry.credit > 0 ? formatINRFull(entry.credit) : '—'}
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-mono tabular font-bold text-[#241710] whitespace-nowrap">
                                {formatINRFull(entry.balanceAfter)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#fbf6ec] border-t paper-rule flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#2b180d] text-[#f6e7c5] text-xs sm:text-sm font-semibold hover:bg-[#442715] transition-colors"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
