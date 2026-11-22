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
  grandTotal: number;
  paymentMethod?: string | null;
  amountPaidCash?: number | null;
  amountPaidCard?: number | null;
  amountPaidDigital?: number | null;
  cashTendered?: number | null;
  changeDue?: number | null;
  createdAt?: string;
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
  out += center('Specialty Coffee, Fizz & Eatery');
  out += center('Islamabad, Pakistan');
  out += divider('=');

  out += `Token: #${data.dailyTokenNumber || '...'}  |  Bill: ${data.invoiceNumber || 'PENDING'}\n`;
  out += `Date: ${new Date().toLocaleString()}\n`;
  out += `Type: ${data.orderType}${data.tableNumber ? ` | Table: ${data.tableNumber}` : ''}\n`;
  out += `Cashier: ${data.cashierName || 'Cashier'}\n`;
  if (data.customerName || data.customerPhone) {
    out += `Customer: ${data.customerName || ''} (${data.customerPhone || ''})\n`;
  }
  out += divider('-');

  if (width === 58) {
    out += 'ITEM              QTY     TOTAL\n';
    out += divider('-');
    for (const item of data.items) {
      const namePart = `${item.name} (${item.variantName})`.slice(0, 17).padEnd(18);
      const qtyPart = String(item.quantity).padStart(3);
      const amtPart = `Rs.${item.subtotal}`.padStart(9);
      out += `${namePart} ${qtyPart} ${amtPart}\n`;
      if (item.modifiers && item.modifiers.length > 0) {
        for (const m of item.modifiers) {
          out += `  + ${m}\n`;
        }
      }
    }
  } else {
    out += 'ITEM                   QTY   PRICE    TOTAL\n';
    out += divider('-');
    for (const item of data.items) {
      const namePart = `${item.name} (${item.variantName})`.slice(0, 21).padEnd(22);
      const qtyPart = String(item.quantity).padStart(3);
      const pricePart = String(item.unitPrice).padStart(7);
      const amtPart = String(item.subtotal).padStart(8);
      out += `${namePart} ${qtyPart} ${pricePart} ${amtPart}\n`;
      if (item.modifiers && item.modifiers.length > 0) {
        for (const m of item.modifiers) {
          out += `  + ${m}\n`;
        }
      }
    }
  }

  out += divider('-');
  out += `Subtotal:${`Rs. ${data.subtotal}`.padStart(lineWidth - 9)}\n`;
  if (data.discountAmount > 0) {
    out += `Discount:${`-Rs. ${data.discountAmount}`.padStart(lineWidth - 9)}\n`;
  }
  out += `TOTAL PAYABLE:${`Rs. ${data.grandTotal}`.padStart(lineWidth - 14)}\n`;
  out += divider('-');

  out += `Paid Via: ${data.paymentMethod || 'CASH'}\n`;
  if (data.amountPaidCash && data.amountPaidCash > 0) {
    out += `Cash:${`Rs. ${data.amountPaidCash}`.padStart(lineWidth - 5)}\n`;
  }
  if (data.amountPaidCard && data.amountPaidCard > 0) {
    out += `Card:${`Rs. ${data.amountPaidCard}`.padStart(lineWidth - 5)}\n`;
  }
  if (data.amountPaidDigital && data.amountPaidDigital > 0) {
    out += `Digital:${`Rs. ${data.amountPaidDigital}`.padStart(lineWidth - 8)}\n`;
  }
  if (data.cashTendered && data.cashTendered > 0) {
    out += `Cash Tendered:${`Rs. ${data.cashTendered}`.padStart(lineWidth - 14)}\n`;
    out += `Change Returned:${`Rs. ${data.changeDue || 0}`.padStart(lineWidth - 16)}\n`;
  }

  out += divider('=');
  out += center('Thank you for chilling with us!');
  out += center('Follow us @fizzandbrew');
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
  out += `Type: ${data.orderType}${data.tableNumber ? ` | Table: ${data.tableNumber}` : ''}\n`;
  out += `Server: ${data.waiterName || data.cashierName || 'Staff'}\n`;
  out += `Time: ${new Date().toLocaleTimeString()}\n`;
  out += divider('-');
  out += 'QTY  ITEM\n';
  out += divider('-');

  for (const item of data.items) {
    out += `[${item.quantity}]  ${item.name} (${item.variantName})\n`;
    if (item.modifiers && item.modifiers.length > 0) {
      for (const mod of item.modifiers) {
        out += `     + ${mod}\n`;
      }
    }
    if (item.notes) {
      out += `     * Note: ${item.notes}\n`;
    }
  }

  out += divider('-');
  return out;
}

