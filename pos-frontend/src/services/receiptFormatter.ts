export type PaperWidth = 80 | 58;

export interface ReceiptFormatInput {
  invoiceNumber?: string;
  dailyTokenNumber?: number;
  orderType: string;
  tableNumber?: string | null;
  cashierName?: string;
  waiterName?: string;
  customerName?: string;
  customerPhone?: string;
  items: {
    name: string;
    variantName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    modifiers?: string[];
    notes?: string;
  }[];
  subtotal: number;
  discountAmount: number;
  discountType?: 'PERCENTAGE' | 'FIXED_AMOUNT' | null;
  discountValue?: number | null;
  deliveryFee?: number;
  taxRate?: number;
  taxAmount?: number;
  grandTotal: number;
  paymentMethod?: string | null;
  amountPaidCash?: number | null;
  amountPaidCard?: number | null;
  amountPaidDigital?: number | null;
  cashTendered?: number | null;
  changeDue?: number | null;
  loyaltyPoints?: number;
  loyaltyTarget?: number;
  loyaltyRewardCompleted?: boolean;
  createdAt?: string;
}

function formatDiscountLabel(data: {
  subtotal: number;
  discountAmount: number;
  discountType?: 'PERCENTAGE' | 'FIXED_AMOUNT' | null;
  discountValue?: number | null;
}): string {
  const type = data.discountType;
  const val = data.discountValue != null ? Number(data.discountValue) : null;
  if (type === 'PERCENTAGE' && val != null && val > 0) {
    const pctStr = Number.isInteger(val) ? String(val) : String(Number(val.toFixed(2)));
    return `Discount (${pctStr}%):`;
  }
  if (type === 'FIXED_AMOUNT' && val != null && val > 0) {
    const flatStr = Number.isInteger(val) ? String(val) : String(Number(val.toFixed(2)));
    return `Discount (Flat ${flatStr}):`;
  }
  if (data.subtotal > 0 && data.discountAmount > 0) {
    const rawPct = (data.discountAmount / data.subtotal) * 100;
    const roundedPct = Math.round(rawPct);
    if (roundedPct >= 1 && roundedPct <= 100 && Math.abs(rawPct - roundedPct) < 0.05) {
      return `Discount (${roundedPct}%):`;
    }
    const flatStr = Number.isInteger(data.discountAmount)
      ? String(data.discountAmount)
      : String(Number(data.discountAmount.toFixed(2)));
    return `Discount (Flat ${flatStr}):`;
  }
  return 'Discount:';
}

/**
 * Format a number to strict two decimal currency representation (e.g. 120.00).
 */
export function formatPrice(val: number | string | undefined | null): string {
  if (val === undefined || val === null) return '0.00';
  const num = typeof val === 'number' ? val : parseFloat(String(val));
  if (isNaN(num)) return String(val);
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Strict single-line row formatter. Ensures left and right columns
 * stay strictly on the same line and never exceed totalWidth.
 */
function padRow(left: string, right: string, totalWidth: number): string {
  const maxLeft = Math.max(1, totalWidth - right.length - 1);
  const safeLeft = left.length > maxLeft ? left.slice(0, maxLeft) : left;
  return safeLeft + right.padStart(totalWidth - safeLeft.length);
}

function formatItemBlock(displayName: string, rightCols: string, lineWidth: number): string {
  if (displayName.length + 1 + rightCols.length <= lineWidth) {
    return `${padRow(displayName, rightCols, lineWidth)}\n`;
  }
  const wrapped = wrapText(displayName, lineWidth);
  return wrapped.map((line) => `${line}\n`).join('') + `${rightCols.padStart(lineWidth)}\n`;
}

function wrapText(text: string, maxWidth: number): string[] {
  if (text.length <= maxWidth) return [text];
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    if (!current) {
      current = w;
    } else if ((current + ' ' + w).length <= maxWidth) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);

  // Hard break any single word that still exceeds maxWidth
  const result: string[] = [];
  for (const line of lines) {
    if (line.length <= maxWidth) {
      result.push(line);
    } else {
      let rem = line;
      while (rem.length > maxWidth) {
        result.push(rem.slice(0, maxWidth));
        rem = rem.slice(maxWidth);
      }
      if (rem) result.push(rem);
    }
  }
  return result;
}

