import type { Bill, Customer, StoreProfile, UiLocale } from '../types/models';
import { formatDateShort } from './validation';
import { formatINRFull } from './gst';

/**
 * Formats an Indian or international phone number to wa.me-compatible digits.
 * Returns null if fewer than 10 digits are present.
 */
export function normalizeWhatsAppPhone(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 10) return null;
  if (digits.length === 10) return `91${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `91${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, text: string): string | null {
  const normalized = normalizeWhatsAppPhone(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function getChitthiDisplayNo(bill: Pick<Bill, 'chitthiNo' | 'billNumber'>): string {
  return bill.chitthiNo || bill.billNumber;
}

export function buildChitthiWhatsAppText(bill: Bill, store: StoreProfile): string {
  const chitthiNo = getChitthiDisplayNo(bill);
  const lines = [
    `Namaste ${bill.customerName},`,
    `Udhar Chitthi ${chitthiNo} from ${store.storeName}.`,
    `Purchase Amount: ${formatINRFull(bill.total)}`,
    `Previous Udhar: ${formatINRFull(bill.previousUdhar)}`,
    `Total Udhar Due: ${formatINRFull(bill.updatedUdhar)}`,
  ];
  if (bill.promiseDate) {
    lines.push(`Promise to pay by: ${formatDateShort(bill.promiseDate)}`);
  }
  lines.push('Please clear your dues soon. Thank you!');
  return lines.join('\n');
}

export function getPendingUdharBillsForCustomer(customer: Customer, bills: Bill[]): Bill[] {
  return bills
    .filter((b) => b.customerId === customer.id && b.paymentMethod === 'udhar')
    .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
}

export function buildReminderMessage(
  customer: Customer,
  store: StoreProfile,
  pendingBills: Bill[],
  lang: UiLocale,
): string {
  const amount = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: customer.udharBalance % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(customer.udharBalance);

  const header =
    lang === 'hi'
      ? `प्रिय ${customer.name}, ${store.storeName} पर आपका बकाया ₹${amount} है। कृपया इसे जल्द चुका दें।`
      : lang === 'gu'
        ? `પ્રિય ${customer.name}, ${store.storeName} ખાતે તમારી બાકી રકમ ₹${amount} છે. કૃપા કરીને તે જલ્દી ચૂકવી દો.`
        : `Dear ${customer.name}, your pending balance at ${store.storeName} is ₹${amount}. Please clear it soon.`;

  if (pendingBills.length === 0) return header;

  const listTitle =
    lang === 'hi'
      ? 'बकाया उधार चिट्ठियां:'
      : lang === 'gu'
        ? 'બાકી ઉધાર ચિઠ્ઠીઓ:'
        : 'Pending Udhar Chitthis:';

  const billLines = pendingBills
    .slice(0, 12)
    .map(
      (b) => `• ${getChitthiDisplayNo(b)} (${formatDateShort(b.dateKey)}): ${formatINRFull(b.total)}`,
    );

  return `${header}\n\n${listTitle}\n${billLines.join('\n')}\n\n— ${store.storeName}`;
}
