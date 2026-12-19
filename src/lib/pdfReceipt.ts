import { jsPDF } from 'jspdf';
import type { Bill, Customer, LedgerEntry, StoreProfile } from '../types/models';
import { amountToIndianWords, calculateBillGst, formatIndianDateTime } from './gst';
import { formatDateShort } from './validation';

function rs(val: number): string {
  const safe = Number.isFinite(val) ? val : 0;
  return `Rs. ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)}`;
}

export function downloadBillReceiptPDF(bill: Bill, store: StoreProfile) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentW = pageWidth - margin * 2;

  const computed = calculateBillGst(bill.items);

  // Dark Walnut Header Band
  doc.setFillColor(43, 24, 13);
  doc.rect(0, 0, pageWidth, 38, 'F');
  doc.setFillColor(201, 151, 62);
  doc.rect(0, 38, pageWidth, 1.4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(230, 186, 98);
  doc.text(store.storeName, margin, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(246, 231, 197);
  const infoParts = [
    store.phone ? `Ph: ${store.phone}` : '',
    store.address || '',
  ].filter(Boolean);
  if (infoParts.length > 0) {
    doc.text(infoParts.join('  |  '), margin, 25);
  }
  if (store.gstin) {
    doc.text(`GSTIN: ${store.gstin}`, margin, 31.5);
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(228, 215, 191);
  doc.text('Powered by Crystal Counter', pageWidth - margin, 16, { align: 'right' });

  let y = 50;

  // TAX INVOICE Title Row
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(36, 23, 16);
  doc.text('TAX INVOICE', margin, y);

  const createdDate = bill.createdAt?.toDate ? bill.createdAt.toDate() : new Date();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(70, 56, 46);
  doc.text(`Bill No: ${bill.billNumber}`, pageWidth - margin, y - 2, { align: 'right' });
  doc.text(`Date: ${formatIndianDateTime(createdDate)}`, pageWidth - margin, y + 3.5, {
    align: 'right',
  });

  y += 10;
  doc.setDrawColor(221, 208, 183);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Billed To & Payment Mode
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(110, 28, 36);
  doc.text('Billed To:', margin, y);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(36, 23, 16);
  doc.text(bill.customerName, margin + 22, y);

  doc.setFont('helvetica', 'normal');
  doc.text(`Payment Method: ${bill.paymentMethod.toUpperCase()}`, pageWidth - margin, y, {
    align: 'right',
  });

  let custY = y + 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(102, 81, 66);
  if (bill.customerPhone) {
    doc.text(`Phone: ${bill.customerPhone}`, margin + 22, custY);
    custY += 4.5;
  }
  if (bill.customerGstin) {
    doc.text(`GSTIN: ${bill.customerGstin}`, margin + 22, custY);
    custY += 4.5;
  }
  doc.text('Prices are inclusive of 5% GST (CGST 2.5% + SGST 2.5%)', pageWidth - margin, y + 5, {
    align: 'right',
  });

  y = Math.max(custY + 5, y + 14);

  // Item Table Header
  doc.setFillColor(246, 231, 197);
  doc.rect(margin, y - 5, contentW, 8.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(43, 24, 13);

  doc.text('#', margin + 2, y + 0.5);
  doc.text('Item Description', margin + 10, y + 0.5);
  doc.text('Qty / Unit', margin + 106, y + 0.5, { align: 'right' });
  doc.text('Rate', margin + 138, y + 0.5, { align: 'right' });
  doc.text('Amount', pageWidth - margin - 2, y + 0.5, { align: 'right' });
  y += 9;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(36, 23, 16);

  computed.items.forEach((item, idx) => {
    if (y > 235) {
      doc.addPage();
      y = 20;
    }
    doc.text(String(idx + 1), margin + 2, y);
    doc.text(item.name.slice(0, 44), margin + 10, y);
    doc.text(`${item.qty} ${item.unit}`, margin + 106, y, { align: 'right' });
    doc.text(rs(item.price), margin + 138, y, { align: 'right' });
    doc.text(rs(item.amount), pageWidth - margin - 2, y, { align: 'right' });
    y += 7;
    doc.setDrawColor(232, 223, 206);
    doc.setLineWidth(0.2);
    doc.line(margin, y - 3, pageWidth - margin, y - 3);
  });

  y += 5;

  // Two-column bottom section: Amount in Words & UPI (left) + GST Totals Box (right)
  const leftWidth = 102;
  const rightX = margin + leftWidth + 8;

  // Left: Amount in words + GST note
  let gstY = y + 2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(110, 28, 36);
  doc.text('GST Note', margin, gstY);
  gstY += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(102, 81, 66);
  doc.text('All prices are GST-inclusive at a fixed 5% rate.', margin, gstY);
  gstY += 4;
  doc.text('(CGST 2.5% + SGST 2.5%)', margin, gstY);

  // Amount in words
  gstY += 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(102, 81, 66);
  doc.text('Amount in Words:', margin, gstY);
  gstY += 4.5;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(36, 23, 16);
  const wordsLines = doc.splitTextToSize(amountToIndianWords(computed.grandTotal), leftWidth);
  doc.text(wordsLines, margin, gstY);
  gstY += wordsLines.length * 4 + 5;

  // UPI QR Placeholder Box
  doc.setDrawColor(201, 151, 62);
  doc.setFillColor(251, 246, 236);
  doc.rect(margin, gstY, 26, 26, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(102, 81, 66);
  doc.text('UPI QR', margin + 13, gstY + 11, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.text('SCAN TO PAY', margin + 13, gstY + 15.5, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(43, 24, 13);
  doc.text('UPI Payment', margin + 30, gstY + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(102, 81, 66);
  doc.text(store.upiId || 'Ask counter for UPI ID', margin + 30, gstY + 13);
  doc.text('Save paper — keep digital receipt.', margin + 30, gstY + 18);

  // Right: Totals Summary
  let totY = y + 2;
  const labelX = rightX;
  const valX = pageWidth - margin;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(70, 56, 46);
  doc.text('Taxable Value:', labelX, totY);
  doc.text(rs(computed.taxableTotal), valX, totY, { align: 'right' });
  totY += 5.5;

  doc.text('CGST 2.5%:', labelX, totY);
  doc.text(rs(computed.cgstTotal), valX, totY, { align: 'right' });
  totY += 5.5;
  doc.text('SGST 2.5%:', labelX, totY);
  doc.text(rs(computed.sgstTotal), valX, totY, { align: 'right' });
  totY += 5.5;

  doc.text('Round Off:', labelX, totY);
  doc.text(`${computed.roundOff >= 0 ? '+' : ''}${rs(computed.roundOff)}`, valX, totY, {
    align: 'right',
  });
  totY += 7;

  // Highlighted Grand Total in Gold
  doc.setFillColor(246, 231, 197);
  doc.setDrawColor(201, 151, 62);
  doc.rect(labelX - 3, totY - 5.5, valX - labelX + 5, 9.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(43, 24, 13);
  doc.text('Grand Total:', labelX, totY + 0.8);
  doc.text(rs(computed.grandTotal), valX, totY + 0.8, { align: 'right' });
  totY += 10.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(70, 56, 46);
  doc.text('Amount Paid:', labelX, totY);
  doc.text(rs(bill.paidAmount), valX, totY, { align: 'right' });
  totY += 5.5;

  doc.text('Previous Udhar:', labelX, totY);
  doc.text(rs(bill.previousUdhar), valX, totY, { align: 'right' });
  totY += 6;

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(bill.updatedUdhar > 0 ? 110 : 22, bill.updatedUdhar > 0 ? 28 : 101, bill.updatedUdhar > 0 ? 36 : 52);
  doc.text('Remaining Udhar:', labelX, totY);
  doc.text(rs(bill.updatedUdhar), valX, totY, { align: 'right' });

  // Footer
  const footY = 278;
  doc.setDrawColor(221, 208, 183);
  doc.setLineWidth(0.3);
  doc.line(margin, footY - 6, pageWidth - margin, footY - 6);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.setTextColor(102, 81, 66);
  doc.text(
    'Thank you for shopping with us! — Powered by Crystal Counter',
    pageWidth / 2,
    footY,
    { align: 'center' },
  );

  doc.save(`${bill.billNumber}_${bill.customerName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
}

export function downloadCustomerStatementPDF(
  customer: Customer,
  entries: LedgerEntry[],
  store: StoreProfile,
) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  // Dark brown header
  doc.setFillColor(43, 24, 13);
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setFillColor(201, 151, 62);
  doc.rect(0, 30, pageWidth, 1.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(230, 186, 98);
  doc.text(store.storeName, margin, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(246, 231, 197);
  doc.text(
    [store.phone ? `Ph: ${store.phone}` : '', store.gstin ? `GSTIN: ${store.gstin}` : '']
      .filter(Boolean)
      .join('  |  '),
    margin,
    22,
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('BAHI KHATA STATEMENT', pageWidth - margin, 16, { align: 'right' });

  let y = 42;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(36, 23, 16);
  doc.text(`Customer: ${customer.name}`, margin, y);
  doc.text(`Current Udhar: ${rs(customer.udharBalance)}`, pageWidth - margin, y, { align: 'right' });
  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(102, 81, 66);
  doc.text(
    `${customer.phone ? `Ph: ${customer.phone}  |  ` : ''}Total Purchases: ${rs(customer.totalPurchases)}  |  Total Paid: ${rs(customer.totalPaid)}`,
    margin,
    y,
  );
  y += 8;

  // Header row
  doc.setFillColor(246, 231, 197);
  doc.rect(margin, y - 4.5, pageWidth - margin * 2, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(43, 24, 13);
  doc.text('Date', margin + 2, y + 0.5);
  doc.text('Details', margin + 30, y + 0.5);
  doc.text('Mode', margin + 106, y + 0.5);
  doc.text('Debit (+)', margin + 136, y + 0.5, { align: 'right' });
  doc.text('Credit (-)', margin + 160, y + 0.5, { align: 'right' });
  doc.text('Balance', pageWidth - margin - 2, y + 0.5, { align: 'right' });
  y += 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(36, 23, 16);
  for (const entry of entries) {
    if (y > 275) {
      doc.addPage();
      y = 20;
    }
    doc.text(formatDateShort(entry.dateKey), margin + 2, y);
    doc.text(entry.description.slice(0, 42), margin + 30, y);
    doc.text(entry.paymentMethod.toUpperCase(), margin + 106, y);
    doc.text(entry.debit > 0 ? rs(entry.debit) : '-', margin + 136, y, { align: 'right' });
    doc.text(entry.credit > 0 ? rs(entry.credit) : '-', margin + 160, y, { align: 'right' });
    doc.text(rs(entry.balanceAfter), pageWidth - margin - 2, y, { align: 'right' });
    y += 6;
    doc.setDrawColor(230, 222, 208);
    doc.setLineWidth(0.2);
    doc.line(margin, y - 2.2, pageWidth - margin, y - 2.2);
  }

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(102, 81, 66);
  doc.text('Powered by Crystal Counter', pageWidth / 2, 286, { align: 'center' });

  doc.save(`Statement_${customer.name.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
}