function formatDateSafe(dateStr?: string): string {
  const d = dateStr ? new Date(dateStr) : new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = pad(d.getDate());
  const month = pad(d.getMonth() + 1);
  const year = d.getFullYear();
  let hours = d.getHours();
  const minutes = pad(d.getMinutes());
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${day}/${month}/${year} ${pad(hours)}:${minutes} ${ampm}`;
}

export function formatReceiptText(data: ReceiptFormatInput, width: PaperWidth = 80): string {
  const lineWidth = width === 58 ? 32 : 42;
  const divider = (char: string = '-') => char.repeat(lineWidth) + '\n';
  const center = (text: string) => {
    const pad = Math.max(0, Math.floor((lineWidth - text.length) / 2));
    return ' '.repeat(pad) + text + '\n';
  };

  let out = '';
  out += center('FIZZ & BREW');
  out += center('THE SPOT FOR CHILL');
  out += center('Shop 1, SB 9, Block 2');
  out += center('Gulshan-e-Iqbal, Karachi');
  if ((data as any).isUnpaid) {
    out += center('*** UNPAID BILL ***');
  }
  out += divider('=');

  // Header meta: strictly fit within lineWidth
  const tokenStr = `#${data.dailyTokenNumber || '...'}`;
  const billStr = `${data.invoiceNumber || 'PENDING'}`;
  if (width === 58) {
    out += `Token: ${tokenStr}\n`;
    out += `Bill: ${billStr}\n`;
  } else {
    out += padRow(`Token: ${tokenStr}`, `Bill: ${billStr}`, lineWidth) + '\n';
  }

  out += `Date: ${formatDateSafe(data.createdAt)}\n`;

  const orderTypeStr = data.orderType.replace('_', ' ');
  if (data.tableNumber) {
    if (width === 58) {
      out += `Type: ${orderTypeStr}\n`;
      out += `Table: ${data.tableNumber}\n`;
    } else {
      out += `Type: ${orderTypeStr} | Table: ${data.tableNumber}\n`;
    }
  } else {
    out += `Type: ${orderTypeStr}\n`;
  }

  if (data.cashierName) {
    out += `Cashier: ${data.cashierName.slice(0, lineWidth - 9)}\n`;
  }

  if (data.customerName) {
    out += `Customer: ${data.customerName.slice(0, lineWidth - 10)}\n`;
  }
  out += divider('-');

  if (width === 58) {
    // 58mm: Exactly 32 columns
    // Header: ITEM(18) + ' '(1) + QTY(3) + ' '(1) + TOTAL(9) = 32 chars
    out += 'ITEM              QTY     TOTAL\n';
    out += divider('-');
    for (const item of data.items) {
      const displayName = `${item.name} (${item.variantName})${(item as any).isTaxable === false ? ' [No Tax]' : ''}`;
      const qtyPart = String(item.quantity).padStart(3);
      const amtPart = formatPrice(item.subtotal).padStart(9);
      out += formatItemBlock(displayName, `${qtyPart} ${amtPart}`, lineWidth);

      if (item.modifiers && item.modifiers.length > 0) {
        for (const m of item.modifiers) {
          const wrappedM = wrapText(`+ ${m}`, lineWidth - 2);
          for (const ml of wrappedM) {
            out += `  ${ml}\n`;
          }
        }
      }
      if (item.notes) {
        const wrappedN = wrapText(`* ${item.notes}`, lineWidth - 2);
        for (const nl of wrappedN) {
          out += `  ${nl}\n`;
        }
      }
    }
  } else {
    // 80mm: Exactly 42 columns
    // Header: ITEM(21) + ' '(1) + QTY(3) + ' '(1) + PRICE(7) + ' '(1) + TOTAL(8) = 42 chars
    out += 'ITEM                 QTY   PRICE    TOTAL\n';
    out += divider('-');
    for (const item of data.items) {
      const displayName = `${item.name} (${item.variantName})${(item as any).isTaxable === false ? ' [No Tax]' : ''}`;
      const qtyPart = String(item.quantity).padStart(3);
      const pricePart = formatPrice(item.unitPrice).padStart(7);
      const amtPart = formatPrice(item.subtotal).padStart(8);
      out += formatItemBlock(displayName, `${qtyPart} ${pricePart} ${amtPart}`, lineWidth);

      if (item.modifiers && item.modifiers.length > 0) {
        for (const m of item.modifiers) {
          const wrappedM = wrapText(`+ ${m}`, lineWidth - 2);
          for (const ml of wrappedM) {
            out += `  ${ml}\n`;
          }
        }
      }
      if (item.notes) {
        const wrappedN = wrapText(`* ${item.notes}`, lineWidth - 2);
        for (const nl of wrappedN) {
          out += `  ${nl}\n`;
        }
      }
    }
  }

  out += divider('-');
  out += padRow('Subtotal:', `Rs. ${formatPrice(data.subtotal)}`, lineWidth) + '\n';
  if (data.discountAmount > 0) {
    out += padRow(formatDiscountLabel(data), `-Rs. ${formatPrice(data.discountAmount)}`, lineWidth) + '\n';
  }
  const d = data as any;
  const netOrderTotal = Math.max(0, data.subtotal - data.discountAmount);
  if (d.taxableSubtotal !== undefined && d.taxableSubtotal < netOrderTotal) {
    out += padRow('Taxable:', `Rs. ${formatPrice(d.taxableSubtotal)}`, lineWidth) + '\n';
  }
  const deliveryFee = Number(data.deliveryFee ?? 0);
  if (d.isUnpaid) {
    if (deliveryFee > 0) {
      out += padRow('Delivery Fee:', `Rs. ${formatPrice(deliveryFee)}`, lineWidth) + '\n';
    }
    const hasDualTax = (d.cashTaxRate || 0) > 0 || (d.cardTaxRate || 0) > 0;
    if (hasDualTax) {
      out += padRow(`Cash (${d.cashTaxRate || 0}% Tax):`, `Rs. ${formatPrice(d.cashTotal ?? data.grandTotal)}`, lineWidth) + '\n';
      out += padRow(`Card (${d.cardTaxRate || 0}% Tax):`, `Rs. ${formatPrice(d.cardTotal ?? data.grandTotal)}`, lineWidth) + '\n';
    } else {
      out += padRow('TOTAL PAYABLE:', `Rs. ${formatPrice(d.cashTotal ?? data.grandTotal)}`, lineWidth) + '\n';
    }
    out += divider('-');
    out += 'Status: UNPAID\n';
  } else {
    if ((data.taxAmount || 0) > 0) {
      const rateLabel = data.taxRate ? ` (${data.taxRate}%)` : '';
      out += padRow(`GST${rateLabel}:`, `Rs. ${formatPrice(data.taxAmount!)}`, lineWidth) + '\n';
    }
    if (deliveryFee > 0) {
      out += padRow('Delivery Fee:', `Rs. ${formatPrice(deliveryFee)}`, lineWidth) + '\n';
    }
    out += padRow('TOTAL PAYABLE:', `Rs. ${formatPrice(data.grandTotal)}`, lineWidth) + '\n';
    out += divider('-');

    out += `Paid Via: ${data.paymentMethod || 'CASH'}\n`;
    if (data.amountPaidCash && data.amountPaidCash > 0) {
      out += padRow('Cash:', `Rs. ${formatPrice(data.amountPaidCash)}`, lineWidth) + '\n';
    }
    if (data.amountPaidCard && data.amountPaidCard > 0) {
      out += padRow('Card:', `Rs. ${formatPrice(data.amountPaidCard)}`, lineWidth) + '\n';
    }
    if (data.amountPaidDigital && data.amountPaidDigital > 0) {
      out += padRow('Digital:', `Rs. ${formatPrice(data.amountPaidDigital)}`, lineWidth) + '\n';
    }
    if (data.cashTendered && data.cashTendered > 0) {
      out += padRow('Cash Tendered:', `Rs. ${formatPrice(data.cashTendered)}`, lineWidth) + '\n';
      out += padRow('Change Returned:', `Rs. ${formatPrice(data.changeDue || 0)}`, lineWidth) + '\n';
    }
  }

  out += divider('=');
  if (data.loyaltyTarget && data.loyaltyTarget > 0 && data.loyaltyPoints !== undefined) {
    if (data.loyaltyRewardCompleted) {
      out += center(`Loyalty: ${data.loyaltyTarget}/${data.loyaltyTarget} REWARD!`);
    } else {
      out += center(`Loyalty Points: ${data.loyaltyPoints} / ${data.loyaltyTarget}`);
    }
    const loyaltyHint =
      width === 58
        ? `1 pt/order = Free at ${data.loyaltyTarget}!`
        : `Earn 1 pt/order - Free treat at ${data.loyaltyTarget}!`;
    out += center(loyaltyHint.slice(0, lineWidth));
    out += divider('-');
  }
  out += center('Thank you for chilling with us!');
  out += center('Follow @COFFEEWITHFIZZ');
  out += divider('-');
  out += center('Software by SystemsTen');
  out += center('+92 328 2790838');
  out += divider('=');
  return out;
}

