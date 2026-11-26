import { jsPDF } from 'jspdf';
import type { PurchaseInvoiceRecord } from './adminApi';

const fmtMoney = (v: number): string =>
  Number(v || 0).toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const fmtQty = (v: number): string =>
  Number(v || 0).toLocaleString('en-PK', {
    maximumFractionDigits: 4,
  });

const fmtDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export function buildPurchaseBillPdfFilename(bill: Pick<PurchaseInvoiceRecord, 'invoiceNumber' | 'supplierName' | 'invoiceDate'>): string {
  const billSlug = (bill.invoiceNumber || 'PUR-BILL').replace(/[^a-zA-Z0-9-]+/g, '-');
  const vendorSlug = (bill.supplierName || 'Vendor')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36) || 'Vendor';
  const d = new Date(bill.invoiceDate || Date.now());
  const pad = (n: number) => String(n).padStart(2, '0');
  const datePart = Number.isNaN(d.getTime())
    ? new Date().toISOString().slice(0, 10)
    : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return `${billSlug}_${vendorSlug}_${datePart}.pdf`;
}

export function downloadPurchaseBillPdf(bill: PurchaseInvoiceRecord): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 210;
  const pageH = 297;
  const margin = 14;
  const contentW = pageW - margin * 2; // 182mm
  const rightX = pageW - margin;

  // Colors (Fizz & Brew warm espresso ledger palette)
  const ink: [number, number, number] = [31, 25, 22];
  const muted: [number, number, number] = [110, 98, 90];
  const border: [number, number, number] = [214, 206, 198];
  const fillWarm: [number, number, number] = [248, 245, 240];
  const fillHeader: [number, number, number] = [31, 25, 22];

  const statusColors: Record<string, { bg: [number, number, number]; fg: [number, number, number] }> = {
    PAID: { bg: [220, 252, 231], fg: [21, 128, 61] },
    PARTIAL: { bg: [254, 243, 199], fg: [180, 83, 9] },
    UNPAID: { bg: [244, 244, 245], fg: [63, 63, 70] },
    VOIDED: { bg: [254, 226, 226], fg: [185, 28, 28] },
  };

  let y = 14;

  // --- Top Brand & Voucher Header ---
  doc.setFillColor(...fillHeader);
  doc.roundedRect(margin, y, contentW, 20, 2, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('FIZZ & BREW', margin + 5, y + 8.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(220, 212, 204);
  doc.text('THE SPOT FOR CHILL  |  VENDOR PURCHASE BILL & AP LEDGER VOUCHER', margin + 5, y + 14.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text(bill.invoiceNumber || 'PUR-BILL', rightX - 5, y + 9, { align: 'right' });

  // Status Pill
  const st = statusColors[bill.status] || statusColors.UNPAID;
  const stLabel = bill.status || 'UNPAID';
  const stW = Math.max(18, doc.getTextWidth(stLabel) + 6);
  doc.setFillColor(...st.bg);
  doc.roundedRect(rightX - 5 - stW, y + 11.5, stW, 5.2, 1.2, 1.2, 'F');
  doc.setTextColor(...st.fg);
  doc.setFontSize(7.5);
  doc.text(stLabel, rightX - 5 - stW / 2, y + 15.1, { align: 'center' });

  y += 25;

  // --- Meta Info Ledger Box ---
  doc.setFillColor(...fillWarm);
  doc.setDrawColor(...border);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, contentW, 20, 1.5, 1.5, 'FD');

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...muted);
  doc.text('VENDOR / SUPPLIER', margin + 4, y + 5.5);
  doc.text('BILL DATE & TIME', margin + 102, y + 5.5);

  doc.setFontSize(10);
  doc.setTextColor(...ink);
  doc.text(String(bill.supplierName || 'Vendor').slice(0, 46), margin + 4, y + 10.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(fmtDateTime(bill.invoiceDate), margin + 102, y + 10.5);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...muted);
  doc.text('RECORDED BY:', margin + 4, y + 16.5);
  doc.text('DOCUMENT TYPE:', margin + 102, y + 16.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...ink);
  doc.text(String(bill.createdByName || 'Super Admin'), margin + 27, y + 16.5);
  doc.text(bill.status === 'VOIDED' ? 'Voided Purchase Voucher' : 'Purchase Bill (Stock & AP)', margin + 130, y + 16.5);

  y += 25;

  // --- Items Table ---
  // Cols total = 182mm: #(10) + Item(70) + Qty/Unit(30) + Rate(24) + Stock(22) + Amount(26)
  const col = {
    idx: margin + 3,
    item: margin + 12,
    qty: margin + 110,
    rate: margin + 134,
    stock: margin + 156,
    amt: rightX - 3,
  };

  const drawTableHeader = (topY: number) => {
    doc.setFillColor(238, 232, 224);
    doc.setDrawColor(...border);
    doc.rect(margin, topY, contentW, 8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...muted);
    doc.text('#', col.idx, topY + 5.3);
    doc.text('ITEM DESCRIPTION', col.item, topY + 5.3);
    doc.text('QTY / UNIT', col.qty, topY + 5.3, { align: 'right' });
    doc.text('RATE (RS.)', col.rate, topY + 5.3, { align: 'right' });
    doc.text('STOCK ADDED', col.stock, topY + 5.3, { align: 'right' });
    doc.text('TOTAL (RS.)', col.amt, topY + 5.3, { align: 'right' });
    return topY + 8;
  };

  y = drawTableHeader(y);

  const items = bill.items || [];
  items.forEach((it, idx) => {
    const nameLines = doc.splitTextToSize(String(it.ingredientName || 'Item'), 66) as string[];
    const rowH = Math.max(8, nameLines.length * 4.2 + 3.6);

    if (y + rowH > pageH - 58) {
      doc.addPage();
      y = 16;
      y = drawTableHeader(y);
    }

    if (idx % 2 === 1) {
      doc.setFillColor(252, 250, 247);
      doc.rect(margin, y, contentW, rowH, 'F');
    }
    doc.setDrawColor(...border);
    doc.line(margin, y + rowH, rightX, y + rowH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...muted);
    doc.text(String(idx + 1), col.idx, y + 5.3);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...ink);
    doc.text(nameLines, col.item, y + 5.3);

    doc.setFont('helvetica', 'normal');
    doc.text(`${fmtQty(it.quantity)} ${it.unitLabel}`, col.qty, y + 5.3, { align: 'right' });
    doc.text(fmtMoney(it.unitCostInput), col.rate, y + 5.3, { align: 'right' });

    doc.setTextColor(...muted);
    doc.text(`+${fmtQty(it.baseQuantity)} ${it.baseUnit}`, col.stock, y + 5.3, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...ink);
    doc.text(fmtMoney(it.lineTotal), col.amt, y + 5.3, { align: 'right' });

    y += rowH;
  });

  if (items.length === 0) {
    doc.setDrawColor(...border);
    doc.rect(margin, y, contentW, 10, 'D');
    doc.setFontSize(8.5);
    doc.setTextColor(...muted);
    doc.text('No line items recorded.', margin + contentW / 2, y + 6.3, { align: 'center' });
    y += 10;
  }

  y += 6;

  // Page-break guard before Totals + Signatures
  if (y + 52 > pageH - 22) {
    doc.addPage();
    y = 16;
  }

  // --- Left Notes / Void Box + Right Totals Ledger Box ---
  const noteStartY = y;
  const noteW = 92;
  if (bill.notes || bill.voidReason) {
    doc.setFillColor(...fillWarm);
    doc.setDrawColor(...border);
    doc.roundedRect(margin, noteStartY, noteW, 28, 1.5, 1.5, 'FD');
    let ny = noteStartY + 5.5;
    if (bill.notes) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...muted);
      doc.text('NOTES / PARTICULARS', margin + 4, ny);
      ny += 4;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...ink);
      const nLines = doc.splitTextToSize(bill.notes, noteW - 8) as string[];
      doc.text(nLines.slice(0, 3), margin + 4, ny);
      ny += Math.min(3, nLines.length) * 4 + 2;
    }
    if (bill.voidReason) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(185, 28, 28);
      doc.text(`VOID REASON: ${bill.voidReason}`.slice(0, 60), margin + 4, ny);
    }
  }

  const sumW = 82;
  const sumX = rightX - sumW;
  const summaryRows: Array<{ label: string; value: string; bold?: boolean; highlight?: 'DUE' | 'PAID' | 'VOID' }> = [
    { label: 'Subtotal', value: `Rs. ${fmtMoney(bill.subtotal)}` },
  ];
  if (bill.discountAmount > 0) {
    summaryRows.push({ label: 'Discount', value: `-Rs. ${fmtMoney(bill.discountAmount)}` });
  }
  if (bill.otherCharges > 0) {
    summaryRows.push({ label: 'Delivery / Other', value: `Rs. ${fmtMoney(bill.otherCharges)}` });
  }
  summaryRows.push({ label: 'Bill Total', value: `Rs. ${fmtMoney(bill.totalAmount)}`, bold: true });
  summaryRows.push({ label: 'Paid Amount', value: `Rs. ${fmtMoney(bill.paidAmount)}` });
  if ((bill.returnedAmount || 0) > 0) {
    summaryRows.push({ label: 'Returned', value: `-Rs. ${fmtMoney(bill.returnedAmount || 0)}` });
  }
  summaryRows.push({
    label: 'Balance Due',
    value:
      bill.status === 'VOIDED'
        ? 'VOIDED'
        : bill.balanceDue > 0
        ? `Rs. ${fmtMoney(bill.balanceDue)}`
        : 'Rs. 0.00 (Settled)',
    bold: true,
    highlight: bill.status === 'VOIDED' ? 'VOID' : bill.balanceDue > 0 ? 'DUE' : 'PAID',
  });

  const boxH = summaryRows.length * 6.5 + 4;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...border);
  doc.roundedRect(sumX, noteStartY, sumW, boxH, 1.5, 1.5, 'FD');

  let sy = noteStartY + 5.5;
  summaryRows.forEach((row, idx) => {
    if (row.highlight) {
      doc.setDrawColor(...border);
      doc.line(sumX + 3, sy - 3.8, rightX - 3, sy - 3.8);
    }
    doc.setFont('helvetica', row.bold ? 'bold' : 'normal');
    doc.setFontSize(row.bold ? 9.5 : 8.5);
    doc.setTextColor(...(row.bold ? ink : muted));
    doc.text(row.label, sumX + 4, sy);

    if (row.highlight === 'DUE') doc.setTextColor(180, 83, 9);
    else if (row.highlight === 'PAID') doc.setTextColor(21, 128, 61);
    else if (row.highlight === 'VOID') doc.setTextColor(185, 28, 28);
    else doc.setTextColor(...ink);

    doc.text(row.value, rightX - 4, sy, { align: 'right' });
    sy += idx === summaryRows.length - 1 ? 4 : 6.5;
  });

  // --- Signature & Footer ---
  const footerY = pageH - 22;
  doc.setDrawColor(...border);
  doc.line(margin, footerY, margin + 56, footerY);
  doc.line(rightX - 56, footerY, rightX, footerY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...muted);
  doc.text('Prepared By (Fizz & Brew)', margin, footerY + 4.5);
  doc.text('Vendor / Receiver Signature', rightX, footerY + 4.5, { align: 'right' });

  doc.setFontSize(7);
  doc.text(
    `Generated by SystemsTen · Contact: +92 328 2790838 · ${fmtDateTime(new Date().toISOString())}`,
    pageW / 2,
    pageH - 9,
    { align: 'center' }
  );

  const filename = buildPurchaseBillPdfFilename(bill);
  doc.save(filename);
  return filename;
}

