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

/**
 * Renders multilingual (Gujarati/Hindi/English) text to a crisp high-DPI PNG data URL
 * so jsPDF can embed Indic scripts cleanly without bundling large font files.
 */
function renderUnicodeTextToPng(
  text: string,
  options: {
    fontSizePx: number;
    color: string;
    fontWeight?: string;
    maxWidthPx: number;
    lineHeightPx?: number;
    align?: 'left' | 'center' | 'right';
  },
): { dataUrl: string; widthMm: number; heightMm: number } {
  const scale = 3;
  const lineHeight = options.lineHeightPx ?? Math.round(options.fontSizePx * 1.45);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', widthMm: 0, heightMm: 0 };
  }

  const font = `${options.fontWeight ?? '600'} ${options.fontSizePx}px "Noto Sans Gujarati", "Noto Sans Devanagari", "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.font = font;

  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(' ');
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > options.maxWidthPx && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }

  const heightPx = Math.max(lineHeight, lines.length * lineHeight + 6);
  canvas.width = Math.ceil(options.maxWidthPx * scale);
  canvas.height = Math.ceil(heightPx * scale);

  ctx.scale(scale, scale);
  ctx.font = font;
  ctx.fillStyle = options.color;
  ctx.textBaseline = 'top';
  ctx.textAlign = options.align ?? 'left';

  const drawX =
    options.align === 'center'
      ? options.maxWidthPx / 2
      : options.align === 'right'
        ? options.maxWidthPx
        : 0;

  lines.forEach((line, idx) => {
    ctx.fillText(line, drawX, idx * lineHeight + 2);
  });

  // 96 CSS px = 25.4 mm
  const pxToMm = 25.4 / 96;
  return {
    dataUrl: canvas.toDataURL('image/png'),
    widthMm: options.maxWidthPx * pxToMm,
    heightMm: heightPx * pxToMm,
  };
}

/**
 * Generates an A5 Udhar Chitthi PDF using the saved bill values (no balance recalculation).
 */
export function downloadUdharChitthiPDF(bill: Bill, store: StoreProfile) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5', orientation: 'portrait' });
  const pageWidth = doc.internal.pageSize.getWidth(); // 148mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm
  const margin = 10;
  const contentW = pageWidth - margin * 2;
  const chitthiNo = bill.chitthiNo || bill.billNumber;
  const createdDate = bill.createdAt?.toDate ? bill.createdAt.toDate() : new Date();

  const drawPageBackground = () => {
    // Warm cream Bahi Khata paper tint
    doc.setFillColor(251, 246, 236);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');

    // Subtle ruled notebook lines
    doc.setDrawColor(232, 221, 200);
    doc.setLineWidth(0.18);
    for (let ly = 42; ly < pageHeight - 16; ly += 8) {
      doc.line(margin, ly, pageWidth - margin, ly);
    }

    // Gold double border accent
    doc.setDrawColor(201, 151, 62);
    doc.setLineWidth(0.5);
    doc.rect(4, 4, pageWidth - 8, pageHeight - 8);
  };

  drawPageBackground();

  // Dark walnut header band
  doc.setFillColor(43, 24, 13);
  doc.rect(4, 4, pageWidth - 8, 30, 'F');
  doc.setFillColor(201, 151, 62);
  doc.rect(4, 34, pageWidth - 8, 1.3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(230, 186, 98);
  doc.text(store.storeName, pageWidth / 2, 13, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(246, 231, 197);
  const storeContact = [store.phone ? `Ph: ${store.phone}` : '', store.address || '']
    .filter(Boolean)
    .join('  |  ');
  if (storeContact) {
    doc.text(storeContact.slice(0, 74), pageWidth / 2, 19, { align: 'center' });
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(255, 248, 224);
  doc.text('UDHAR CHITTHI', pageWidth / 2, 25.5, { align: 'center' });

  // Gujarati + Hindi subtitle rendered via canvas for crisp Indic script
  const subImg = renderUnicodeTextToPng('ઉધાર ચિઠ્ઠી  /  उधार चिट्ठी', {
    fontSizePx: 14,
    color: '#e6ba62',
    fontWeight: '600',
    maxWidthPx: Math.round((contentW * 96) / 25.4),
    align: 'center',
  });
  if (subImg.dataUrl) {
    doc.addImage(subImg.dataUrl, 'PNG', margin, 26.8, contentW, subImg.heightMm * 0.92);
  }

  // Meta row: Chitthi No, Date/Time, Customer
  let y = 42;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(110, 28, 36);
  doc.text(`Chitthi No: ${chitthiNo}`, margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(70, 56, 46);
  doc.text(formatIndianDateTime(createdDate), pageWidth - margin, y, { align: 'right' });

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(36, 23, 16);
  doc.text(`Customer: ${bill.customerName}`, margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(102, 81, 66);
  if (bill.customerPhone) {
    doc.text(`Ph: ${bill.customerPhone}`, pageWidth - margin, y, { align: 'right' });
  }

  y += 6.5;

  // Items table header
  doc.setFillColor(246, 231, 197);
  doc.setDrawColor(201, 151, 62);
  doc.rect(margin, y - 4, contentW, 7.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(43, 24, 13);
  doc.text('#', margin + 2, y + 0.8);
  doc.text('Item', margin + 8, y + 0.8);
  doc.text('Qty', margin + 74, y + 0.8, { align: 'right' });
  doc.text('Rate', margin + 100, y + 0.8, { align: 'right' });
  doc.text('Amount', pageWidth - margin - 2, y + 0.8, { align: 'right' });

  y += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(36, 23, 16);

  bill.items.forEach((item, idx) => {
    if (y > pageHeight - 66) {
      doc.addPage();
      drawPageBackground();
      y = 20;
    }
    doc.text(String(idx + 1), margin + 2, y);
    doc.text(item.name.slice(0, 30), margin + 8, y);
    doc.text(`${item.qty} ${item.unit}`, margin + 74, y, { align: 'right' });
    doc.text(rs(item.price), margin + 100, y, { align: 'right' });
    doc.text(rs(item.amount), pageWidth - margin - 2, y, { align: 'right' });
    y += 6.2;
  });

  y += 4;
  // Summary box using saved bill fields only
  const boxX = margin + 46;
  const boxW = pageWidth - margin - boxX;

  doc.setDrawColor(201, 151, 62);
  doc.setFillColor(255, 252, 244);
  doc.rect(boxX, y - 3, boxW, 25.5, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(70, 56, 46);
  doc.text('This Purchase Total:', boxX + 3, y + 2);
  doc.text(rs(bill.total), pageWidth - margin - 3, y + 2, { align: 'right' });

  doc.text('Previous Udhar Balance:', boxX + 3, y + 7.5);
  doc.text(rs(bill.previousUdhar), pageWidth - margin - 3, y + 7.5, { align: 'right' });

  // Highlighted TOTAL UDHAR DUE
  doc.setFillColor(110, 28, 36);
  doc.rect(boxX + 1.5, y + 11.5, boxW - 3, 9.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(246, 231, 197);
  doc.text('TOTAL UDHAR DUE', boxX + 3.5, y + 17.5);
  doc.setTextColor(230, 186, 98);
  doc.text(rs(bill.updatedUdhar), pageWidth - margin - 3.5, y + 17.5, { align: 'right' });

  if (bill.promiseDate) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(110, 28, 36);
    doc.text(`Promise to pay by: ${formatDateShort(bill.promiseDate)}`, margin, y + 17.5);
  }

  // Signature lines
  const sigY = Math.max(y + 42, pageHeight - 30);
  doc.setDrawColor(102, 81, 66);
  doc.setLineWidth(0.35);
  doc.line(margin + 2, sigY, margin + 50, sigY);
  doc.line(pageWidth - margin - 50, sigY, pageWidth - margin - 2, sigY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(102, 81, 66);
  doc.text('Customer Signature', margin + 26, sigY + 4.5, { align: 'center' });
  doc.text('Shopkeeper Signature', pageWidth - margin - 26, sigY + 4.5, { align: 'center' });

  // Footer
  doc.setDrawColor(201, 151, 62);
  doc.setLineWidth(0.3);
  doc.line(margin, pageHeight - 17, pageWidth - margin, pageHeight - 17);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(110, 28, 36);
  doc.text('Please clear your dues soon. Thank you!', pageWidth / 2, pageHeight - 12, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(102, 81, 66);
  doc.text('Powered by Crystal Counter', pageWidth / 2, pageHeight - 7.5, { align: 'center' });

  doc.save(`${chitthiNo}_${bill.customerName.replace(/[^a-zA-Z0-9]/g, '_')}_UdharChitthi.pdf`);
}

/**
 * Generates a one-page multilingual (EN / HI / GU) Udhar Reminder Letter PDF.
 */
export function downloadReminderLetterPDF(
  customer: Customer,
  store: StoreProfile,
  pendingBills: Bill[],
  lang: 'en' | 'hi' | 'gu',
) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentW = pageWidth - margin * 2;

  // Header band
  doc.setFillColor(43, 24, 13);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setFillColor(201, 151, 62);
  doc.rect(0, 34, pageWidth, 1.4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(230, 186, 98);
  doc.text(store.storeName, margin, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(246, 231, 197);
  const storeInfo = [store.phone ? `Ph: ${store.phone}` : '', store.address || '']
    .filter(Boolean)
    .join('  |  ');
  if (storeInfo) doc.text(storeInfo, margin, 24);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(246, 231, 197);
  doc.text('UDHAR REMINDER LETTER', pageWidth - margin, 16, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(formatIndianDateTime(new Date()), pageWidth - margin, 23, { align: 'right' });

  let y = 48;
  const formattedAmt = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: customer.udharBalance % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(customer.udharBalance);

  const greetingText =
    lang === 'hi'
      ? `प्रिय ${customer.name},\n${store.storeName} पर आपका बकाया ₹${formattedAmt} है। कृपया इसे जल्द चुका दें।`
      : lang === 'gu'
        ? `પ્રિય ${customer.name},\n${store.storeName} ખાતે તમારી બાકી રકમ ₹${formattedAmt} છે. કૃપા કરીને તે જલ્દી ચૂકવી દો.`
        : `Dear ${customer.name},\nYour pending balance at ${store.storeName} is ₹${formattedAmt}. Please clear it soon.`;

  const bodyImg = renderUnicodeTextToPng(greetingText, {
    fontSizePx: 16,
    color: '#241710',
    fontWeight: '600',
    maxWidthPx: Math.round((contentW * 96) / 25.4),
    lineHeightPx: 26,
    align: 'left',
  });
  if (bodyImg.dataUrl) {
    doc.addImage(bodyImg.dataUrl, 'PNG', margin, y, contentW, bodyImg.heightMm);
    y += bodyImg.heightMm + 8;
  } else {
    y += 18;
  }

  // Highlighted pending balance card
  doc.setFillColor(246, 231, 197);
  doc.setDrawColor(201, 151, 62);
  doc.rect(margin, y, contentW, 18, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(110, 28, 36);
  doc.text('TOTAL PENDING BALANCE', margin + 6, y + 11);
  doc.setFontSize(15);
  doc.setTextColor(43, 24, 13);
  doc.text(rs(customer.udharBalance), pageWidth - margin - 6, y + 11.5, { align: 'right' });

  y += 28;

  // Pending Udhar Chitthis table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(43, 24, 13);
  doc.text('Pending Udhar Chitthis', margin, y);
  y += 6;

  doc.setFillColor(246, 231, 197);
  doc.rect(margin, y - 4, contentW, 8, 'F');
  doc.setFontSize(8.8);
  doc.text('Chitthi No', margin + 3, y + 1);
  doc.text('Date', margin + 48, y + 1);
  doc.text('Promise Date', margin + 96, y + 1);
  doc.text('Amount', pageWidth - margin - 3, y + 1, { align: 'right' });
  y += 8.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(36, 23, 16);

  if (pendingBills.length === 0) {
    doc.text('No itemized Udhar chitthis found for this balance.', margin + 3, y);
    y += 8;
  } else {
    for (const bill of pendingBills.slice(0, 24)) {
      if (y > pageHeight - 40) break;
      doc.text(bill.chitthiNo || bill.billNumber, margin + 3, y);
      doc.text(formatDateShort(bill.dateKey), margin + 48, y);
      doc.text(bill.promiseDate ? formatDateShort(bill.promiseDate) : '—', margin + 96, y);
      doc.text(rs(bill.total), pageWidth - margin - 3, y, { align: 'right' });
      y += 6.5;
      doc.setDrawColor(232, 223, 206);
      doc.setLineWidth(0.2);
      doc.line(margin, y - 2.5, pageWidth - margin, y - 2.5);
    }
  }

  // Footer
  doc.setDrawColor(221, 208, 183);
  doc.setLineWidth(0.3);
  doc.line(margin, pageHeight - 24, pageWidth - margin, pageHeight - 24);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.setTextColor(110, 28, 36);
  doc.text(
    store.upiId ? `UPI Payment ID: ${store.upiId}` : 'Please clear your dues soon. Thank you!',
    pageWidth / 2,
    pageHeight - 17,
    { align: 'center' },
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(102, 81, 66);
  doc.text('Powered by Crystal Counter', pageWidth / 2, pageHeight - 11, { align: 'center' });

  doc.save(`Reminder_${customer.name.replace(/[^a-zA-Z0-9]/g, '_')}_${lang.toUpperCase()}.pdf`);
}