export function formatKotText(data: ReceiptFormatInput, width: PaperWidth = 80): string {
  const lineWidth = width === 58 ? 32 : 42;
  const divider = (char: string = '-') => char.repeat(lineWidth) + '\n';
  const center = (text: string) => {
    const pad = Math.max(0, Math.floor((lineWidth - text.length) / 2));
    return ' '.repeat(pad) + text + '\n';
  };

  let out = '';
  out += center('FIZZ & BREW');
  out += center('THE SPOT FOR CHILL');
  out += center('* KITCHEN TOKEN *');
  if ((data as any).isEdited) {
    out += center('*** EDITED ORDER ***');
  }
  out += center(`[ #${data.dailyTokenNumber || '...'} ]`);

  const orderTypeStr = data.orderType.replace('_', ' ');
  if (data.tableNumber) {
    if (width === 58) {
      out += `Type: ${orderTypeStr}\n`;
      out += `Table: ${data.tableNumber}\n`;
    } else {
      out += `Type: ${orderTypeStr} | Table: ${data.tableNumber}\n`;
    }
  } else {
    out += `Type: ${orderTypeStr}\n`;
  }

  out += `Server: ${(data.waiterName || data.cashierName || 'Staff').slice(0, lineWidth - 8)}\n`;
  out += `Time: ${new Date().toLocaleTimeString()}\n`;
  out += divider('-');
  out += 'QTY  ITEM\n';
  out += divider('-');

  for (const item of data.items) {
    const prefix = `[${item.quantity}]  `;
    const editedTag = (item as any).isEdited ? ' [EDITED]' : '';
    const fullName = `${item.name} (${item.variantName})${editedTag}`;

    if (prefix.length + fullName.length <= lineWidth) {
      out += `${prefix}${fullName}\n`;
    } else {
      const wrapped = wrapText(fullName, lineWidth - prefix.length);
      out += `${prefix}${wrapped[0]}\n`;
      for (let i = 1; i < wrapped.length; i++) {
        out += `     ${wrapped[i]}\n`;
      }
    }

    if (item.modifiers && item.modifiers.length > 0) {
      for (const mod of item.modifiers) {
        const wrappedMod = wrapText(`+ ${mod}`, lineWidth - 5);
        for (const ml of wrappedMod) {
          out += `     ${ml}\n`;
        }
      }
    }
    if (item.notes) {
      const wrappedNote = wrapText(`* Note: ${item.notes}`, lineWidth - 5);
      for (const nl of wrappedNote) {
        out += `     ${nl}\n`;
      }
    }
  }

  out += divider('-');
  return out;
}

