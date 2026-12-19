import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, FileDown, MessageCircle, Printer, QrCode, Receipt, X } from 'lucide-react';
import type { Bill, StoreProfile } from '../types/models';
import {
  amountToIndianWords,
  calculateBillGst,
  formatIndianDateTime,
  formatINRFull,
} from '../lib/gst';
import { downloadBillReceiptPDF, downloadUdharChitthiPDF } from '../lib/pdfReceipt';
import { announce } from '../lib/announcer';
import { formatDateShort } from '../lib/validation';
import {
  buildChitthiWhatsAppText,
  buildWhatsAppUrl,
  getChitthiDisplayNo,
} from '../lib/udharShare';

interface BillReadyModalProps {
  bill: Bill;
  store: StoreProfile;
  onClose: () => void;
  onNewBill: () => void;
}

export function BillReadyModal({ bill, store, onClose, onNewBill }: BillReadyModalProps) {
  const isUdharBill = bill.paymentMethod === 'udhar';
  const [docMode, setDocMode] = useState<'chitthi' | 'gst'>(isUdharBill ? 'chitthi' : 'gst');
  const [layout, setLayout] = useState<'a4' | 'thermal'>('a4');

  // Inline phone prompt state when sharing on WhatsApp for a customer with no phone
  const [showPhonePrompt, setShowPhonePrompt] = useState(false);
  const [waPhoneInput, setWaPhoneInput] = useState(bill.customerPhone || '');
  const [waPhoneError, setWaPhoneError] = useState<string | null>(null);

  const computed = calculateBillGst(bill.items);
  const billDate = bill.createdAt?.toDate ? bill.createdAt.toDate() : new Date();
  const chitthiNo = getChitthiDisplayNo(bill);
  const waText = buildChitthiWhatsAppText(bill, store);
  const directWaUrl = bill.customerPhone ? buildWhatsAppUrl(bill.customerPhone, waText) : null;
  const promptWaUrl = buildWhatsAppUrl(waPhoneInput, waText);

  const handlePrint = () => {
    try {
      window.print();
      announce('bill_printed');
    } catch {
      // do not announce on failure
    }
  };

  const handleDownloadChitthi = () => {
    try {
      downloadUdharChitthiPDF(bill, store);
      announce('chitthi_downloaded');
    } catch {
      // do not announce on failure
    }
  };

  const handleDownloadBillPdf = () => {
    try {
      downloadBillReceiptPDF(bill, store);
      announce('bill_downloaded');
    } catch {
      // do not announce on failure
    }
  };

  return (
    <>
      {/* Screen Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm no-print">
        <div className="paper-card w-full max-w-2xl max-h-[92vh] rounded-2xl overflow-hidden flex flex-col text-[#241710] page-enter">
          {/* Header */}
          <div className="px-6 py-4 bg-[#2b180d] text-[#f6e7c5] flex items-center justify-between border-b-2 border-[#c9973e] shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-[#166534] flex items-center justify-center">
                <Check className="w-4 h-4 text-white" />
              </span>
              <div>
                <h2 className="font-display text-xl font-bold text-[#e6ba62]">
                  {docMode === 'chitthi' ? 'Udhar Chitthi Ready' : 'Bill Ready'}
                </h2>
                <p className="text-xs text-[#d8c5a2] tabular">
                  {docMode === 'chitthi' ? chitthiNo : bill.billNumber} · {bill.customerName}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-[#d8c5a2] hover:text-white transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Preview Content */}
          {docMode === 'chitthi' ? (
            <div className="p-5 overflow-y-auto flex-1 space-y-4 bg-[#f4ecdc]">
              {/* Udhar Chitthi Preview Card (Bahi Khata notebook style) */}
              <div className="bg-[#fbf6ec] rounded-xl overflow-hidden border-2 border-[#c9973e] mx-auto w-full max-w-lg text-sm shadow-sm">
                <div className="bg-[#2b180d] px-5 py-4 text-center text-[#f6e7c5] border-b-2 border-[#c9973e]">
                  <p className="font-display text-xl font-bold text-[#e6ba62] leading-tight">
                    {store.storeName}
                  </p>
                  <p className="text-[11px] text-[#e5d5b6] mt-0.5">
                    {[store.phone ? `Ph: ${store.phone}` : '', store.address]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p className="font-display text-sm font-bold tracking-widest text-[#fff8e0] mt-2">
                    UDHAR CHITTHI
                  </p>
                  <p className="text-xs text-[#e6ba62] mt-0.5">
                    ઉધાર ચિઠ્ઠી / उधार चिट्ठी
                  </p>
                </div>

                <div className="p-5 space-y-3.5">
                  <div className="flex flex-wrap justify-between gap-2 text-xs pb-2.5 border-b border-[#ddd0b7]">
                    <div>
                      <p className="font-mono font-bold text-[#6e1c24]">Chitthi No: {chitthiNo}</p>
                      <p className="text-[#241710] mt-1">
                        Customer: <strong>{bill.customerName}</strong>
                      </p>
                      {bill.customerPhone && (
                        <p className="text-[#665142]">Ph: {bill.customerPhone}</p>
                      )}
                    </div>
                    <div className="text-right text-[#665142]">
                      <p>{formatIndianDateTime(billDate)}</p>
                      {bill.promiseDate && (
                        <p className="font-semibold text-[#6e1c24] mt-1">
                          Promise: {formatDateShort(bill.promiseDate)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Items table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-[#f6e7c5] text-[#2b180d]">
                          <th className="py-1.5 px-2 text-left">#</th>
                          <th className="py-1.5 px-2 text-left">Item</th>
                          <th className="py-1.5 px-2 text-right">Qty</th>
                          <th className="py-1.5 px-2 text-right">Rate</th>
                          <th className="py-1.5 px-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e6d9c2]">
                        {bill.items.map((item, idx) => (
                          <tr key={`uc-${item.productId}-${idx}`}>
                            <td className="py-1.5 px-2">{idx + 1}</td>
                            <td className="py-1.5 px-2 font-medium">{item.name}</td>
                            <td className="py-1.5 px-2 text-right font-mono tabular">
                              {item.qty} {item.unit}
                            </td>
                            <td className="py-1.5 px-2 text-right font-mono tabular text-[#665142]">
                              {formatINRFull(item.price)}
                            </td>
                            <td className="py-1.5 px-2 text-right font-mono tabular font-semibold">
                              {formatINRFull(item.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Totals */}
                  <div className="pt-2 border-t border-[#ddd0b7] space-y-1.5 text-xs font-mono tabular max-w-[270px] ml-auto">
                    <div className="flex justify-between text-[#665142]">
                      <span className="font-sans">This Purchase Total</span>
                      <span>{formatINRFull(bill.total)}</span>
                    </div>
                    <div className="flex justify-between text-[#665142]">
                      <span className="font-sans">Previous Udhar Balance</span>
                      <span>{formatINRFull(bill.previousUdhar)}</span>
                    </div>
                    <div className="flex justify-between items-center px-3 py-2 rounded-lg bg-[#6e1c24] text-[#f6e7c5] font-bold text-sm mt-1">
                      <span className="font-sans text-xs tracking-wide">TOTAL UDHAR DUE</span>
                      <span className="text-[#e6ba62]">{formatINRFull(bill.updatedUdhar)}</span>
                    </div>
                  </div>

                  {/* Signature lines */}
                  <div className="grid grid-cols-2 gap-8 pt-8 text-center text-[11px] text-[#665142]">
                    <div className="border-t border-[#665142] pt-1">Customer Signature</div>
                    <div className="border-t border-[#665142] pt-1">Shopkeeper Signature</div>
                  </div>

                  <p className="text-center text-[11px] italic text-[#6e1c24] pt-2 border-t border-[#e6d9c2]">
                    Please clear your dues soon. Thank you!
                  </p>
                  <p className="text-center text-[10px] text-[#665142]">
                    Powered by Crystal Counter
                  </p>
                </div>
              </div>

              {/* Inline phone number prompt if customer has no phone for WhatsApp */}
              {showPhonePrompt && (
                <div className="max-w-lg mx-auto p-4 rounded-xl bg-white border border-[#c9973e] space-y-2.5 text-sm">
                  <p className="font-semibold text-[#2b180d]">
                    Enter customer phone number to share on WhatsApp:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="tel"
                      value={waPhoneInput}
                      onChange={(e) => {
                        setWaPhoneInput(e.target.value);
                        setWaPhoneError(null);
                      }}
                      placeholder="10-digit mobile number (e.g. 9876543210)"
                      className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border paper-rule text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#c9973e]/50"
                    />
                    {promptWaUrl ? (
                      <a
                        href={promptWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setShowPhonePrompt(false)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#166534] text-white text-xs font-semibold hover:bg-[#14532d]"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Open WhatsApp
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setWaPhoneError('Please enter a valid 10-digit mobile number.')
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#166534] text-white text-xs font-semibold opacity-70"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Open WhatsApp
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowPhonePrompt(false);
                        setWaPhoneError(null);
                      }}
                      className="px-3 py-2 rounded-lg bg-white border paper-rule text-xs text-[#665142]"
                    >
                      Cancel
                    </button>
                  </div>
                  {waPhoneError && <p className="text-xs text-[#991b1b]">{waPhoneError}</p>}
                </div>
              )}
            </div>
          ) : (
            /* Existing GST Invoice Preview (unchanged) */
            <div className="p-5 overflow-y-auto flex-1 space-y-4 bg-[#f4ecdc]">
              {isUdharBill && (
                <button
                  type="button"
                  onClick={() => setDocMode('chitthi')}
                  className="text-xs font-semibold text-[#6e1c24] underline hover:text-[#2b180d]"
                >
                  ← Back to Udhar Chitthi
                </button>
              )}
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#665142]">Print Format</span>
                <div className="inline-flex rounded-lg bg-white p-1 border paper-rule">
                  <button
                    type="button"
                    onClick={() => setLayout('a4')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                      layout === 'a4' ? 'bg-[#2b180d] text-[#e6ba62]' : 'text-[#665142]'
                    }`}
                  >
                    A4 Tax Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayout('thermal')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                      layout === 'thermal' ? 'bg-[#2b180d] text-[#e6ba62]' : 'text-[#665142]'
                    }`}
                  >
                    80mm Thermal
                  </button>
                </div>
              </div>

              {/* Live Bill Preview Card */}
              <div
                className={`bg-white rounded-xl overflow-hidden border paper-rule mx-auto transition-all ${
                  layout === 'thermal' ? 'max-w-[300px] text-xs' : 'w-full text-sm'
                }`}
              >
                <div className="bg-[#2b180d] px-4 py-3 text-[#f6e7c5] border-b-2 border-[#c9973e]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-lg font-bold text-[#e6ba62] leading-tight">
                        {store.storeName}
                      </p>
                      <p className="text-[11px] text-[#e5d5b6] mt-0.5">
                        {[store.phone ? `Ph: ${store.phone}` : '', store.address]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {store.gstin && (
                        <p className="text-[10px] font-mono text-[#e6ba62] mt-0.5">
                          GSTIN: {store.gstin}
                        </p>
                      )}
                    </div>
                    {layout === 'a4' && (
                      <span className="text-[10px] text-[#d8c5a2] whitespace-nowrap">
                        Powered by Crystal Counter
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  <div className="flex flex-wrap justify-between gap-2 text-xs pb-2.5 border-b paper-rule">
                    <div>
                      <p className="font-bold text-[#241710] uppercase">Tax Invoice</p>
                      <p className="text-[#665142]">
                        Billed to: <strong className="text-[#241710]">{bill.customerName}</strong>
                      </p>
                      {bill.customerPhone && (
                        <p className="text-[#665142]">Ph: {bill.customerPhone}</p>
                      )}
                      {bill.customerGstin && (
                        <p className="font-mono text-[#665142]">GSTIN: {bill.customerGstin}</p>
                      )}
                    </div>
                    <div className={layout === 'thermal' ? 'text-left' : 'text-right'}>
                      <p className="font-mono font-semibold">{bill.billNumber}</p>
                      <p className="text-[#665142]">{formatIndianDateTime(billDate)}</p>
                      <p className="font-semibold text-[#6e1c24] uppercase mt-0.5">
                        {bill.paymentMethod}
                      </p>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-[#f6e7c5] text-[#2b180d]">
                          <th className="py-1.5 px-2 text-left">#</th>
                          <th className="py-1.5 px-2 text-left">Item</th>
                          <th className="py-1.5 px-2 text-right">Qty</th>
                          <th className="py-1.5 px-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eee5d5]">
                        {computed.items.map((item, idx) => (
                          <tr key={`${item.productId}-${idx}`}>
                            <td className="py-1.5 px-2">{idx + 1}</td>
                            <td className="py-1.5 px-2 font-medium">
                              {item.name}
                              <div className="text-[10px] text-[#665142] font-mono">
                                @ {formatINRFull(item.price)}/{item.unit}
                              </div>
                            </td>
                            <td className="py-1.5 px-2 text-right font-mono tabular">
                              {item.qty} {item.unit}
                            </td>
                            <td className="py-1.5 px-2 text-right font-mono tabular font-semibold">
                              {formatINRFull(item.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* GST Summary + Totals */}
                  <div className="grid gap-3 pt-2 border-t paper-rule sm:grid-cols-2">
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold text-[#6e1c24]">
                        5% GST Inclusive
                      </div>
                      <p className="text-[11px] text-[#665142]">
                        CGST 2.5% + SGST 2.5% included in prices.
                      </p>
                      <p className="text-[10px] italic text-[#665142]">
                        {amountToIndianWords(computed.grandTotal)}
                      </p>
                    </div>

                    <div className="space-y-1 text-xs font-mono tabular">
                      <div className="flex justify-between text-[#665142]">
                        <span>Taxable Value</span>
                        <span>{formatINRFull(computed.taxableTotal)}</span>
                      </div>
                      <div className="flex justify-between text-[#665142]">
                        <span>CGST 2.5%</span>
                        <span>{formatINRFull(computed.cgstTotal)}</span>
                      </div>
                      <div className="flex justify-between text-[#665142]">
                        <span>SGST 2.5%</span>
                        <span>{formatINRFull(computed.sgstTotal)}</span>
                      </div>
                      <div className="flex justify-between text-[#665142]">
                        <span>Round Off</span>
                        <span>
                          {computed.roundOff >= 0 ? '+' : ''}
                          {formatINRFull(computed.roundOff)}
                        </span>
                      </div>
                      <div className="flex justify-between px-2 py-1.5 rounded bg-[#f6e7c5] border border-[#c9973e] font-bold text-[#2b180d] text-sm mt-1">
                        <span>Grand Total</span>
                        <span>{formatINRFull(computed.grandTotal)}</span>
                      </div>
                      <div className="flex justify-between pt-1">
                        <span>Paid</span>
                        <span>{formatINRFull(bill.paidAmount)}</span>
                      </div>
                      <div className="flex justify-between text-[#665142]">
                        <span>Prev. Udhar</span>
                        <span>{formatINRFull(bill.previousUdhar)}</span>
                      </div>
                      <div className="flex justify-between font-bold text-[#6e1c24]">
                        <span>Remaining Udhar</span>
                        <span>{formatINRFull(bill.updatedUdhar)}</span>
                      </div>
                    </div>
                  </div>

                  {/* UPI QR Footer */}
                  <div className="pt-2.5 border-t paper-rule flex items-center justify-between gap-2 text-[10px] text-[#665142]">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded border border-[#c9973e] bg-[#fbf6ec] flex items-center justify-center">
                        <QrCode className="w-5 h-5 text-[#2b180d]" />
                      </div>
                      <span>{store.upiId ? `UPI: ${store.upiId}` : 'UPI Scan Placeholder'}</span>
                    </div>
                    <span className="italic">Thank you! Powered by Crystal Counter</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Action Footer */}
          {docMode === 'chitthi' ? (
            <div className="px-5 py-4 bg-[#fbf6ec] border-t paper-rule flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onNewBill}
                className="px-3.5 py-2 rounded-lg bg-white border paper-rule text-xs font-medium text-[#241710] hover:bg-[#f2e8d4] transition-colors"
              >
                New Bill
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadChitthi}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6e1c24] text-[#f6e7c5] text-xs font-semibold hover:bg-[#4f1218] transition-colors"
                >
                  <FileDown className="w-4 h-4 text-[#e6ba62]" />
                  Download Chitthi (PDF)
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2b180d] text-[#f6e7c5] text-xs font-semibold hover:bg-[#442715] transition-colors"
                >
                  <Printer className="w-4 h-4 text-[#e6ba62]" />
                  Print
                </button>
                {directWaUrl ? (
                  <a
                    href={directWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#166534] text-white text-xs font-semibold hover:bg-[#14532d] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Share on WhatsApp
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowPhonePrompt(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#166534] text-white text-xs font-semibold hover:bg-[#14532d] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Share on WhatsApp
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDocMode('gst')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#c9973e] text-[#2b180d] text-xs font-semibold hover:bg-[#f6e7c5] transition-colors"
                >
                  <Receipt className="w-4 h-4 text-[#6e1c24]" />
                  Also generate GST Invoice
                </button>
              </div>
            </div>
          ) : (
            <div className="px-6 py-4 bg-[#fbf6ec] border-t paper-rule flex flex-wrap items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={onNewBill}
                className="px-4 py-2.5 rounded-lg bg-white border paper-rule text-sm font-medium text-[#241710] hover:bg-[#f2e8d4] transition-colors"
              >
                New Bill
              </button>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2b180d] text-[#f6e7c5] text-sm font-semibold hover:bg-[#442715] transition-colors"
                >
                  <Printer className="w-4 h-4 text-[#e6ba62]" />
                  Print ({layout === 'thermal' ? '80mm' : 'A4'})
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBillPdf}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6e1c24] text-[#f6e7c5] text-sm font-semibold hover:bg-[#4f1218] transition-colors"
                >
                  <FileDown className="w-4 h-4 text-[#e6ba62]" />
                  Download PDF
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dedicated Print-Only Portal attached to document.body */}
      {createPortal(
        <div className="hidden print-only-portal">
          {docMode === 'chitthi' ? (
            <div className="print-a4 p-6">
              <div className="border-b-2 border-[#2b180d] pb-2 mb-3 text-center">
                <h1 className="text-xl font-bold">{store.storeName}</h1>
                <p className="text-xs">
                  {[store.phone ? `Ph: ${store.phone}` : '', store.address]
                    .filter(Boolean)
                    .join(' | ')}
                </p>
                <p className="font-bold text-sm mt-1">UDHAR CHITTHI</p>
                <p className="text-xs">ઉધાર ચિઠ્ઠી / उधार चिट्ठी</p>
              </div>
              <div className="flex justify-between text-xs mb-3">
                <div>
                  <p className="font-mono font-bold">Chitthi No: {chitthiNo}</p>
                  <p>Customer: {bill.customerName}</p>
                  {bill.customerPhone && <p>Ph: {bill.customerPhone}</p>}
                </div>
                <div className="text-right">
                  <p>{formatIndianDateTime(billDate)}</p>
                  {bill.promiseDate && (
                    <p className="font-semibold">
                      Promise to pay by: {formatDateShort(bill.promiseDate)}
                    </p>
                  )}
                </div>
              </div>
              <table className="w-full text-xs border-collapse mb-3">
                <thead>
                  <tr className="border-y border-black">
                    <th className="py-1 text-left">#</th>
                    <th className="py-1 text-left">Item</th>
                    <th className="py-1 text-right">Qty</th>
                    <th className="py-1 text-right">Rate</th>
                    <th className="py-1 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {bill.items.map((it, idx) => (
                    <tr key={`prc-${idx}`} className="border-b border-gray-300">
                      <td className="py-1">{idx + 1}</td>
                      <td className="py-1">{it.name}</td>
                      <td className="py-1 text-right">
                        {it.qty} {it.unit}
                      </td>
                      <td className="py-1 text-right">{formatINRFull(it.price)}</td>
                      <td className="py-1 text-right">{formatINRFull(it.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="text-xs space-y-1 ml-auto max-w-[240px]">
                <div className="flex justify-between">
                  <span>This Purchase Total:</span>
                  <span>{formatINRFull(bill.total)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Previous Udhar Balance:</span>
                  <span>{formatINRFull(bill.previousUdhar)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm border-y border-black py-1">
                  <span>TOTAL UDHAR DUE:</span>
                  <span>{formatINRFull(bill.updatedUdhar)}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-12 mt-12 text-center text-xs">
                <div className="border-t border-black pt-1">Customer Signature</div>
                <div className="border-t border-black pt-1">Shopkeeper Signature</div>
              </div>
              <p className="text-[11px] text-center italic mt-6 pt-2 border-t border-gray-400">
                Please clear your dues soon. Thank you!
              </p>
              <p className="text-[10px] text-center">Powered by Crystal Counter</p>
            </div>
          ) : (
            <div className={layout === 'thermal' ? 'print-thermal p-2' : 'print-a4 p-6'}>
              <div className="border-b-2 border-[#2b180d] pb-2 mb-3">
                <h1 className="text-xl font-bold">{store.storeName}</h1>
                <p className="text-xs">
                  {[store.phone ? `Ph: ${store.phone}` : '', store.address].filter(Boolean).join(' | ')}
                </p>
                {store.gstin && <p className="text-xs font-mono">GSTIN: {store.gstin}</p>}
              </div>
              <div className="flex justify-between text-xs mb-3">
                <div>
                  <p className="font-bold">TAX INVOICE</p>
                  <p>To: {bill.customerName}</p>
                  {bill.customerPhone && <p>Ph: {bill.customerPhone}</p>}
                  {bill.customerGstin && <p>GSTIN: {bill.customerGstin}</p>}
                </div>
                <div className="text-right">
                  <p className="font-mono font-bold">{bill.billNumber}</p>
                  <p>{formatIndianDateTime(billDate)}</p>
                  <p>Mode: {bill.paymentMethod.toUpperCase()}</p>
                </div>
              </div>
              <table className="w-full text-xs border-collapse mb-3">
                <thead>
                  <tr className="border-y border-black">
                    <th className="py-1 text-left">#</th>
                    <th className="py-1 text-left">Item</th>
                    <th className="py-1 text-right">Qty</th>
                    <th className="py-1 text-right">Rate</th>
                    <th className="py-1 text-right">Amt</th>
                  </tr>
                </thead>
                <tbody>
                  {computed.items.map((it, idx) => (
                    <tr key={`pr-${idx}`} className="border-b border-gray-300">
                      <td className="py-1">{idx + 1}</td>
                      <td className="py-1">{it.name}</td>
                      <td className="py-1 text-right">
                        {it.qty} {it.unit}
                      </td>
                      <td className="py-1 text-right">{formatINRFull(it.price)}</td>
                      <td className="py-1 text-right">{formatINRFull(it.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="text-xs space-y-1 ml-auto max-w-[220px]">
                <div className="flex justify-between">
                  <span>Taxable Value:</span>
                  <span>{formatINRFull(computed.taxableTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>CGST 2.5%:</span>
                  <span>{formatINRFull(computed.cgstTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>SGST 2.5%:</span>
                  <span>{formatINRFull(computed.sgstTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Round Off:</span>
                  <span>{formatINRFull(computed.roundOff)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm border-y border-black py-1">
                  <span>Grand Total:</span>
                  <span>{formatINRFull(computed.grandTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Paid:</span>
                  <span>{formatINRFull(bill.paidAmount)}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>Remaining Udhar:</span>
                  <span>{formatINRFull(bill.updatedUdhar)}</span>
                </div>
              </div>
              <p className="text-[11px] italic mt-3">{amountToIndianWords(computed.grandTotal)}</p>
              <p className="text-[10px] text-center mt-5 pt-2 border-t border-gray-400">
                Thank you for shopping with us! Powered by Crystal Counter
              </p>
            </div>
          )}
        </div>,
        document.body
      )}
    </>
  );
}
