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

/**
 * Format a number to strict two decimal currency representation (e.g. 120.00).
 */
export function formatPrice(val: number | string | undefined | null): string {
  if (val === undefined || val === null) return '0.00';
  const num = typeof val === 'number' ? val : parseFloat(String(val));
  if (isNaN(num)) return String(val);
  return num.toFixed(2);
}

/**
 * Strict single-line row formatter. Ensures left and right columns
 * stay strictly on the same line and never exceed totalWidth.
 */
function padRow(left: string, right: string, totalWidth: number): string {
  const available = totalWidth - left.length;
  if (available <= 0) {
    return left.slice(0, totalWidth - right.length - 1) + ' ' + right;
  }
  return left + right.padStart(available);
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
      const displayName = `${item.name} (${item.variantName})`;
      const qtyPart = String(item.quantity).padStart(3);
      const amtPart = formatPrice(item.subtotal).padStart(9);

      if (displayName.length <= 18) {
        out += `${displayName.padEnd(18)} ${qtyPart} ${amtPart}\n`;
      } else {
        const wrapped = wrapText(displayName, lineWidth);
        for (const line of wrapped) {
          out += `${line}\n`;
        }
        out += `${''.padEnd(18)} ${qtyPart} ${amtPart}\n`;
      }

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
      const displayName = `${item.name} (${item.variantName})`;
      const qtyPart = String(item.quantity).padStart(3);
      const pricePart = formatPrice(item.unitPrice).padStart(7);
      const amtPart = formatPrice(item.subtotal).padStart(8);

      if (displayName.length <= 21) {
        out += `${displayName.padEnd(21)} ${qtyPart} ${pricePart} ${amtPart}\n`;
      } else {
        const wrapped = wrapText(displayName, lineWidth);
        for (const line of wrapped) {
          out += `${line}\n`;
        }
        out += `${''.padEnd(21)} ${qtyPart} ${pricePart} ${amtPart}\n`;
      }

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
    out += padRow('Discount:', `-Rs. ${formatPrice(data.discountAmount)}`, lineWidth) + '\n';
  }
  if ((data.taxAmount || 0) > 0) {
    const rateLabel = data.taxRate ? ` (${data.taxRate}%)` : '';
    out += padRow(`GST${rateLabel}:`, `Rs. ${formatPrice(data.taxAmount!)}`, lineWidth) + '\n';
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
    const fullName = `${item.name} (${item.variantName})`;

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
