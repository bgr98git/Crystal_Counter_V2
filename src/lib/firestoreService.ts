import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { SAMPLE_CUSTOMERS, SAMPLE_PRODUCTS } from './sampleData';
import type {
  Bill,
  BillItem,
  Customer,
  LanguageCode,
  LedgerEntry,
  Payment,
  PaymentMethod,
  Product,
  SettlementMethod,
  StoreProfile,
  UnitType,
} from '../types/models';
import {
  getTodayDateKey,
  LIMITS,
  normalizeText,
  roundMoney,
  sanitizeAliases,
  sanitizeString,
} from './validation';
import { calculateBillGst, FIXED_GST_RATE } from './gst';

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`;
}

export async function fetchStoreProfile(uid: string): Promise<StoreProfile | null> {
  const path = `stores/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'stores', uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as StoreProfile;
    return {
      ...raw,
      gstin: raw.gstin ?? '',
      gstInclusive: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createStoreProfile(
  uid: string,
  input: {
    storeName: string;
    ownerName: string;
    username?: string;
    phone: string;
    address: string;
    upiId: string;
    gstin?: string;
    gstInclusive?: boolean;
    defaultLanguage: LanguageCode;
  },
): Promise<StoreProfile> {
  const path = `stores/${uid}`;
  const cleanUsername = input.username ? sanitizeString(input.username.toLowerCase(), 20) : '';
  const payload = {
    ownerId: uid,
    storeName: sanitizeString(input.storeName, LIMITS.STORE_NAME_MAX),
    ownerName: sanitizeString(input.ownerName, LIMITS.OWNER_NAME_MAX),
    ...(cleanUsername ? { username: cleanUsername } : {}),
    phone: sanitizeString(input.phone, LIMITS.PHONE_MAX),
    address: sanitizeString(input.address, LIMITS.ADDRESS_MAX),
    upiId: sanitizeString(input.upiId, LIMITS.UPI_MAX),
    gstin: sanitizeString(input.gstin ?? '', 20).toUpperCase(),
    gstInclusive: true,
    currency: 'INR' as const,
    defaultLanguage: input.defaultLanguage,
    billSequence: 0,
    chitthiSequence: 0,
    seeded: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'stores', uid), payload);
    return {
      ...payload,
      createdAt: undefined,
      updatedAt: undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStoreProfile(
  uid: string,
  updates: {
    storeName: string;
    ownerName: string;
    phone: string;
    address: string;
    upiId: string;
    gstin: string;
    gstInclusive: boolean;
    defaultLanguage: LanguageCode;
  },
): Promise<void> {
  const path = `stores/${uid}`;
  try {
    await updateDoc(doc(db, 'stores', uid), {
      storeName: sanitizeString(updates.storeName, LIMITS.STORE_NAME_MAX),
      ownerName: sanitizeString(updates.ownerName, LIMITS.OWNER_NAME_MAX),
      phone: sanitizeString(updates.phone, LIMITS.PHONE_MAX),
      address: sanitizeString(updates.address, LIMITS.ADDRESS_MAX),
      upiId: sanitizeString(updates.upiId, LIMITS.UPI_MAX),
      gstin: sanitizeString(updates.gstin, 20).toUpperCase(),
      gstInclusive: true,
      defaultLanguage: updates.defaultLanguage,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Seeds 28 predefined Indian grocery & daily-need items (with HSN & GST rates) + 2 sample customers.
 */
export async function seedSampleKiranaData(uid: string): Promise<void> {
  const path = `stores/${uid}/products`;
  try {
    const batch = writeBatch(db);
    for (const p of SAMPLE_PRODUCTS) {
      const ref = doc(db, 'stores', uid, 'products', p.id);
      batch.set(ref, {
        ownerId: uid,
        name: sanitizeString(p.name, LIMITS.PRODUCT_NAME_MAX),
        normalizedName: normalizeText(p.name),
        aliases: sanitizeAliases(p.aliases),
        unit: p.unit,
        price: roundMoney(p.price),
        stock: roundMoney(p.stock),
        category: sanitizeString(p.category, LIMITS.CATEGORY_MAX),
        gstRate: FIXED_GST_RATE,
        hsnCode: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const c of SAMPLE_CUSTOMERS) {
      const ref = doc(db, 'stores', uid, 'customers', c.id);
      batch.set(ref, {
        ownerId: uid,
        name: sanitizeString(c.name, LIMITS.CUSTOMER_NAME_MAX),
        normalizedName: normalizeText(c.name),
        phone: sanitizeString(c.phone, LIMITS.PHONE_MAX),
        gstin: '',
        totalPurchases: 0,
        totalPaid: 0,
        udharBalance: 0,
        lastActivityAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'stores', uid), {
      seeded: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listProducts(uid: string): Promise<Product[]> {
  const path = `stores/${uid}/products`;
  try {
    const q = query(
      collection(db, 'stores', uid, 'products'),
      where('ownerId', '==', uid),
      limit(150),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data() as Omit<Product, 'id'>;
        return {
          id: d.id,
          ...raw,
          gstRate: FIXED_GST_RATE,
          hsnCode: '',
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addProduct(
  uid: string,
  input: {
    name: string;
    aliases: string | string[];
    unit: UnitType;
    price: number;
    stock: number;
    category: string;
    gstRate?: number;
    hsnCode?: string;
  },
): Promise<Product> {
  const id = makeDocId('prod');
  const path = `stores/${uid}/products/${id}`;
  const cleanName = sanitizeString(input.name, LIMITS.PRODUCT_NAME_MAX);
  const data = {
    ownerId: uid,
    name: cleanName,
    normalizedName: normalizeText(cleanName),
    aliases: sanitizeAliases(input.aliases),
    unit: input.unit,
    price: Math.max(0, roundMoney(input.price)),
    stock: Math.max(0, roundMoney(input.stock)),
    category: sanitizeString(input.category || 'General', LIMITS.CATEGORY_MAX),
    gstRate: FIXED_GST_RATE,
    hsnCode: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'stores', uid, 'products', id), data);
    return {
      id,
      ...data,
      createdAt: undefined,
      updatedAt: undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  uid: string,
  productId: string,
  input: {
    name: string;
    aliases: string | string[];
    unit: UnitType;
    price: number;
    stock: number;
    category: string;
    gstRate?: number;
    hsnCode?: string;
  },
): Promise<void> {
  const path = `stores/${uid}/products/${productId}`;
  const cleanName = sanitizeString(input.name, LIMITS.PRODUCT_NAME_MAX);
  try {
    await updateDoc(doc(db, 'stores', uid, 'products', productId), {
      name: cleanName,
      normalizedName: normalizeText(cleanName),
      aliases: sanitizeAliases(input.aliases),
      unit: input.unit,
      price: Math.max(0, roundMoney(input.price)),
      stock: Math.max(0, roundMoney(input.stock)),
      category: sanitizeString(input.category || 'General', LIMITS.CATEGORY_MAX),
      gstRate: FIXED_GST_RATE,
      hsnCode: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeProduct(uid: string, productId: string): Promise<void> {
  const path = `stores/${uid}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'stores', uid, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listCustomers(uid: string): Promise<Customer[]> {
  const path = `stores/${uid}/customers`;
  try {
    const q = query(
      collection(db, 'stores', uid, 'customers'),
      where('ownerId', '==', uid),
      limit(150),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Customer, 'id'>),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addCustomer(
  uid: string,
  input: { name: string; phone: string; gstin?: string },
): Promise<Customer> {
  const id = makeDocId('cust');
  const path = `stores/${uid}/customers/${id}`;
  const cleanName = sanitizeString(input.name, LIMITS.CUSTOMER_NAME_MAX);
  const data = {
    ownerId: uid,
    name: cleanName,
    normalizedName: normalizeText(cleanName),
    phone: sanitizeString(input.phone, LIMITS.PHONE_MAX),
    gstin: sanitizeString(input.gstin ?? '', 20).toUpperCase(),
    totalPurchases: 0,
    totalPaid: 0,
    udharBalance: 0,
    lastActivityAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'stores', uid, 'customers', id), data);
    return {
      id,
      ...data,
      lastActivityAt: undefined,
      createdAt: undefined,
      updatedAt: undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomerProfile(
  uid: string,
  customerId: string,
  input: { name: string; phone: string; gstin?: string },
): Promise<void> {
  const path = `stores/${uid}/customers/${customerId}`;
  const cleanName = sanitizeString(input.name, LIMITS.CUSTOMER_NAME_MAX);
  try {
    await updateDoc(doc(db, 'stores', uid, 'customers', customerId), {
      name: cleanName,
      normalizedName: normalizeText(cleanName),
      phone: sanitizeString(input.phone, LIMITS.PHONE_MAX),
      gstin: sanitizeString(input.gstin ?? '', 20).toUpperCase(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeCustomer(uid: string, customerId: string): Promise<void> {
  const path = `stores/${uid}/customers/${customerId}`;
  try {
    await deleteDoc(doc(db, 'stores', uid, 'customers', customerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listBills(uid: string, maxRows = 120): Promise<Bill[]> {
  const path = `stores/${uid}/bills`;
  try {
    const q = query(
      collection(db, 'stores', uid, 'bills'),
      where('ownerId', '==', uid),
      limit(maxRows),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Bill, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listPayments(uid: string, maxRows = 120): Promise<Payment[]> {
  const path = `stores/${uid}/payments`;
  try {
    const q = query(
      collection(db, 'stores', uid, 'payments'),
      where('ownerId', '==', uid),
      limit(maxRows),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Payment, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listCustomerLedger(uid: string, customerId: string): Promise<LedgerEntry[]> {
  const path = `stores/${uid}/ledger`;
  try {
    const q = query(
      collection(db, 'stores', uid, 'ledger'),
      where('ownerId', '==', uid),
      where('customerId', '==', customerId),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<LedgerEntry, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveBillAtomic(params: {
  uid: string;
  currentSequence: number;
  customerName: string;
  customerPhone?: string;
  customerGstin?: string;
  existingCustomer: Customer | null;
  items: BillItem[];
  productsCatalog: Product[];
  paymentMethod: PaymentMethod;
  gstInclusive: boolean;
  isInterState: boolean;
  transcript: string;
  language: LanguageCode;
  promiseDate?: string;
}): Promise<{
  bill: Bill;
  updatedCustomer: Customer;
  nextSequence: number;
  nextChitthiSequence?: number;
}> {
  const {
    uid,
    currentSequence,
    customerName,
    customerPhone = '',
    customerGstin = '',
    existingCustomer,
    items,
    productsCatalog,
    paymentMethod,
    transcript,
    language,
    promiseDate = '',
  } = params;

  const gstInclusive = true;
  const isInterState = false;

  const trimmedItems: BillItem[] = items.slice(0, LIMITS.BILL_ITEMS_MAX).map((it) => {
    const qty = Math.max(0.01, roundMoney(it.qty));
    const price = Math.max(0, roundMoney(it.price));
    return {
      productId: it.productId,
      name: sanitizeString(it.name, LIMITS.PRODUCT_NAME_MAX),
      qty,
      unit: it.unit,
      price,
      amount: roundMoney(qty * price),
      hsnCode: '',
      gstRate: FIXED_GST_RATE,
    };
  });

  const gstTotals = calculateBillGst(trimmedItems);

  const subtotal = gstTotals.taxableTotal;
  const total = gstTotals.grandTotal;
  const paidAmount = paymentMethod === 'udhar' ? 0 : total;
  const udharAdded = paymentMethod === 'udhar' ? total : 0;

  const previousUdhar = existingCustomer ? roundMoney(existingCustomer.udharBalance) : 0;
  const newTotalPurchases = roundMoney((existingCustomer?.totalPurchases ?? 0) + total);
  const newTotalPaid = roundMoney((existingCustomer?.totalPaid ?? 0) + paidAmount);

  const billId = makeDocId('bill');
  const ledgerId = makeDocId('ldg');
  const customerId = existingCustomer ? existingCustomer.id : makeDocId('cust');
  const cleanCustomerName = sanitizeString(
    existingCustomer ? existingCustomer.name : customerName || 'Walk-in Customer',
    LIMITS.CUSTOMER_NAME_MAX,
  );
  const cleanPhone = sanitizeString(customerPhone || existingCustomer?.phone || '', LIMITS.PHONE_MAX);
  const cleanGstin = sanitizeString(customerGstin || existingCustomer?.gstin || '', 20).toUpperCase();
  const dateKey = getTodayDateKey();

  const itemsSummary = gstTotals.items
    .slice(0, 3)
    .map((it) => `${it.qty} ${it.unit} ${it.name}`)
    .join(', ');
  const suffix = gstTotals.items.length > 3 ? ` +${gstTotals.items.length - 3} more` : '';

  const firestoreItems = gstTotals.items.map((it) => ({
    productId: it.productId,
    name: it.name,
    qty: it.qty,
    unit: it.unit,
    price: it.price,
    amount: it.amount,
    hsnCode: it.hsnCode ?? '',
    gstRate: it.gstRate ?? 0,
    taxableValue: it.taxableValue ?? it.amount,
    gstAmount: it.gstAmount ?? 0,
    cgst: it.cgst ?? 0,
    sgst: it.sgst ?? 0,
    igst: it.igst ?? 0,
  }));

  const path = `stores/${uid}/bills/${billId}`;
  try {
    const storeSnap = await getDoc(doc(db, 'stores', uid));
    const storeData = storeSnap.exists()
      ? (storeSnap.data() as { billSequence?: unknown; chitthiSequence?: unknown })
      : null;
    const liveSeq = storeData
      ? Math.max(0, Math.floor(Number(storeData.billSequence) || 0))
      : Math.max(0, Math.floor(Number(currentSequence) || 0));
    const freshNextSequence = liveSeq + 1;
    const freshBillNumber = `CC-${String(freshNextSequence).padStart(4, '0')}`;

    const isUdharBill = paymentMethod === 'udhar';
    const liveChitthiSeq = storeData
      ? Math.max(0, Math.floor(Number(storeData.chitthiSequence) || 0))
      : 0;
    const freshNextChitthiSequence = isUdharBill ? liveChitthiSeq + 1 : undefined;
    const freshChitthiNo =
      isUdharBill && freshNextChitthiSequence
        ? `UC-${String(freshNextChitthiSequence).padStart(4, '0')}`
        : undefined;
    const cleanPromiseDate = isUdharBill ? sanitizeString(promiseDate, 20) : '';

    const custRef = doc(db, 'stores', uid, 'customers', customerId);
    const liveCustSnap = existingCustomer ? await getDoc(custRef) : null;
    const hasLiveCustomer = Boolean(liveCustSnap && liveCustSnap.exists());
    const liveCustData = hasLiveCustomer ? (liveCustSnap!.data() as Partial<Customer>) : null;

    const freshPrevUdhar = liveCustData
      ? roundMoney(Number(liveCustData.udharBalance) || 0)
      : previousUdhar;
    const freshUpdatedUdhar = roundMoney(freshPrevUdhar + udharAdded);
    const freshTotalPurchases = liveCustData
      ? roundMoney((Number(liveCustData.totalPurchases) || 0) + total)
      : newTotalPurchases;
    const freshTotalPaid = liveCustData
      ? roundMoney((Number(liveCustData.totalPaid) || 0) + paidAmount)
      : newTotalPaid;
    const freshDescription = sanitizeString(
      `${freshBillNumber}: ${itemsSummary}${suffix}`,
      LIMITS.DESCRIPTION_MAX,
    );

    const batch = writeBatch(db);

    // 1. Update store bill sequence (and separate Udhar Chitthi sequence when Udhar)
    const storeUpdate: Record<string, unknown> = {
      billSequence: freshNextSequence,
      updatedAt: serverTimestamp(),
    };
    if (freshNextChitthiSequence !== undefined) {
      storeUpdate.chitthiSequence = freshNextChitthiSequence;
    }
    batch.update(doc(db, 'stores', uid), storeUpdate);

    // 2. Create or update customer record
    if (hasLiveCustomer) {
      batch.update(custRef, {
        totalPurchases: freshTotalPurchases,
        totalPaid: freshTotalPaid,
        udharBalance: freshUpdatedUdhar,
        lastActivityAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(custRef, {
        ownerId: uid,
        name: cleanCustomerName,
        normalizedName: normalizeText(cleanCustomerName),
        phone: cleanPhone,
        gstin: cleanGstin,
        totalPurchases: freshTotalPurchases,
        totalPaid: freshTotalPaid,
        udharBalance: freshUpdatedUdhar,
        lastActivityAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 3. Decrement stock for matched catalog products (aggregate duplicate lines first)
    const stockDeduction = new Map<string, number>();
    for (const it of gstTotals.items) {
      stockDeduction.set(it.productId, roundMoney((stockDeduction.get(it.productId) ?? 0) + it.qty));
    }
    for (const [prodId, soldQty] of stockDeduction.entries()) {
      const catProd = productsCatalog.find((p) => p.id === prodId);
      if (catProd) {
        const nextStock = Math.max(0, roundMoney(catProd.stock - soldQty));
        batch.update(doc(db, 'stores', uid, 'products', prodId), {
          stock: nextStock,
          updatedAt: serverTimestamp(),
        });
      }
    }

    // 4. Create immutable bill doc with full GST details (+ Udhar Chitthi fields if Udhar)
    const billPayload: Record<string, unknown> = {
      ownerId: uid,
      billNumber: freshBillNumber,
      customerId,
      customerName: cleanCustomerName,
      customerPhone: cleanPhone,
      customerGstin: cleanGstin,
      items: firestoreItems,
      subtotal,
      total,
      gstInclusive,
      isInterState,
      taxableTotal: gstTotals.taxableTotal,
      cgstTotal: gstTotals.cgstTotal,
      sgstTotal: gstTotals.sgstTotal,
      igstTotal: gstTotals.igstTotal,
      totalTax: gstTotals.totalTax,
      roundOff: gstTotals.roundOff,
      gstSummary: gstTotals.gstSummary.slice(0, 10),
      paymentMethod,
      paidAmount,
      udharAdded,
      previousUdhar: freshPrevUdhar,
      updatedUdhar: freshUpdatedUdhar,
      transcript: sanitizeString(transcript, LIMITS.TRANSCRIPT_MAX),
      language,
      dateKey,
      createdAt: serverTimestamp(),
    };
    if (freshChitthiNo) billPayload.chitthiNo = freshChitthiNo;
    if (cleanPromiseDate) billPayload.promiseDate = cleanPromiseDate;
    batch.set(doc(db, 'stores', uid, 'bills', billId), billPayload);

    // 5. Create immutable ledger entry
    const ledgerPayload: Record<string, unknown> = {
      ownerId: uid,
      customerId,
      customerName: cleanCustomerName,
      type: 'bill',
      refId: billId,
      description: freshDescription,
      debit: total,
      credit: paidAmount,
      balanceAfter: freshUpdatedUdhar,
      paymentMethod,
      dateKey,
      createdAt: serverTimestamp(),
    };
    if (freshChitthiNo) ledgerPayload.chitthiNo = freshChitthiNo;
    batch.set(doc(db, 'stores', uid, 'ledger', ledgerId), ledgerPayload);

    await batch.commit();

    const bill: Bill = {
      id: billId,
      ownerId: uid,
      billNumber: freshBillNumber,
      customerId,
      customerName: cleanCustomerName,
      customerPhone: cleanPhone,
      customerGstin: cleanGstin,
      items: firestoreItems,
      subtotal,
      total,
      gstInclusive,
      isInterState,
      taxableTotal: gstTotals.taxableTotal,
      cgstTotal: gstTotals.cgstTotal,
      sgstTotal: gstTotals.sgstTotal,
      igstTotal: gstTotals.igstTotal,
      totalTax: gstTotals.totalTax,
      roundOff: gstTotals.roundOff,
      gstSummary: gstTotals.gstSummary.slice(0, 10),
      paymentMethod,
      paidAmount,
      udharAdded,
      previousUdhar: freshPrevUdhar,
      updatedUdhar: freshUpdatedUdhar,
      transcript: sanitizeString(transcript, LIMITS.TRANSCRIPT_MAX),
      language,
      dateKey,
      ...(freshChitthiNo ? { chitthiNo: freshChitthiNo } : {}),
      ...(cleanPromiseDate ? { promiseDate: cleanPromiseDate } : {}),
    };

    const updatedCustomer: Customer = {
      id: customerId,
      ownerId: uid,
      name: cleanCustomerName,
      normalizedName: normalizeText(cleanCustomerName),
      phone: cleanPhone,
      gstin: cleanGstin,
      totalPurchases: freshTotalPurchases,
      totalPaid: freshTotalPaid,
      udharBalance: freshUpdatedUdhar,
    };

    return {
      bill,
      updatedCustomer,
      nextSequence: freshNextSequence,
      nextChitthiSequence: freshNextChitthiSequence,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordPaymentAtomic(params: {
  uid: string;
  customer: Customer;
  amount: number;
  paymentMethod: SettlementMethod;
  note: string;
}): Promise<{ payment: Payment; updatedCustomer: Customer }> {
  const { uid, customer, paymentMethod, note } = params;
  const amount = Math.max(0.01, roundMoney(params.amount));
  const previousUdhar = roundMoney(customer.udharBalance);
  const updatedUdhar = Math.max(0, roundMoney(previousUdhar - amount));
  const newTotalPaid = roundMoney(customer.totalPaid + amount);
  const paymentId = makeDocId('pay');
  const ledgerId = makeDocId('ldg');
  const dateKey = getTodayDateKey();
  const cleanNote = sanitizeString(note || 'Udhar payment received', LIMITS.NOTE_MAX);
  const description = sanitizeString(
    `Payment received (${paymentMethod.toUpperCase()})${note ? ` · ${note}` : ''}`,
    LIMITS.DESCRIPTION_MAX,
  );

  const path = `stores/${uid}/payments/${paymentId}`;
  try {
    const batch = writeBatch(db);

    batch.update(doc(db, 'stores', uid, 'customers', customer.id), {
      totalPaid: newTotalPaid,
      udharBalance: updatedUdhar,
      lastActivityAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'stores', uid, 'payments', paymentId), {
      ownerId: uid,
      customerId: customer.id,
      customerName: customer.name,
      amount,
      paymentMethod,
      note: cleanNote,
      previousUdhar,
      updatedUdhar,
      dateKey,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'stores', uid, 'ledger', ledgerId), {
      ownerId: uid,
      customerId: customer.id,
      customerName: customer.name,
      type: 'payment',
      refId: paymentId,
      description,
      debit: 0,
      credit: amount,
      balanceAfter: updatedUdhar,
      paymentMethod,
      dateKey,
      createdAt: serverTimestamp(),
    });

    await batch.commit();

    return {
      payment: {
        id: paymentId,
        ownerId: uid,
        customerId: customer.id,
        customerName: customer.name,
        amount,
        paymentMethod,
        note: cleanNote,
        previousUdhar,
        updatedUdhar,
        dateKey,
      },
      updatedCustomer: {
        ...customer,
        totalPaid: newTotalPaid,
        udharBalance: updatedUdhar,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
