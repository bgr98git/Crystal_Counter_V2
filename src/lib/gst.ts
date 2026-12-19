import type { BillItem, GstRateGroup } from '../types/models';
import { roundMoney } from './validation';

export const FIXED_GST_RATE = 5;

export interface ComputedGstLine {
  lineGross: number;
  taxableValue: number;
  gstRate: number;
  gstAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalWithTax: number;
}

export interface ComputedBillTotals {
  items: BillItem[];
  rawSubtotal: number;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  totalTax: number;
  exactGrandTotal: number;
  roundOff: number;
  grandTotal: number;
  gstSummary: GstRateGroup[];
}

export function calculateItemGst(
  qty: number,
  rate: number,
  _gstRateRaw?: number,
  _gstInclusive = true,
  _isInterState = false,
): ComputedGstLine {
  const safeQty = Math.max(0, Number.isFinite(qty) ? qty : 0);
  const safeRate = Math.max(0, Number.isFinite(rate) ? rate : 0);
  const lineGross = roundMoney(safeQty * safeRate);

  const taxableValue = roundMoney(lineGross / 1.05);
  const gstAmount = roundMoney(lineGross - taxableValue);
  const cgst = roundMoney(gstAmount / 2);
  const sgst = roundMoney(gstAmount - cgst);

  return {
    lineGross,
    taxableValue,
    gstRate: FIXED_GST_RATE,
    gstAmount,
    cgst,
    sgst,
    igst: 0,
    totalWithTax: lineGross,
  };
}

export function calculateBillGst(
  items: BillItem[],
  _gstInclusive = true,
  _isInterState = false,
): ComputedBillTotals {
  let rawSubtotal = 0;
  let exactGrandTotal = 0;

  const computedItems: BillItem[] = items.map((item) => {
    const line = calculateItemGst(item.qty, item.price);
    rawSubtotal += line.lineGross;
    exactGrandTotal += line.totalWithTax;

    return {
      ...item,
      amount: line.totalWithTax,
      gstRate: FIXED_GST_RATE,
      hsnCode: '',
      taxableValue: line.taxableValue,
      gstAmount: line.gstAmount,
      cgst: line.cgst,
      sgst: line.sgst,
      igst: 0,
    };
  });

  rawSubtotal = roundMoney(rawSubtotal);
  exactGrandTotal = roundMoney(exactGrandTotal);
  const grandTotal = Math.round(exactGrandTotal);
  const roundOff = roundMoney(grandTotal - exactGrandTotal);

  const taxableTotal = roundMoney(grandTotal / 1.05);
  const totalTax = roundMoney(grandTotal - taxableTotal);
  const cgstTotal = roundMoney(totalTax / 2);
  const sgstTotal = roundMoney(totalTax - cgstTotal);

  const gstSummary: GstRateGroup[] =
    computedItems.length > 0
      ? [
          {
            gstRate: FIXED_GST_RATE,
            taxableValue: taxableTotal,
            cgst: cgstTotal,
            sgst: sgstTotal,
            igst: 0,
            totalTax,
          },
        ]
      : [];

  return {
    items: computedItems,
    rawSubtotal,
    taxableTotal,
    cgstTotal,
    sgstTotal,
    igstTotal: 0,
    totalTax,
    exactGrandTotal,
    roundOff,
    grandTotal,
    gstSummary,
  };
}

export function formatINRFull(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return `${TENS[t]}${o ? ` ${ONES[o]}` : ''}`;
}

function threeDigits(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h === 0) return twoDigits(rem);
  return `${ONES[h]} Hundred${rem ? ` ${twoDigits(rem)}` : ''}`;
}

export function amountToIndianWords(amount: number): string {
  const safe = Math.max(0, roundMoney(Number.isFinite(amount) ? amount : 0));
  const rupees = Math.floor(safe);
  const paise = Math.round((safe - rupees) * 100);

  if (rupees === 0 && paise === 0) {
    return 'Zero Rupees Only';
  }

  const parts: string[] = [];
  let rem = rupees;

  const crores = Math.floor(rem / 10000000);
  rem %= 10000000;
  if (crores > 0) parts.push(`${twoDigits(crores)} Crore`);

  const lakhs = Math.floor(rem / 100000);
  rem %= 100000;
  if (lakhs > 0) parts.push(`${twoDigits(lakhs)} Lakh`);

  const thousands = Math.floor(rem / 1000);
  rem %= 1000;
  if (thousands > 0) parts.push(`${twoDigits(thousands)} Thousand`);

  if (rem > 0) parts.push(threeDigits(rem));

  let result = rupees > 0 ? `${parts.join(' ')} Rupee${rupees === 1 ? '' : 's'}` : '';
  if (paise > 0) {
    const pText = `${twoDigits(paise)} Paise`;
    result = result ? `${result} and ${pText}` : pText;
  }
  return `${result} Only`;
}

export function formatIndianDateTime(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const hh = String(hours).padStart(2, '0');
  return `${day} ${month} ${year}, ${hh}:${minutes}:${seconds} ${ampm}`;
}