export interface PurchaseBillSlipInput {
  invoiceNumber: string;
  supplierName: string;
  invoiceDate: string;
  subtotal: number;
  discountAmount: number;
  discountType?: 'PERCENTAGE' | 'FIXED_AMOUNT' | null;
  discountValue?: number | null;
  otherCharges: number;
  totalAmount: number;
  paidAmount: number;
  returnedAmount?: number;
  balanceDue: number;
  status: string;
  notes?: string | null;
  voidReason?: string | null;
  createdByName?: string;
  items: Array<{
    ingredientName: string;
    baseUnit: string;
    quantity: number;
    unitLabel: string;
    unitMultiplier: number;
    baseQuantity: number;
    unitCostInput: number;
    lineTotal: number;
  }>;
}

export function formatPurchaseBillSlipText(data: PurchaseBillSlipInput, width: PaperWidth = 80): string {
  const lineWidth = width === 58 ? 32 : 42;
  const divider = (char: string = '-') => char.repeat(lineWidth) + '\n';
  const center = (text: string) => {
    const pad = Math.max(0, Math.floor((lineWidth - text.length) / 2));
    return ' '.repeat(pad) + text + '\n';
  };

  let out = '';
  out += center('FIZZ & BREW');
  out += center('THE SPOT FOR CHILL');
  out += center('VENDOR PURCHASE SLIP');
  if (data.status === 'VOIDED') {
    out += center('*** VOIDED BILL ***');
  }
  out += divider('=');

  out += padRow(`Slip: ${data.invoiceNumber}`, `Status: ${data.status}`, lineWidth) + '\n';
  out += `Date: ${formatDateSafe(data.invoiceDate)}\n`;
  for (const line of wrapText(`Vendor: ${data.supplierName}`, lineWidth)) {
    out += `${line}\n`;
  }
  if (data.createdByName) {
    out += `By: ${data.createdByName.slice(0, lineWidth - 4)}\n`;
  }
  out += divider('-');
  out += padRow('ITEM / QTY @ RATE', 'TOTAL', lineWidth) + '\n';
  out += divider('-');

  for (const item of data.items) {
    for (const line of wrapText(item.ingredientName, lineWidth)) {
      out += `${line}\n`;
    }
    const qtyRate = `  ${item.quantity} ${item.unitLabel} @ ${formatPrice(item.unitCostInput)}`;
    const amtStr = `Rs. ${formatPrice(item.lineTotal)}`;
    if (`${qtyRate} ${amtStr}`.length <= lineWidth) {
      out += padRow(qtyRate, amtStr, lineWidth) + '\n';
    } else {
      out += `${qtyRate.slice(0, lineWidth)}\n`;
      out += padRow('  Amount:', amtStr, lineWidth) + '\n';
    }
    if (item.unitMultiplier !== 1) {
      out += `  (+${item.baseQuantity.toLocaleString()} ${item.baseUnit} stock)\n`;
    }
  }

  out += divider('-');
  out += padRow('Subtotal:', `Rs. ${formatPrice(data.subtotal)}`, lineWidth) + '\n';
  if (data.discountAmount > 0) {
    out += padRow(formatDiscountLabel(data), `-Rs. ${formatPrice(data.discountAmount)}`, lineWidth) + '\n';
  }
  if (data.otherCharges > 0) {
    out += padRow('Other Charges:', `Rs. ${formatPrice(data.otherCharges)}`, lineWidth) + '\n';
  }
  out += padRow('BILL TOTAL:', `Rs. ${formatPrice(data.totalAmount)}`, lineWidth) + '\n';
  out += padRow('Paid:', `Rs. ${formatPrice(data.paidAmount)}`, lineWidth) + '\n';
  if ((data.returnedAmount || 0) > 0) {
    out += padRow('Returned:', `Rs. ${formatPrice(data.returnedAmount)}`, lineWidth) + '\n';
  }
  if (data.status === 'VOIDED') {
    out += padRow('BALANCE:', 'VOIDED', lineWidth) + '\n';
  } else if (data.balanceDue > 0) {
    out += padRow('BALANCE DUE:', `Rs. ${formatPrice(data.balanceDue)}`, lineWidth) + '\n';
  } else {
    out += padRow('BALANCE DUE:', 'Rs. 0.00 (SETTLED)', lineWidth) + '\n';
  }

  if (data.notes) {
    out += divider('-');
    for (const line of wrapText(`Note: ${data.notes}`, lineWidth)) {
      out += `${line}\n`;
    }
  }
  if (data.voidReason) {
    out += divider('-');
    for (const line of wrapText(`Void Reason: ${data.voidReason}`, lineWidth)) {
      out += `${line}\n`;
    }
  }

  out += divider('=');
  out += center('Vendor Ledger Record');
  out += divider('=');
  return out;
}
