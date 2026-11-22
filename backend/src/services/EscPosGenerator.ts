import { PrintOrderData, PrintOrderItem } from '@fizz-and-brew/shared';

export { PrintOrderData, PrintOrderItem };
export type PaperWidth = 80 | 58;

export class EscPosGenerator {
  // ESC/POS Command Byte Constants
  static readonly ESC = '\x1b';
  static readonly GS = '\x1d';
  static readonly INIT = '\x1b\x40';
  static readonly ALIGN_LEFT = '\x1b\x61\x00';
  static readonly ALIGN_CENTER = '\x1b\x61\x01';
  static readonly ALIGN_RIGHT = '\x1b\x61\x02';
  static readonly BOLD_ON = '\x1b\x45\x01';
  static readonly BOLD_OFF = '\x1b\x45\x00';
  static readonly DOUBLE_ON = '\x1d\x21\x11';
  static readonly DOUBLE_OFF = '\x1d\x21\x00';
  static readonly CUT = '\x1d\x56\x00';
  static readonly FEED_3 = '\x1b\x64\x03';

  private static getLineWidth(width: PaperWidth): number {
    return width === 58 ? 32 : 42;
  }

  private static divider(char: string = '-', width: PaperWidth = 80): string {
    return char.repeat(this.getLineWidth(width)) + '\n';
  }

