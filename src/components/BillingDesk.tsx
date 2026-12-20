import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Banknote,
  BookOpen,
  Check,
  Mic,
  Plus,
  RotateCcw,
  Search,
  Send,
  Smartphone,
  Square,
  Trash2,
} from 'lucide-react';
import type {
  Bill,
  BillItem,
  Customer,
  LanguageCode,
  PaymentMethod,
  Product,
  SettlementMethod,
  StoreProfile,
  UiLocale,
  UnitType,
  VoiceErrorResult,
  VoiceParseResult,
  VoicePaymentResult,
  VoiceQueryResult,
  VoiceSaleItem,
} from '../types/models';
import {
  findOriginalSpokenWord,
  getClosestCustomers,
  matchCustomerByName,
  matchProductByName,
  roundMoney,
} from '../lib/validation';
import { announce } from '../lib/announcer';
import {
  amountToIndianWords,
  calculateBillGst,
  FIXED_GST_RATE,
  formatIndianDateTime,
  formatINRFull,
} from '../lib/gst';
import { playCounterChime, UI_COPY } from '../lib/i18n';
import { BillReadyModal } from './BillReadyModal';
import { UdharSummaryPanel } from './UdharSummaryPanel';
import {
  ProductNotFoundPanel,
  type MissingProductItem,
} from './ProductNotFoundPanel';
import {
  buildUnitMismatchWarning,
  checkUnrealisticLine,
  QUANTITY_WARNING_COPY,
  resolveSpokenQuantity,
  type QuantityWarning,
} from '../lib/quantityGuard';

interface UnmatchedItem extends VoiceSaleItem {
  tempId: string;
}

interface BillingDeskProps {
  uid: string;
  store: StoreProfile;
  products: Product[];
  customers: Customer[];
  bills: Bill[];
  todaysSales: number;
  totalUdhar: number;
  locale: UiLocale;
  soundEnabled: boolean;
  now: Date;
  onSaveBill: (params: {
    customerName: string;
    customerPhone?: string;
    customerGstin?: string;
    existingCustomer: Customer | null;
    items: BillItem[];
    paymentMethod: PaymentMethod;
    gstInclusive: boolean;
    isInterState: boolean;
    transcript: string;
    language: LanguageCode;
    promiseDate?: string;
  }) => Promise<Bill>;
  onRecordPayment: (params: {
    customer: Customer;
    amount: number;
    paymentMethod: SettlementMethod;
    note: string;
  }) => Promise<void>;
  onOpenLedgerForCustomer: (customerId: string) => void;
  onLoadSamples: () => Promise<void>;
  seeding: boolean;
  onOpenAddProductForMissing?: (payload: {
    name: string;
    aliases: string;
    unit: UnitType | null;
    transcript: string;
  }) => void;
  retryTranscript?: string | null;
  retryProductAdded?: boolean;
  onDismissRetry?: () => void;
}

const EXAMPLE_COMMANDS = [
  'Rameshbhai 2 kg sugar ane 2 packet Maggie lai gya',
  'सुनीता बेन ने एक किलो चावल और आधा किलो दाल ली, उधार में लिखना',
  'Rameshbhai 100 rupiya jama karya cash ma',
];

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read audio recording.'));
    reader.readAsDataURL(blob);
  });
}

