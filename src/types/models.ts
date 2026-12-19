import type { Timestamp } from 'firebase/firestore';

export type UnitType = 'kg' | 'g' | 'l' | 'ml' | 'packet' | 'piece' | 'dozen';
export type PaymentMethod = 'cash' | 'upi' | 'udhar';
export type SettlementMethod = 'cash' | 'upi';
export type LanguageCode = 'hi' | 'gu' | 'en' | 'mixed';
export type UiLocale = 'en' | 'hi' | 'gu';

export interface StoreProfile {
  ownerId: string;
  storeName: string;
  ownerName: string;
  username?: string;
  phone: string;
  address: string;
  upiId: string;
  gstin?: string;
  gstInclusive?: boolean;
  currency: 'INR';
  defaultLanguage: LanguageCode;
  billSequence: number;
  chitthiSequence?: number;
  seeded: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Product {
  id: string;
  ownerId: string;
  name: string;
  normalizedName: string;
  aliases: string[];
  unit: UnitType;
  price: number;
  stock: number;
  category: string;
  gstRate?: number;
  hsnCode?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  normalizedName: string;
  phone: string;
  gstin?: string;
  totalPurchases: number;
  totalPaid: number;
  udharBalance: number;
  lastActivityAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BillItem {
  productId: string;
  name: string;
  qty: number;
  unit: UnitType;
  price: number;
  amount: number;
  hsnCode?: string;
  gstRate?: number;
  taxableValue?: number;
  gstAmount?: number;
  cgst?: number;
  sgst?: number;
  igst?: number;
}

export interface GstRateGroup {
  gstRate: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
}

export interface Bill {
  id: string;
  ownerId: string;
  billNumber: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  customerGstin?: string;
  items: BillItem[];
  subtotal: number;
  total: number;
  gstInclusive?: boolean;
  isInterState?: boolean;
  taxableTotal?: number;
  cgstTotal?: number;
  sgstTotal?: number;
  igstTotal?: number;
  totalTax?: number;
  roundOff?: number;
  gstSummary?: GstRateGroup[];
  paymentMethod: PaymentMethod;
  paidAmount: number;
  udharAdded: number;
  previousUdhar: number;
  updatedUdhar: number;
  transcript: string;
  language: LanguageCode;
  dateKey: string;
  chitthiNo?: string;
  promiseDate?: string;
  createdAt?: Timestamp;
}

export interface Payment {
  id: string;
  ownerId: string;
  customerId: string;
  customerName: string;
  amount: number;
  paymentMethod: SettlementMethod;
  note: string;
  previousUdhar: number;
  updatedUdhar: number;
  dateKey: string;
  createdAt?: Timestamp;
}

export interface LedgerEntry {
  id: string;
  ownerId: string;
  customerId: string;
  customerName: string;
  type: 'bill' | 'payment';
  refId: string;
  description: string;
  debit: number;
  credit: number;
  balanceAfter: number;
  paymentMethod: PaymentMethod;
  dateKey: string;
  chitthiNo?: string;
  createdAt?: Timestamp;
}

export interface VoiceSaleItem {
  name: string;
  qty: number;
  unit: UnitType | null;
  price?: number;
}

export interface VoiceSaleResult {
  intent: 'sale';
  customer_name: string | null;
  items: VoiceSaleItem[];
  payment_method: PaymentMethod | null;
  transcript: string;
  language: LanguageCode;
}

export interface VoicePaymentResult {
  intent: 'payment';
  customer_name: string;
  amount: number | null;
  settle_full: boolean;
  payment_method: SettlementMethod | null;
  transcript: string;
  language: LanguageCode;
}

export interface VoiceQueryResult {
  intent: 'query';
  query_type: 'all_udhar' | 'customer_udhar';
  customer_name: string | null;
  transcript: string;
  language: LanguageCode;
}

export interface VoiceErrorResult {
  intent: 'error';
  error: 'unclear';
  transcript?: string;
  message_en: string;
  message_hi: string;
  message_gu: string;
}

export type VoiceParseResult =
  | VoiceSaleResult
  | VoicePaymentResult
  | VoiceQueryResult
  | VoiceErrorResult;