  /**
   * Generates binary ESC/POS Kitchen Order Token (KOT) slip for Barista / Kitchen.
   */
  static generateKOT(order: PrintOrderData, width: PaperWidth = 80): Buffer {
    let out = '';
    out += this.INIT;
    out += this.ALIGN_CENTER;
    out += this.BOLD_ON;
    out += 'FIZZ & BREW\n';
    out += 'THE SPOT FOR CHILL\n';
    out += '* KITCHEN TOKEN *\n';
    out += this.DOUBLE_ON;
    out += `#${order.dailyTokenNumber}\n`;
    out += this.DOUBLE_OFF;
    out += this.BOLD_OFF;

    out += this.ALIGN_LEFT;
    out += `Type: ${order.orderType}${order.tableNumber ? ` | Table: ${order.tableNumber}` : ''}\n`;
    out += `Server: ${order.waiterName || order.cashierName || 'Staff'}\n`;
    out += `Time: ${order.createdAt ? new Date(order.createdAt).toLocaleTimeString() : new Date().toLocaleTimeString()}\n`;
    out += this.divider('-', width);
    out += this.BOLD_ON;
    out += 'QTY  ITEM\n';
    out += this.BOLD_OFF;
    out += this.divider('-', width);

    for (const item of order.items) {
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

    out += this.divider('-', width);
    out += this.FEED_3;
    out += this.CUT;

    return Buffer.from(out, 'latin1');
  }

  /**
   * Generates clean plain-text ASCII Kitchen Order Token (KOT) for browser preview / fallback.
   */
  static generateTextKOT(order: PrintOrderData, width: PaperWidth = 80): string {
    const lineWidth = this.getLineWidth(width);
    let out = '';
    const center = (text: string) => {
      const pad = Math.max(0, Math.floor((lineWidth - text.length) / 2));
      return ' '.repeat(pad) + text + '\n';
    };

    out += center('FIZZ & BREW');
    out += center('THE SPOT FOR CHILL');
    out += center('* KITCHEN TOKEN *');
    out += center(`[ #${order.dailyTokenNumber} ]`);
    out += `Type: ${order.orderType}${order.tableNumber ? ` | Table: ${order.tableNumber}` : ''}\n`;
    out += `Server: ${order.waiterName || order.cashierName || 'Staff'}\n`;
    out += `Time: ${order.createdAt ? new Date(order.createdAt).toLocaleTimeString() : new Date().toLocaleTimeString()}\n`;
    out += this.divider('-', width);
    out += 'QTY  ITEM\n';
    out += this.divider('-', width);

    for (const item of order.items) {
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

    out += this.divider('-', width);
    return out;
  }

  /**
   * Generates binary ESC/POS Customer Tax Invoice / Bill.
   */
  static generateCustomerReceipt(order: PrintOrderData, width: PaperWidth = 80): Buffer {
    const lineWidth = this.getLineWidth(width);
    let out = '';
    out += this.INIT;
    out += this.ALIGN_CENTER;
    out += this.BOLD_ON;
    out += 'FIZZ & BREW\n';
    out += this.BOLD_OFF;
    out += 'THE SPOT FOR CHILL\n';
    out += 'Specialty Coffee, Fizz & Eatery\n';
    out += 'Islamabad, Pakistan\n';
    out += this.divider('=', width);

    out += this.ALIGN_LEFT;
    out += `Token: #${order.dailyTokenNumber}  |  Bill: ${order.invoiceNumber}\n`;
    out += `Date: ${order.createdAt ? new Date(order.createdAt).toLocaleString() : new Date().toLocaleString()}\n`;
    out += `Type: ${order.orderType}${order.tableNumber ? ` | Table: ${order.tableNumber}` : ''}\n`;
    out += `Cashier: ${order.cashierName || 'Cashier'}\n`;
    if (order.customerName || order.customerPhone) {
      out += `Customer: ${order.customerName || ''} (${order.customerPhone || ''})\n`;
    }
    out += this.divider('-', width);

    if (width === 58) {
      // 58mm: 32 columns
      out += 'ITEM              QTY     TOTAL\n';
      out += this.divider('-', width);
      for (const item of order.items) {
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
      // 80mm: 42 columns
      out += 'ITEM                   QTY   PRICE    TOTAL\n';
      out += this.divider('-', width);
      for (const item of order.items) {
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

    out += this.divider('-', width);
    out += `Subtotal:${`Rs. ${order.subtotal}`.padStart(lineWidth - 9)}\n`;
    if (order.discountAmount > 0) {
      out += `Discount:${`-Rs. ${order.discountAmount}`.padStart(lineWidth - 9)}\n`;
    }
    out += this.BOLD_ON;
    out += `TOTAL PAYABLE:${`Rs. ${order.grandTotal}`.padStart(lineWidth - 14)}\n`;
    out += this.BOLD_OFF;
    out += this.divider('-', width);

    out += `Paid Via: ${order.paymentMethod || 'CASH'}\n`;
    if (order.amountPaidCash && order.amountPaidCash > 0) {
      out += `Cash:${`Rs. ${order.amountPaidCash}`.padStart(lineWidth - 5)}\n`;
    }
    if (order.amountPaidCard && order.amountPaidCard > 0) {
      out += `Card:${`Rs. ${order.amountPaidCard}`.padStart(lineWidth - 5)}\n`;
    }
    if (order.amountPaidDigital && order.amountPaidDigital > 0) {
      out += `Digital:${`Rs. ${order.amountPaidDigital}`.padStart(lineWidth - 8)}\n`;
    }
    if (order.cashTendered && order.cashTendered > 0) {
      out += `Cash Tendered:${`Rs. ${order.cashTendered}`.padStart(lineWidth - 14)}\n`;
      out += `Change Returned:${`Rs. ${order.changeDue || 0}`.padStart(lineWidth - 16)}\n`;
    }

    out += this.divider('=', width);
    out += this.ALIGN_CENTER;
    out += 'Thank you for chilling with us!\n';
    out += 'Follow us @fizzandbrew\n';
    out += this.FEED_3;
    out += this.CUT;

    return Buffer.from(out, 'latin1');
  }

  /**
   * Generates clean plain-text ASCII Customer Receipt for browser preview / fallback.
   */
  static generateTextReceipt(order: PrintOrderData, width: PaperWidth = 80): string {
    const lineWidth = this.getLineWidth(width);
    let out = '';
    const center = (text: string) => {
      const pad = Math.max(0, Math.floor((lineWidth - text.length) / 2));
      return ' '.repeat(pad) + text + '\n';
    };

    out += center('FIZZ & BREW');
    out += center('THE SPOT FOR CHILL');
    out += center('Specialty Coffee, Fizz & Eatery');
    out += center('Islamabad, Pakistan');
    out += this.divider('=', width);

    out += `Token: #${order.dailyTokenNumber}  |  Bill: ${order.invoiceNumber}\n`;
    out += `Date: ${order.createdAt ? new Date(order.createdAt).toLocaleString() : new Date().toLocaleString()}\n`;
    out += `Type: ${order.orderType}${order.tableNumber ? ` | Table: ${order.tableNumber}` : ''}\n`;
    out += `Cashier: ${order.cashierName || 'Cashier'}\n`;
    if (order.customerName || order.customerPhone) {
      out += `Customer: ${order.customerName || ''} (${order.customerPhone || ''})\n`;
    }
    out += this.divider('-', width);

    if (width === 58) {
      out += 'ITEM              QTY     TOTAL\n';
      out += this.divider('-', width);
      for (const item of order.items) {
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
      out += this.divider('-', width);
      for (const item of order.items) {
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

    out += this.divider('-', width);
    out += `Subtotal:${`Rs. ${order.subtotal}`.padStart(lineWidth - 9)}\n`;
    if (order.discountAmount > 0) {
      out += `Discount:${`-Rs. ${order.discountAmount}`.padStart(lineWidth - 9)}\n`;
    }
    out += `TOTAL PAYABLE:${`Rs. ${order.grandTotal}`.padStart(lineWidth - 14)}\n`;
    out += this.divider('-', width);

    out += `Paid Via: ${order.paymentMethod || 'CASH'}\n`;
    if (order.amountPaidCash && order.amountPaidCash > 0) {
      out += `Cash:${`Rs. ${order.amountPaidCash}`.padStart(lineWidth - 5)}\n`;
    }
    if (order.amountPaidCard && order.amountPaidCard > 0) {
      out += `Card:${`Rs. ${order.amountPaidCard}`.padStart(lineWidth - 5)}\n`;
    }
    if (order.amountPaidDigital && order.amountPaidDigital > 0) {
      out += `Digital:${`Rs. ${order.amountPaidDigital}`.padStart(lineWidth - 8)}\n`;
    }
    if (order.cashTendered && order.cashTendered > 0) {
      out += `Cash Tendered:${`Rs. ${order.cashTendered}`.padStart(lineWidth - 14)}\n`;
      out += `Change Returned:${`Rs. ${order.changeDue || 0}`.padStart(lineWidth - 16)}\n`;
    }

    out += this.divider('=', width);
    out += center('Thank you for chilling with us!');
    out += center('Follow us @fizzandbrew');
    return out;
  }
}