export function BillingDesk({
  uid,
  store,
  products,
  customers,
  bills,
  todaysSales,
  totalUdhar,
  locale,
  soundEnabled,
  now,
  onSaveBill,
  onRecordPayment,
  onOpenLedgerForCustomer,
  onLoadSamples,
  seeding,
  onOpenAddProductForMissing,
  retryTranscript,
  retryProductAdded,
  onDismissRetry,
}: BillingDeskProps) {
  const copy = UI_COPY[locale];

  // Voice recorder state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [processingVoice, setProcessingVoice] = useState(false);
  const [commandText, setCommandText] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [unclearResult, setUnclearResult] = useState<VoiceErrorResult | null>(null);
  const [lastTranscript, setLastTranscript] = useState('');
  const [lastLanguage, setLastLanguage] = useState<LanguageCode>(store.defaultLanguage);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  // Active bill clipboard state
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [billItems, setBillItems] = useState<BillItem[]>([]);
  const [unmatchedItems, setUnmatchedItems] = useState<UnmatchedItem[]>([]);
  const [quantityNotes, setQuantityNotes] = useState<Record<string, { text: string; approx?: boolean }>>({});
  const [unitMismatchWarnings, setUnitMismatchWarnings] = useState<Record<string, QuantityWarning>>({});
  const [approvedQtyOverrides, setApprovedQtyOverrides] = useState<Record<string, number>>({});
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [promiseDate, setPromiseDate] = useState('');
  const [confirmStep, setConfirmStep] = useState(false);
  const [savingBill, setSavingBill] = useState(false);
  const [readyBill, setReadyBill] = useState<Bill | null>(null);
  const [billError, setBillError] = useState<string | null>(null);

  // Voice payment settlement state
  const [pendingPayment, setPendingPayment] = useState<VoicePaymentResult | null>(null);
  const [paymentCustomerId, setPaymentCustomerId] = useState('');
  const [paymentAmountInput, setPaymentAmountInput] = useState('');
  const [paymentModeInput, setPaymentModeInput] = useState<SettlementMethod>('cash');
  const [paymentNotFound, setPaymentNotFound] = useState<{
    spokenName: string;
    suggestions: Customer[];
    result: VoicePaymentResult;
  } | null>(null);
  const [paymentNoBalanceCustomer, setPaymentNoBalanceCustomer] = useState<Customer | null>(null);
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentSavedMessage, setPaymentSavedMessage] = useState<string | null>(null);
  const [activeQueryResult, setActiveQueryResult] = useState<VoiceQueryResult | null>(null);
  const [missingProductModal, setMissingProductModal] = useState<{
    missingItems: MissingProductItem[];
    foundItems: BillItem[];
    qtyNotes: Record<string, { text: string; approx?: boolean }>;
    mismatches: Record<string, QuantityWarning>;
    customerName: string | null;
    customerPhone: string;
    customerGstin: string;
    paymentMethod: PaymentMethod | null;
    transcript: string;
    language: LanguageCode;
  } | null>(null);

  // Quick product search
  const [productSearch, setProductSearch] = useState('');

  const gstInclusive = true;

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const matchedCustomer = useMemo(() => {
    if (!customerName.trim()) return null;
    return matchCustomerByName(customerName, customers);
  }, [customerName, customers]);

  useEffect(() => {
    if (matchedCustomer) {
      if (!customerPhone && matchedCustomer.phone) setCustomerPhone(matchedCustomer.phone);
      if (!customerGstin && matchedCustomer.gstin) setCustomerGstin(matchedCustomer.gstin);
    }
  }, [matchedCustomer, customerPhone, customerGstin]);

  const gstCalc = useMemo(() => calculateBillGst(billItems), [billItems]);

  const activeQuantityWarnings = useMemo(() => {
    const warnings: QuantityWarning[] = [];
    for (const item of billItems) {
      if (item.qty <= 0) continue;
      const mismatch = unitMismatchWarnings[item.productId];
      if (mismatch) {
        warnings.push({
          ...mismatch,
          currentQty: item.qty,
          amount: roundMoney(item.qty * item.price),
        });
        continue;
      }
      if (approvedQtyOverrides[item.productId] === item.qty) continue;
      const prod = products.find((p) => p.id === item.productId);
      const unrealistic = checkUnrealisticLine({
        productId: item.productId,
        productName: item.name,
        qty: item.qty,
        unit: item.unit,
        price: item.price,
        stock: prod?.stock,
        locale,
      });
      if (unrealistic) warnings.push(unrealistic);
    }
    return warnings;
  }, [billItems, unitMismatchWarnings, approvedQtyOverrides, products, locale]);

  const pendingUdharCustomers = useMemo(
    () =>
      [...customers]
        .filter((c) => c.udharBalance > 0)
        .sort((a, b) => b.udharBalance - a.udharBalance)
        .slice(0, 6),
    [customers],
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.normalizedName.includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.aliases.some((a) => a.toLowerCase().includes(q)),
    );
  }, [products, productSearch]);

  const addProductToBill = (product: Product, qty = 1) => {
    playCounterChime(soundEnabled, 'tap');
    setPaymentSavedMessage(null);
    setConfirmStep(false);
    setPendingPayment(null);
    setPaymentNotFound(null);
    setPaymentNoBalanceCustomer(null);
    setBillError(null);
    setBillItems((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id);
      if (idx >= 0) {
        const nextQty = roundMoney(prev[idx].qty + qty);
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          qty: nextQty,
          amount: roundMoney(nextQty * product.price),
          gstRate: FIXED_GST_RATE,
          hsnCode: '',
        };
        return copy;
      }
      if (prev.length >= 30) return prev;
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          qty: roundMoney(qty),
          unit: product.unit,
          price: product.price,
          amount: roundMoney(qty * product.price),
          gstRate: FIXED_GST_RATE,
          hsnCode: '',
        },
      ];
    });
  };

  const updateLineQty = (productId: string, rawQty: string) => {
    const num = Number(rawQty);
    setConfirmStep(false);
    setUnitMismatchWarnings((prev) => {
      if (!(productId in prev)) return prev;
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    setApprovedQtyOverrides((prev) => {
      if (!(productId in prev)) return prev;
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    if (!Number.isFinite(num) || num <= 0) {
      setBillItems((prev) =>
        prev.map((it) => (it.productId === productId ? { ...it, qty: 0, amount: 0 } : it)),
      );
      return;
    }
    setBillItems((prev) =>
      prev.map((it) =>
        it.productId === productId
          ? { ...it, qty: roundMoney(num), amount: roundMoney(num * it.price) }
          : it,
      ),
    );
  };

  const applySuggestedQty = (productId: string, qty: number) => {
    setConfirmStep(false);
    setBillError(null);
    setUnitMismatchWarnings((prev) => {
      if (!(productId in prev)) return prev;
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    setApprovedQtyOverrides((prev) => {
      if (!(productId in prev)) return prev;
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    setBillItems((prev) =>
      prev.map((it) =>
        it.productId === productId
          ? { ...it, qty: Math.round(qty * 1000) / 1000, amount: roundMoney(qty * it.price) }
          : it,
      ),
    );
  };

  const keepWarningQty = (productId: string, qty: number) => {
    setBillError(null);
    setUnitMismatchWarnings((prev) => {
      if (!(productId in prev)) return prev;
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    setApprovedQtyOverrides((prev) => ({ ...prev, [productId]: qty }));
  };

  const removeLine = (productId: string) => {
    setConfirmStep(false);
    setBillItems((prev) => prev.filter((it) => it.productId !== productId));
    setQuantityNotes((prev) => {
      if (!(productId in prev)) return prev;
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    setUnitMismatchWarnings((prev) => {
      if (!(productId in prev)) return prev;
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    setApprovedQtyOverrides((prev) => {
      if (!(productId in prev)) return prev;
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  };

  const mapUnmatchedToProduct = (tempId: string, productId: string) => {
    const unmatched = unmatchedItems.find((u) => u.tempId === tempId);
    const product = products.find((p) => p.id === productId);
    if (!unmatched || !product) return;
    const resolved = resolveSpokenQuantity(unmatched.qty, unmatched.unit, product.unit);
    addProductToBill(product, resolved.qty);
    if (resolved.convertedFrom) {
      setQuantityNotes((prev) => ({
        ...prev,
        [product.id]: {
          text: `${QUANTITY_WARNING_COPY[locale].convertedPrefix} ${resolved.convertedFrom}`,
          approx: resolved.approxCrossMeasure,
        },
      }));
    }
    if (resolved.unitMismatch) {
      setUnitMismatchWarnings((prev) => ({
        ...prev,
        [product.id]: buildUnitMismatchWarning({
          product,
          spokenQty: resolved.unitMismatch!.spokenQty,
          spokenUnit: resolved.unitMismatch!.spokenUnit,
          locale,
        }),
      }));
    }
    setUnmatchedItems((prev) => prev.filter((u) => u.tempId !== tempId));
  };

  const dismissUnmatched = (tempId: string) => {
    setUnmatchedItems((prev) => prev.filter((u) => u.tempId !== tempId));
  };

  const resetBillDesk = () => {
    setCustomerName('');
    setCustomerPhone('');
    setCustomerGstin('');
    setBillItems([]);
    setUnmatchedItems([]);
    setQuantityNotes({});
    setUnitMismatchWarnings({});
    setApprovedQtyOverrides({});
    setPaymentMethod('cash');
    setPromiseDate('');
    setConfirmStep(false);
    setBillError(null);
    setUnclearResult(null);
    setVoiceError(null);
    setLastTranscript('');
    setPendingPayment(null);
    setPaymentNotFound(null);
    setPaymentNoBalanceCustomer(null);
    setPaymentSavedMessage(null);
  };

  const openPaymentConfirmation = (customer: Customer, data: VoicePaymentResult) => {
    setPaymentNotFound(null);
    setBillError(null);
    setPaymentSavedMessage(null);

    if (customer.udharBalance <= 0) {
      playCounterChime(soundEnabled, 'error');
      setPendingPayment(null);
      setPaymentNoBalanceCustomer(customer);
      return;
    }

    const prefillAmount =
      data.settle_full || data.amount === null
        ? roundMoney(customer.udharBalance)
        : roundMoney(data.amount);

    setPaymentNoBalanceCustomer(null);
    setPendingPayment(data);
    setPaymentCustomerId(customer.id);
    setPaymentAmountInput(String(prefillAmount));
    setPaymentModeInput(data.payment_method ?? 'cash');
    setBillItems([]);
    setUnmatchedItems([]);
    setConfirmStep(false);
  };

  const applyParsedVoiceResult = (data: VoiceParseResult) => {
    setUnclearResult(null);
    setVoiceError(null);
    setPaymentSavedMessage(null);
    setPaymentNotFound(null);
    setPaymentNoBalanceCustomer(null);
    setBillError(null);

    if (data.intent === 'error') {
      announce('not_understood');
      setLastTranscript(data.transcript ?? '');
      setUnclearResult(data);
      return;
    }

    setLastTranscript(data.transcript);
    setLastLanguage(data.language);

    if (data.intent === 'query') {
      setActiveQueryResult(data);
      return;
    }

    if (data.intent === 'payment') {
      const cust = matchCustomerByName(data.customer_name, customers);
      if (!cust) {
        playCounterChime(soundEnabled, 'error');
        setPendingPayment(null);
        setPaymentNotFound({
          spokenName: data.customer_name,
          suggestions: getClosestCustomers(data.customer_name, customers, 4),
          result: data,
        });
        return;
      }
      if (cust.udharBalance <= 0) {
        playCounterChime(soundEnabled, 'error');
        setPendingPayment(null);
        setPaymentNoBalanceCustomer(cust);
        return;
      }
      playCounterChime(soundEnabled, 'success');
      openPaymentConfirmation(cust, data);
      return;
    }

    // Sale intent: match every item strictly against the store catalogue first
    const newBillLines: BillItem[] = [];
    const newMissingItems: MissingProductItem[] = [];
    const newQtyNotes: Record<string, { text: string; approx?: boolean }> = {};
    const newMismatches: Record<string, QuantityWarning> = {};

    const resolvedCustomer = data.customer_name
      ? matchCustomerByName(data.customer_name, customers)
      : null;

    for (const spoken of data.items) {
      const found = matchProductByName(spoken.name, products);
      if (found) {
        const resolved = resolveSpokenQuantity(spoken.qty, spoken.unit, found.unit);
        if (resolved.convertedFrom) {
          newQtyNotes[found.id] = {
            text: `${QUANTITY_WARNING_COPY[locale].convertedPrefix} ${resolved.convertedFrom}`,
            approx: resolved.approxCrossMeasure,
          };
        }
        if (resolved.unitMismatch) {
          newMismatches[found.id] = buildUnitMismatchWarning({
            product: found,
            spokenQty: resolved.unitMismatch.spokenQty,
            spokenUnit: resolved.unitMismatch.spokenUnit,
            locale,
          });
        }
        const existingIdx = newBillLines.findIndex((i) => i.productId === found.id);
        if (existingIdx >= 0) {
          const nextQty = Math.round((newBillLines[existingIdx].qty + resolved.qty) * 1000) / 1000;
          newBillLines[existingIdx] = {
            ...newBillLines[existingIdx],
            qty: nextQty,
            amount: roundMoney(nextQty * found.price),
          };
        } else {
          newBillLines.push({
            productId: found.id,
            name: found.name,
            qty: resolved.qty,
            unit: found.unit,
            price: found.price,
            amount: roundMoney(resolved.qty * found.price),
            gstRate: FIXED_GST_RATE,
            hsnCode: '',
          });
        }
      } else {
        newMissingItems.push({
          tempId: `um_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          englishName: spoken.name,
          originalWord: findOriginalSpokenWord(spoken.name, data.transcript),
          qty: spoken.qty,
          unit: spoken.unit,
        });
      }
    }

    // If ANY item is missing from the store catalogue, do NOT open bill confirmation or save anything.
    if (newMissingItems.length > 0) {
      announce('product_not_found');
      setPendingPayment(null);
      setConfirmStep(false);
      setMissingProductModal({
        missingItems: newMissingItems,
        foundItems: newBillLines.slice(0, 30),
        qtyNotes: newQtyNotes,
        mismatches: newMismatches,
        customerName: resolvedCustomer ? resolvedCustomer.name : data.customer_name,
        customerPhone: resolvedCustomer?.phone || '',
        customerGstin: resolvedCustomer?.gstin || '',
        paymentMethod: data.payment_method,
        transcript: data.transcript,
        language: data.language,
      });
      return;
    }

    // All items found — keep exact existing sale flow untouched
    playCounterChime(soundEnabled, 'success');
    setMissingProductModal(null);
    setPendingPayment(null);
    setConfirmStep(false);
    if (data.customer_name) {
      setCustomerName(resolvedCustomer ? resolvedCustomer.name : data.customer_name);
      if (resolvedCustomer?.phone) setCustomerPhone(resolvedCustomer.phone);
      if (resolvedCustomer?.gstin) setCustomerGstin(resolvedCustomer.gstin);
    }
    if (data.payment_method) {
      setPaymentMethod(data.payment_method);
    }

    setBillItems(newBillLines.slice(0, 30));
    setUnmatchedItems([]);
    setQuantityNotes(newQtyNotes);
    setUnitMismatchWarnings(newMismatches);
    setApprovedQtyOverrides({});
  };

  const sendToGemini = async (payload: {
    text?: string;
    audioBase64?: string;
    mimeType?: string;
  }) => {
    setProcessingVoice(true);
    setVoiceError(null);
    setUnclearResult(null);
    setPaymentNotFound(null);
    setPaymentNoBalanceCustomer(null);
    try {
      const response = await fetch('/api/voice/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          catalogNames: products.map((p) => p.name),
        }),
      });
      const json = (await response.json()) as VoiceParseResult & { error?: string };
      if (!response.ok) {
        playCounterChime(soundEnabled, 'error');
        setVoiceError(json.error || 'Could not process voice command.');
        return;
      }
      applyParsedVoiceResult(json);
    } catch (error) {
      playCounterChime(soundEnabled, 'error');
      setVoiceError(
        error instanceof Error ? error.message : 'Network error reaching the billing assistant.',
      );
    } finally {
      setProcessingVoice(false);
    }
  };

  const startRecording = async () => {
    setVoiceError(null);
    setUnclearResult(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError(
        'Microphone recording is not supported in this browser. Type your command below instead.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = async () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setRecording(false);
        setRecordSeconds(0);

        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size < 400) {
          setVoiceError('Recording was too short. Please tap the mic and speak clearly.');
          return;
        }
        const audioBase64 = await blobToBase64(blob);
        await sendToGemini({ audioBase64, mimeType });
      };

      recorder.start();
      playCounterChime(soundEnabled, 'mic');
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setVoiceError(
        'Microphone permission denied. Please allow mic access or type the command below.',
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleTextCommandSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!commandText.trim() || processingVoice) return;
    void sendToGemini({ text: commandText.trim() });
  };

  const handleConfirmBill = async () => {
    setBillError(null);
    const validLines = billItems.filter((it) => it.qty > 0);
    if (validLines.length === 0) {
      setBillError('Add at least one product with quantity greater than 0.');
      return;
    }
    if (unmatchedItems.length > 0) {
      setBillError('Please match or remove the unrecognized spoken items above before saving.');
      return;
    }
    if (activeQuantityWarnings.length > 0) {
      setBillError(QUANTITY_WARNING_COPY[locale].resolveBeforeSave);
      return;
    }
    if (!confirmStep) {
      setConfirmStep(true);
      return;
    }
    setSavingBill(true);
    try {
      const created = await onSaveBill({
        customerName: customerName.trim() || 'Walk-in Customer',
        customerPhone: customerPhone.trim(),
        customerGstin: customerGstin.trim().toUpperCase(),
        existingCustomer: matchedCustomer,
        items: validLines,
        paymentMethod,
        gstInclusive,
        isInterState: false,
        transcript: lastTranscript,
        language: lastLanguage,
        promiseDate: paymentMethod === 'udhar' ? promiseDate : '',
      });
      if (created.paymentMethod === 'udhar') {
        announce('udhar_saved', { name: created.customerName, amount: created.total });
      } else {
        announce('bill_saved', { amount: created.total });
      }
      setReadyBill(created);
      setBillItems([]);
      setQuantityNotes({});
      setUnitMismatchWarnings({});
      setApprovedQtyOverrides({});
      setPromiseDate('');
      setConfirmStep(false);
      setCommandText('');
      setLastTranscript('');
    } catch (err) {
      playCounterChime(soundEnabled, 'error');
      setBillError(err instanceof Error ? err.message : 'Failed to save bill.');
    } finally {
      setSavingBill(false);
    }
  };

  const selectedPaymentCustomer = useMemo(
    () => customers.find((c) => c.id === paymentCustomerId) ?? null,
    [customers, paymentCustomerId],
  );

  const parsedPaymentAmount = useMemo(() => {
    const num = Number(paymentAmountInput);
    return Number.isFinite(num) && num > 0 ? roundMoney(num) : 0;
  }, [paymentAmountInput]);

  const handleConfirmVoicePayment = async () => {
    const customer = selectedPaymentCustomer;
    const amount = Number(paymentAmountInput);
    if (!customer) {
      setBillError('Please select an existing customer to settle their Udhar.');
      return;
    }
    if (customer.udharBalance <= 0) {
      setBillError('No pending Udhar for this customer.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setBillError('Enter a valid payment amount greater than 0.');
      return;
    }
    setSavingPayment(true);
    setBillError(null);
    try {
      await onRecordPayment({
        customer,
        amount,
        paymentMethod: paymentModeInput,
        note: lastTranscript || 'Voice payment entry',
      });
      announce('payment_received', { name: customer.name, amount });
      setPaymentSavedMessage(
        `Recorded ${formatINRFull(amount)} ${paymentModeInput.toUpperCase()} payment from ${customer.name}.`,
      );
      setPendingPayment(null);
      setCommandText('');
      setLastTranscript('');
    } catch (err) {
      setBillError(err instanceof Error ? err.message : 'Failed to record payment.');
    } finally {
      setSavingPayment(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <>
      <div className="grid lg:grid-cols-12 gap-6 items-start page-enter">
        {/* Main Column: Voice Strip + Clipboard Bill Slip */}
        <div className="lg:col-span-8 space-y-5">
          {/* Glowing Voice Command Bar */}
          <section className="paper-card rounded-2xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                type="button"
                disabled={processingVoice}
                onClick={recording ? stopRecording : () => void startRecording()}
                className={`shrink-0 inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl font-semibold text-sm transition-all whitespace-nowrap min-w-[185px] ${
                  recording
                    ? 'bg-[#b91c1c] text-white mic-btn-recording'
                    : 'bg-[#6e1c24] text-[#f6e7c5] hover:bg-[#4f1218] mic-btn-idle'
                } disabled:opacity-60`}
              >
                {recording ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    {copy.stop} ({formatTimer(recordSeconds)})
                  </>
                ) : (
                  <>
                    <Mic className="w-5 h-5 text-[#e6ba62]" />
                    {processingVoice ? copy.understanding : copy.speakBill}
                  </>
                )}
              </button>

              <form onSubmit={handleTextCommandSubmit} className="flex-1 flex gap-2 min-w-0">
                <input
                  type="text"
                  value={commandText}
                  onChange={(e) => setCommandText(e.target.value)}
                  placeholder='Speak or type: "Rameshbhai 2 kg sugar ane 2 packet Maggie lai gya"'
                  className="flex-1 min-w-0 px-4 py-3.5 rounded-xl bg-white border paper-rule text-sm text-[#241710] placeholder:text-[#8c7b6d] focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                />
                <button
                  type="submit"
                  disabled={processingVoice || !commandText.trim()}
                  className="shrink-0 inline-flex items-center gap-1.5 px-4 py-3.5 rounded-xl bg-[#2b180d] text-[#e6ba62] text-sm font-semibold hover:bg-[#442715] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <Send className="w-4 h-4" />
                  {copy.parse}
                </button>
              </form>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#665142]">
              <span className="font-semibold text-[#6e1c24]">Quick test:</span>
              {EXAMPLE_COMMANDS.map((example) => (
                <button
                  key={example}
                  type="button"
                  disabled={processingVoice}
                  onClick={() => {
                    setCommandText(example);
                    void sendToGemini({ text: example });
                  }}
                  className="text-left underline decoration-[#c9973e]/50 hover:text-[#6e1c24] transition-colors disabled:opacity-50"
                >
                  {example.length > 36 ? `${example.slice(0, 36)}…` : example}
                </button>
              ))}
            </div>

            {retryTranscript && (
              <div className="mt-3.5 px-3.5 py-2.5 rounded-xl bg-[#ecfdf5] border border-[#86efac] text-[#14532d] text-xs flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {retryProductAdded
                      ? locale === 'hi'
                        ? 'प्रोडक्ट जुड़ गया! पिछली कमांड दोबारा चलाएं:'
                        : locale === 'gu'
                          ? 'પ્રોડક્ટ ઉમેરાઈ ગયો! છેલ્લી કમાન્ડ ફરી ચલાવો:'
                          : 'Product added! Retry your last command:'
                      : locale === 'hi'
                        ? 'पिछली कमांड दोबारा चलाएं:'
                        : locale === 'gu'
                          ? 'છેલ્લી કમાન્ડ ફરી ચલાવો:'
                          : 'Retry your last command:'}
                  </p>
                  <p className="font-hand text-lg text-[#166534] truncate">
                    &ldquo;{retryTranscript}&rdquo;
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={processingVoice}
                    onClick={() => {
                      const cmd = retryTranscript;
                      setCommandText(cmd);
                      onDismissRetry?.();
                      void sendToGemini({ text: cmd });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#166534] text-white text-xs font-semibold hover:bg-[#14532d] disabled:opacity-60 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {locale === 'hi'
                      ? 'पिछली कमांड दोहराएं'
                      : locale === 'gu'
                        ? 'છેલ્લી કમાન્ડ ફરી ચલાવો'
                        : 'Retry last command'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissRetry?.()}
                    className="px-2 py-1 text-xs font-medium text-[#166534] hover:underline"
                  >
                    {locale === 'hi' ? 'बंद करें' : locale === 'gu' ? 'બંધ કરો' : 'Dismiss'}
                  </button>
                </div>
              </div>
            )}

            {lastTranscript && (
              <div className="mt-3.5 px-3.5 py-2 rounded-xl bg-[#f6e7c5]/65 border border-[#c9973e]/35 text-sm text-[#241710] flex flex-wrap items-baseline gap-x-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6e1c24] shrink-0">
                  AI Heard:
                </span>
                <span className="font-hand text-xl text-[#6e1c24]">&ldquo;{lastTranscript}&rdquo;</span>
              </div>
            )}

            {voiceError && (
              <div className="mt-3.5 flex items-start gap-2 p-3 rounded-xl bg-[#fee2e2] text-[#991b1b] text-sm">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{voiceError}</span>
              </div>
            )}

            {paymentNotFound && (
              <div className="mt-3.5 p-3.5 rounded-xl bg-[#fef3c7] border border-[#f59e0b]/40 text-[#78350f] text-sm space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Customer not found</p>
                    <p className="text-xs mt-0.5">
                      No exact match for &ldquo;{paymentNotFound.spokenName}&rdquo;.
                      {paymentNotFound.suggestions.length > 0
                        ? ' Choose the closest customer below:'
                        : ' Add this customer in the Udhar Ledger first.'}
                    </p>
                  </div>
                </div>
                {paymentNotFound.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-2 pl-6">
                    {paymentNotFound.suggestions.map((cust) => (
                      <button
                        key={cust.id}
                        type="button"
                        onClick={() => openPaymentConfirmation(cust, paymentNotFound.result)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-[#d97706]/40 text-xs font-semibold text-[#241710] hover:bg-[#f6e7c5] transition-colors"
                      >
                        {cust.name}{' '}
                        <span className="font-mono text-[#6e1c24]">
                          ({formatINRFull(cust.udharBalance)})
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {paymentNoBalanceCustomer && (
              <div className="mt-3.5 flex items-start gap-2 p-3.5 rounded-xl bg-[#ecfdf5] border border-[#86efac] text-[#14532d] text-sm">
                <Check className="w-4 h-4 shrink-0 mt-0.5 text-[#166534]" />
                <div>
                  <p className="font-semibold">No pending Udhar for this customer</p>
                  <p className="text-xs mt-0.5">
                    {paymentNoBalanceCustomer.name} currently has a balance of{' '}
                    <span className="font-mono">{formatINRFull(0)}</span>.
                  </p>
                </div>
              </div>
            )}

            {unclearResult && (
              <div className="mt-3.5 p-3.5 rounded-xl bg-[#fef3c7] border border-[#f59e0b]/40 text-[#78350f] text-sm space-y-1">
                <p className="font-semibold">{unclearResult.message_en}</p>
                <p>{unclearResult.message_hi}</p>
                <p>{unclearResult.message_gu}</p>
              </div>
            )}
          </section>

          {/* Premium Clipboard Bill Slip */}
          <div className="relative pt-5">
            {/* Gold metallic clip */}
            <div className="clipboard-clip absolute top-0 left-1/2 -translate-x-1/2 w-32 h-10 rounded-t-lg rounded-b-md z-20 flex items-center justify-center">
              <div className="w-14 h-2 rounded-full bg-[#4a3110]/60 shadow-inner" />
            </div>

            <div className="clipboard-frame rounded-2xl p-3 sm:p-4">
              <section className="paper-slip rounded-xl overflow-hidden text-[#241710]">
                {/* Bill Slip Header */}
                <div className="px-6 py-4 bg-[#2b180d] text-[#f6e7c5] border-b-2 border-[#c9973e] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#e6ba62] tracking-tight">
                      {pendingPayment ? 'Udhar Payment Slip' : store.storeName}
                    </h2>
                    <p className="text-xs text-[#e5d5b6] tabular mt-0.5">
                      Bill #{String(store.billSequence + 1).padStart(4, '0')} ·{' '}
                      {formatIndianDateTime(now)}
                      {store.gstin ? ` · GSTIN: ${store.gstin}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-hand text-lg text-[#e6ba62] hidden sm:inline">
                      5% GST Inclusive
                    </span>
                    {(billItems.length > 0 || unmatchedItems.length > 0 || pendingPayment) && (
                      <button
                        type="button"
                        onClick={resetBillDesk}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 text-xs font-medium text-[#f6e7c5] hover:bg-white/20 transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {copy.clearSlip}
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-5 sm:p-6">
                  {lastTranscript && (
                    <p className="mb-4 font-hand text-xl text-[#6e1c24] bg-[#f6e7c5]/60 px-3.5 py-1.5 rounded-lg border border-[#c9973e]/30">
                      Heard: &ldquo;{lastTranscript}&rdquo;
                    </p>
                  )}

                  {paymentSavedMessage && (
                    <div className="mb-5 p-4 rounded-xl bg-[#ecfdf5] border border-[#86efac] text-[#14532d] flex items-center gap-2 text-sm font-medium">
                      <Check className="w-4 h-4 text-[#166534] shrink-0" />
                      {paymentSavedMessage}
                    </div>
                  )}

                  {pendingPayment ? (
                    /* Voice Udhar Payment Confirmation Slip */
                    <div className="space-y-4">
                      <div className="grid sm:grid-cols-2 gap-4">
                        <label className="block">
                          <span className="text-xs font-semibold text-[#665142] block mb-1">
                            Customer (spoken: {pendingPayment.customer_name})
                          </span>
                          <select
                            value={paymentCustomerId}
                            onChange={(e) => {
                              const nextId = e.target.value;
                              setPaymentCustomerId(nextId);
                              setBillError(null);
                              const nextCust = customers.find((c) => c.id === nextId);
                              if (
                                nextCust &&
                                (pendingPayment.settle_full || pendingPayment.amount === null)
                              ) {
                                setPaymentAmountInput(String(roundMoney(nextCust.udharBalance)));
                              }
                            }}
                            className="w-full px-3.5 py-2.5 rounded-lg bg-white border paper-rule text-sm focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                          >
                            <option value="">Select customer...</option>
                            {customers.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} (Udhar: {formatINRFull(c.udharBalance)})
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block">
                          <span className="text-xs font-semibold text-[#665142] block mb-1">
                            Amount Received (₹)
                            {(pendingPayment.settle_full || pendingPayment.amount === null) && (
                              <span className="ml-1.5 text-[#166534] font-normal">
                                (Full balance prefilled)
                              </span>
                            )}
                          </span>
                          <input
                            type="number"
                            min="1"
                            step="0.01"
                            value={paymentAmountInput}
                            onChange={(e) => setPaymentAmountInput(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-lg bg-white border paper-rule text-sm font-mono tabular focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                          />
                        </label>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-xs font-semibold text-[#665142] block">
                          Payment Method
                          {pendingPayment.payment_method === null && (
                            <span className="ml-1.5 font-normal text-[#8c7b6d]">
                              (Cash preselected — switch to UPI if paid online)
                            </span>
                          )}
                        </span>
                        <div className="inline-flex gap-2">
                          {(['cash', 'upi'] as SettlementMethod[]).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setPaymentModeInput(mode)}
                              className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-colors ${
                                paymentModeInput === mode
                                  ? 'bg-[#166534] text-white border-[#166534]'
                                  : 'bg-white text-[#241710] paper-rule hover:bg-[#f2e8d4]'
                              }`}
                            >
                              {mode === 'cash' ? copy.cash : copy.upi}
                            </button>
                          ))}
                        </div>
                      </div>

                      {selectedPaymentCustomer && (
                        selectedPaymentCustomer.udharBalance <= 0 ? (
                          <div className="p-3.5 rounded-xl bg-[#ecfdf5] border border-[#86efac] text-[#14532d] text-sm font-medium">
                            No pending Udhar for this customer ({selectedPaymentCustomer.name}).
                          </div>
                        ) : (
                          <div className="p-4 rounded-xl bg-[#f6e7c5]/75 border border-[#c9973e] space-y-1.5 text-sm">
                            <p className="text-xs font-semibold uppercase tracking-wide text-[#6e1c24]">
                              Confirm Payment Settlement
                            </p>
                            <div className="flex justify-between">
                              <span className="text-[#665142]">Customer</span>
                              <span className="font-semibold">{selectedPaymentCustomer.name}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#665142]">Payment Method</span>
                              <span className="font-semibold uppercase">{paymentModeInput}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#665142]">Balance Before</span>
                              <span className="font-mono tabular">
                                {formatINRFull(selectedPaymentCustomer.udharBalance)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#665142]">Amount Received</span>
                              <span className="font-mono tabular text-[#166534] font-semibold">
                                -{formatINRFull(parsedPaymentAmount)}
                              </span>
                            </div>
                            <div className="flex justify-between pt-1.5 border-t border-[#c9973e]/40 font-semibold">
                              <span>Balance After</span>
                              <span className="font-mono tabular">
                                {formatINRFull(
                                  Math.max(
                                    0,
                                    roundMoney(
                                      selectedPaymentCustomer.udharBalance - parsedPaymentAmount,
                                    ),
                                  ),
                                )}
                              </span>
                            </div>
                          </div>
                        )
                      )}

                      {billError && (
                        <p className="text-sm text-[#991b1b] bg-[#fee2e2] p-3 rounded-lg">
                          {billError}
                        </p>
                      )}

                      <div className="flex items-center gap-3 pt-1">
                        <button
                          type="button"
                          disabled={
                            savingPayment ||
                            !selectedPaymentCustomer ||
                            selectedPaymentCustomer.udharBalance <= 0
                          }
                          onClick={() => void handleConfirmVoicePayment()}
                          className="px-6 py-2.5 rounded-xl bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532d] disabled:opacity-60"
                        >
                          {savingPayment ? 'Saving...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingPayment(null);
                            setBillError(null);
                          }}
                          className="px-4 py-2.5 rounded-xl bg-white border paper-rule text-sm text-[#665142] hover:bg-[#f2e8d4]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Tax Invoice Bill Slip */
                    <div className="space-y-5">
                      {/* Customer Fields */}
                      <div className="grid sm:grid-cols-12 gap-3 items-end">
                        <label className="sm:col-span-5 block">
                          <span className="text-xs font-semibold text-[#665142] block mb-1">
                            {copy.customerName}
                          </span>
                          <input
                            type="text"
                            list="customer-suggestions"
                            value={customerName}
                            onChange={(e) => {
                              setCustomerName(e.target.value);
                              setConfirmStep(false);
                            }}
                            placeholder="Walk-in Customer or Rameshbhai"
                            className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                          />
                          <datalist id="customer-suggestions">
                            {customers.map((c) => (
                              <option key={c.id} value={c.name} />
                            ))}
                          </datalist>
                        </label>
                        <label className="sm:col-span-3 block">
                          <span className="text-xs font-semibold text-[#665142] block mb-1">
                            Phone (opt)
                          </span>
                          <input
                            type="tel"
                            maxLength={20}
                            value={customerPhone}
                            onChange={(e) => setCustomerPhone(e.target.value)}
                            placeholder="9876543210"
                            className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                          />
                        </label>
                        <label className="sm:col-span-4 block">
                          <span className="text-xs font-semibold text-[#665142] block mb-1">
                            Customer GSTIN (opt)
                          </span>
                          <input
                            type="text"
                            maxLength={20}
                            value={customerGstin}
                            onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
                            placeholder="24ABCDE1234F1Z5"
                            className="w-full px-3 py-2 rounded-lg bg-white border paper-rule text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#665142]">
                        <div>
                          {matchedCustomer ? (
                            <span>
                              Existing account · Prev Udhar:{' '}
                              <strong
                                className={
                                  matchedCustomer.udharBalance > 0
                                    ? 'text-[#6e1c24]'
                                    : 'text-[#166534]'
                                }
                              >
                                {formatINRFull(matchedCustomer.udharBalance)}
                              </strong>
                            </span>
                          ) : customerName.trim() ? (
                            <span>New customer account will be created on save.</span>
                          ) : (
                            <span>Tip: add or speak customer name to track Udhar.</span>
                          )}
                        </div>
                        <span className="text-[11px] font-medium text-[#665142]">
                          Prices include 5% GST (CGST 2.5% + SGST 2.5%)
                        </span>
                      </div>

                      {/* Unmatched Spoken Items */}
                      {unmatchedItems.length > 0 && (
                        <div className="p-4 rounded-xl bg-[#fef3c7] border border-[#f59e0b]/40 space-y-2">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#78350f]">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            Match unrecognized spoken items to your product catalog:
                          </div>
                          {unmatchedItems.map((um) => (
                            <div
                              key={um.tempId}
                              className="flex flex-wrap items-center justify-between gap-2 bg-white/85 rounded-lg px-3 py-2 text-xs"
                            >
                              <span className="font-semibold">
                                {um.name} · {um.qty} {um.unit || ''}
                              </span>
                              <div className="flex items-center gap-2">
                                <select
                                  defaultValue=""
                                  onChange={(e) => {
                                    if (e.target.value)
                                      mapUnmatchedToProduct(um.tempId, e.target.value);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-white border paper-rule text-xs"
                                >
                                  <option value="">Choose product...</option>
                                  {products.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.name} ({formatINRFull(p.price)}/{p.unit})
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => dismissUnmatched(um.tempId)}
                                  className="text-[#991b1b] hover:underline"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Quantity / Unit Sanity Warnings (only shown when needed) */}
                      {activeQuantityWarnings.length > 0 && (
                        <div className="p-4 rounded-xl bg-[#fef3c7] border border-[#f59e0b]/45 space-y-2.5">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#78350f]">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            {QUANTITY_WARNING_COPY[locale].title}
                          </div>
                          {activeQuantityWarnings.map((warn) => (
                            <div
                              key={warn.productId}
                              className="bg-white/90 rounded-lg px-3 py-2.5 text-xs space-y-2 border border-[#f59e0b]/30"
                            >
                              <p className="text-[#78350f] font-medium leading-snug">
                                {warn.reason}
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                {warn.suggestions.map((opt) => (
                                  <button
                                    key={opt.label}
                                    type="button"
                                    onClick={() => applySuggestedQty(warn.productId, opt.qty)}
                                    className="px-2.5 py-1 rounded-lg bg-[#6e1c24] text-[#f6e7c5] font-semibold hover:bg-[#4f1218] transition-colors"
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                                {warn.kind === 'unrealistic' && (
                                  <button
                                    type="button"
                                    onClick={() => keepWarningQty(warn.productId, warn.currentQty)}
                                    className="px-2.5 py-1 rounded-lg bg-white border border-[#c9973e] text-[#241710] font-semibold hover:bg-[#f6e7c5] transition-colors"
                                  >
                                    {QUANTITY_WARNING_COPY[locale].keepAsIs} {warn.currentQty}{' '}
                                    {warn.unit}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => removeLine(warn.productId)}
                                  className="px-2 py-1 text-[#991b1b] font-medium hover:underline"
                                >
                                  {QUANTITY_WARNING_COPY[locale].remove}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Line Items Table */}
                      {billItems.length === 0 ? (
                        <div className="py-12 text-center border-2 border-dashed border-[#d8c8aa] rounded-xl bg-white/55">
                          <p className="font-hand text-2xl text-[#6e1c24] mb-1">
                            Your bill slip is ready
                          </p>
                          <p className="text-xs text-[#665142]">
                            Tap <strong>Speak Bill</strong>, type a command, or select items from
                            the right panel.
                          </p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto border-y paper-rule">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="text-left text-[11px] font-semibold text-[#6e1c24] bg-[#f6e7c5]/70 border-b paper-rule">
                                <th className="py-2 pl-2 pr-2">#</th>
                                <th className="py-2 pr-3">Item</th>
                                <th className="py-2 px-2 text-right">Qty</th>
                                <th className="py-2 px-2 text-right">Rate</th>
                                <th className="py-2 pl-2 text-right">Amount</th>
                                <th className="py-2 pl-1 w-8" aria-label="Remove" />
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#e6d9c2]">
                              {gstCalc.items.map((item, idx) => (
                                <tr key={item.productId} className="hover:bg-[#f6e7c5]/30">
                                  <td className="py-2.5 pl-2 pr-2 text-xs text-[#665142]">
                                    {idx + 1}
                                  </td>
                                  <td className="py-2.5 pr-3">
                                    <p className="font-medium text-[#241710] leading-tight">
                                      {item.name}
                                    </p>
                                    {quantityNotes[item.productId] && (
                                      <p className="text-[10px] text-[#8c7b6d] mt-0.5 leading-tight">
                                        {quantityNotes[item.productId].text}
                                        {quantityNotes[item.productId].approx
                                          ? ` (${QUANTITY_WARNING_COPY[locale].approxNote})`
                                          : ''}
                                      </p>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-2 text-right whitespace-nowrap">
                                    <input
                                      type="number"
                                      step="0.25"
                                      min="0.01"
                                      value={item.qty === 0 ? '' : item.qty}
                                      onChange={(e) => updateLineQty(item.productId, e.target.value)}
                                      className="w-16 px-2 py-1 rounded bg-white border paper-rule text-right font-mono tabular text-xs focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                                    />
                                    <span className="text-[11px] text-[#665142] ml-1">
                                      {item.unit}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-2 text-right font-mono tabular text-xs text-[#665142]">
                                    {formatINRFull(item.price)}
                                  </td>
                                  <td className="py-2.5 pl-2 text-right font-mono tabular text-xs font-semibold">
                                    {formatINRFull(item.amount)}
                                  </td>
                                  <td className="py-2.5 pl-1 text-right">
                                    <button
                                      type="button"
                                      onClick={() => removeLine(item.productId)}
                                      className="p-1 text-[#8c7b6d] hover:text-[#b91c1c]"
                                      title="Remove item"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* GST Breakdown + Payment Method + Grand Total */}
                      {billItems.length > 0 && (
                        <div className="grid md:grid-cols-12 gap-5 pt-1">
                          <div className="md:col-span-7 space-y-3">
                            <div>
                              <span className="text-xs font-semibold text-[#665142] block mb-2">
                                Payment Method
                              </span>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPaymentMethod('cash');
                                    setConfirmStep(false);
                                  }}
                                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                                    paymentMethod === 'cash'
                                      ? 'bg-[#166534] text-white border-[#166534]'
                                      : 'bg-white text-[#241710] paper-rule hover:bg-[#f2e8d4]'
                                  }`}
                                >
                                  <Banknote className="w-4 h-4" />
                                  {copy.cash}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPaymentMethod('upi');
                                    setConfirmStep(false);
                                  }}
                                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                                    paymentMethod === 'upi'
                                      ? 'bg-[#2b180d] text-[#e6ba62] border-[#2b180d]'
                                      : 'bg-white text-[#241710] paper-rule hover:bg-[#f2e8d4]'
                                  }`}
                                >
                                  <Smartphone className="w-4 h-4" />
                                  {copy.upi}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPaymentMethod('udhar');
                                    setConfirmStep(false);
                                  }}
                                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                                    paymentMethod === 'udhar'
                                      ? 'bg-[#6e1c24] text-[#f6e7c5] border-[#6e1c24]'
                                      : 'bg-white text-[#241710] paper-rule hover:bg-[#f2e8d4]'
                                  }`}
                                >
                                  <BookOpen className="w-4 h-4" />
                                  {copy.udhar}
                                </button>
                              </div>
                            </div>

                            {/* Fixed 5% GST Summary & Amount in Words */}
                            <div className="p-3 rounded-xl bg-white/75 border paper-rule">
                              <p className="text-[11px] font-semibold text-[#6e1c24] mb-1">
                                GST Breakdown (5% Inclusive)
                              </p>
                              <p className="text-[11px] text-[#665142]">
                                CGST 2.5% + SGST 2.5% included in prices.
                              </p>
                              <p className="font-hand text-lg text-[#665142] mt-2 leading-snug">
                                {amountToIndianWords(gstCalc.grandTotal)}
                              </p>
                            </div>
                          </div>

                          <div className="md:col-span-5 space-y-1.5 text-xs font-mono tabular bg-white/75 p-4 rounded-xl border paper-rule">
                            <div className="flex justify-between text-[#665142]">
                              <span>Taxable Value</span>
                              <span>{formatINRFull(gstCalc.taxableTotal)}</span>
                            </div>
                            <div className="flex justify-between text-[#665142]">
                              <span>CGST 2.5%</span>
                              <span>{formatINRFull(gstCalc.cgstTotal)}</span>
                            </div>
                            <div className="flex justify-between text-[#665142]">
                              <span>SGST 2.5%</span>
                              <span>{formatINRFull(gstCalc.sgstTotal)}</span>
                            </div>
                            <div className="flex justify-between text-[#665142]">
                              <span>{copy.roundOff}</span>
                              <span>
                                {gstCalc.roundOff >= 0 ? '+' : ''}
                                {formatINRFull(gstCalc.roundOff)}
                              </span>
                            </div>
                            <div className="flex justify-between items-center mt-2 px-2.5 py-2 rounded-lg bg-[#f6e7c5] border border-[#c9973e] text-[#2b180d]">
                              <span className="font-sans font-bold text-xs">Grand Total</span>
                              <span className="font-display font-bold text-xl">
                                {formatINRFull(gstCalc.grandTotal)}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {billError && (
                        <div className="flex items-start gap-2 p-3 rounded-xl bg-[#fee2e2] text-[#991b1b] text-sm">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{billError}</span>
                        </div>
                      )}

                      {billItems.length > 0 && confirmStep && (
                        <div className="p-4 rounded-xl bg-[#f6e7c5]/80 border border-[#c9973e] space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-1 text-sm text-[#241710]">
                              <p>
                                Approve <strong>{formatINRFull(gstCalc.grandTotal)}</strong> Tax
                                Invoice for{' '}
                                <strong>{customerName.trim() || 'Walk-in Customer'}</strong> (
                                <strong>{paymentMethod.toUpperCase()}</strong>)?
                              </p>
                              <p className="text-xs font-mono tabular text-[#665142]">
                                Taxable Value: {formatINRFull(gstCalc.taxableTotal)} · CGST 2.5%:{' '}
                                {formatINRFull(gstCalc.cgstTotal)} · SGST 2.5%:{' '}
                                {formatINRFull(gstCalc.sgstTotal)} · Grand Total:{' '}
                                {formatINRFull(gstCalc.grandTotal)}
                              </p>
                              {paymentMethod === 'udhar' && (
                                <label className="flex flex-wrap items-center gap-2 pt-2 text-xs font-semibold text-[#6e1c24]">
                                  <span>Promise to pay by (optional):</span>
                                  <input
                                    type="date"
                                    value={promiseDate}
                                    onChange={(e) => setPromiseDate(e.target.value)}
                                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#c9973e] text-xs font-mono text-[#241710] focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                                  />
                                </label>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setConfirmStep(false)}
                                className="px-3.5 py-2 rounded-lg bg-white border paper-rule text-sm text-[#665142]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={savingBill}
                                onClick={() => void handleConfirmBill()}
                                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#166534] text-white text-sm font-semibold hover:bg-[#14532d] disabled:opacity-60"
                              >
                                <Check className="w-4 h-4" />
                                {savingBill ? 'Saving...' : copy.confirmSave}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {billItems.length > 0 && !confirmStep && (
                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            onClick={() => void handleConfirmBill()}
                            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#6e1c24] text-[#f6e7c5] text-sm font-semibold hover:bg-[#4f1218] transition-colors shadow-md"
                          >
                            {copy.reviewSave}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>

        {/* Right Side Counter Panels */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Quick Snapshot + Pending Udhar Card */}
          <section className="bahi-khata-cover rounded-2xl p-4 text-[#f6e7c5]">
            <div className="grid grid-cols-2 gap-3 pb-3.5 border-b gold-rule">
              <div>
                <p className="text-[11px] text-[#e5d5b6]">{copy.todaysSales}</p>
                <p className="font-mono text-lg font-semibold text-[#e6ba62] tabular mt-0.5">
                  {formatINRFull(todaysSales)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#e5d5b6]">{copy.pendingUdhar}</p>
                <p className="font-mono text-lg font-semibold text-white tabular mt-0.5">
                  {formatINRFull(totalUdhar)}
                </p>
              </div>
            </div>

            <div className="pt-3.5">
              <h3 className="font-display text-base font-bold text-[#e6ba62] mb-2">
                Bahi Khata Due
              </h3>
              {pendingUdharCustomers.length === 0 ? (
                <p className="text-xs text-[#e5d5b6]/80">All customer accounts are settled.</p>
              ) : (
                <ul className="divide-y divide-[#e6ba62]/20">
                  {pendingUdharCustomers.map((cust) => (
                    <li key={cust.id} className="py-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenLedgerForCustomer(cust.id)}
                        className="text-sm font-medium text-white hover:text-[#e6ba62] truncate transition-colors"
                      >
                        {cust.name}
                      </button>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs font-semibold text-[#e6ba62] tabular">
                          {formatINRFull(cust.udharBalance)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenLedgerForCustomer(cust.id)}
                          className="text-[11px] font-semibold underline text-[#f6e7c5] hover:text-[#e6ba62]"
                        >
                          Settle
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Tap-to-add Product List */}
          <section className="paper-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-display text-lg font-bold text-[#241710]">
                Products ({products.length})
              </h3>
              <span className="text-xs text-[#665142]">Tap to add</span>
            </div>

            <div className="relative mb-3">
              <Search className="w-4 h-4 text-[#8c7b6d] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search sugar, tel, dal..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border paper-rule text-sm focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
              />
            </div>

            {products.length === 0 ? (
              <div className="text-center py-6 space-y-3">
                <p className="text-xs text-[#665142]">No products added yet.</p>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void onLoadSamples()}
                  className="px-4 py-2 rounded-xl bg-[#6e1c24] text-[#f6e7c5] text-xs font-semibold hover:bg-[#4f1218] disabled:opacity-60"
                >
                  {seeding ? 'Loading...' : 'Load 28 Indian Grocery Items'}
                </button>
              </div>
            ) : (
              <ul className="max-h-[410px] overflow-y-auto divide-y divide-[#e8dfd0] pr-1">
                {filteredProducts.map((product) => (
                  <li key={product.id}>
                    <button
                      type="button"
                      onClick={() => addProductToBill(product, 1)}
                      className="w-full py-2.5 px-2 -mx-2 rounded-lg flex items-center justify-between gap-2 text-left hover:bg-[#f6e7c5]/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#241710] truncate">
                          {product.name}
                        </p>
                        <p className="text-[11px] text-[#665142] truncate">
                          {product.stock} {product.unit}
                          {product.stock <= 10 ? (
                            <span className="text-[#b91c1c] font-semibold"> · Low</span>
                          ) : null}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono text-xs font-semibold text-[#241710] tabular">
                          {formatINRFull(product.price)}
                        </span>
                        <Plus className="w-4 h-4 text-[#166534]" />
                      </div>
                    </button>
                  </li>
                ))}
                {filteredProducts.length === 0 && (
                  <li className="py-6 text-center text-xs text-[#665142]">
                    No products match &ldquo;{productSearch}&rdquo;
                  </li>
                )}
              </ul>
            )}
          </section>
        </aside>
      </div>

      {/* Bill Ready Modal (PDF + Print A4 / 80mm Thermal) */}
      {readyBill && (
        <BillReadyModal
          bill={readyBill}
          store={store}
          onClose={() => setReadyBill(null)}
          onNewBill={() => {
            setReadyBill(null);
            resetBillDesk();
          }}
        />
      )}

      {/* Read-only Udhar Query Summary Panel */}
      {activeQueryResult && (
        <UdharSummaryPanel
          uid={uid}
          store={store}
          customers={customers}
          bills={bills}
          queryResult={activeQueryResult}
          locale={locale}
          onClose={() => setActiveQueryResult(null)}
          onStartPayment={(customer) => {
            setActiveQueryResult(null);
            openPaymentConfirmation(customer, {
              intent: 'payment',
              customer_name: customer.name,
              amount: roundMoney(customer.udharBalance),
              settle_full: true,
              payment_method: null,
              transcript: activeQueryResult.transcript,
              language: activeQueryResult.language,
            });
          }}
        />
      )}

      {/* Product Not Found in Catalogue Panel */}
      {missingProductModal && (
        <ProductNotFoundPanel
          missingItems={missingProductModal.missingItems}
          foundItems={missingProductModal.foundItems}
          transcript={missingProductModal.transcript}
          locale={locale}
          onAddToCatalogue={(item) => {
            const formattedName =
              item.englishName.charAt(0).toUpperCase() + item.englishName.slice(1);
            const alias =
              item.originalWord &&
              item.originalWord.toLowerCase() !== item.englishName.toLowerCase()
                ? item.originalWord
                : '';
            const transcriptToRetry = missingProductModal.transcript;
            setMissingProductModal(null);
            onOpenAddProductForMissing?.({
              name: formattedName,
              aliases: alias,
              unit: item.unit,
              transcript: transcriptToRetry,
            });
          }}
          onContinueWithoutMissing={() => {
            const modal = missingProductModal;
            setMissingProductModal(null);
            if (modal.foundItems.length === 0) return;
            setPendingPayment(null);
            if (modal.customerName) setCustomerName(modal.customerName);
            if (modal.customerPhone) setCustomerPhone(modal.customerPhone);
            if (modal.customerGstin) setCustomerGstin(modal.customerGstin);
            if (modal.paymentMethod) setPaymentMethod(modal.paymentMethod);
            setLastTranscript(modal.transcript);
            setLastLanguage(modal.language);
            setBillItems(modal.foundItems);
            setUnmatchedItems([]);
            setQuantityNotes(modal.qtyNotes);
            setUnitMismatchWarnings(modal.mismatches);
            setApprovedQtyOverrides({});
            const hasWarnings =
              Object.keys(modal.mismatches).length > 0 ||
              modal.foundItems.some((it) => {
                const prod = products.find((p) => p.id === it.productId);
                return Boolean(
                  checkUnrealisticLine({
                    productId: it.productId,
                    productName: it.name,
                    qty: it.qty,
                    unit: it.unit,
                    price: it.price,
                    stock: prod?.stock,
                    locale,
                  }),
                );
              });
            setConfirmStep(!hasWarnings);
          }}
          onSpeakAgain={() => {
            setMissingProductModal(null);
            void startRecording();
          }}
          onClose={() => setMissingProductModal(null)}
        />
      )}
    </>
  );
}
