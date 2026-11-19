export interface PrintOrderItem {
  name: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  modifiers?: string[];
  notes?: string;
}

export interface PrintOrderData {
  invoiceNumber: string;
  dailyTokenNumber: number;
  orderType: string;
  tableNumber?: string | null;
  cashierName?: string;
  waiterName?: string;
  customerName?: string;
  customerPhone?: string;
  items: PrintOrderItem[];
  subtotal: number;
  discountAmount: number;
  grandTotal: number;
  paymentMethod?: string | null;
  cashTendered?: number | null;
  changeDue?: number | null;
  createdAt?: string;
}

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

  /**
   * Generates 80mm ESC/POS Kitchen Order Token (KOT) slip for Barista.
   */
  static generateKOT(order: PrintOrderData): Buffer {
    let out = '';
    out += this.INIT;
    out += this.ALIGN_CENTER;
    out += this.BOLD_ON;
    out += 'FIZZ & BREW\n';
    out += '* KITCHEN TOKEN *\n';
    out += this.DOUBLE_ON;
    out += `#${order.dailyTokenNumber}\n`;
    out += this.DOUBLE_OFF;
    out += this.BOLD_OFF;

    out += this.ALIGN_LEFT;
    out += `Type: ${order.orderType}${order.tableNumber ? ` | Table: ${order.tableNumber}` : ''}\n`;
    out += `Server: ${order.waiterName || order.cashierName || 'Staff'}\n`;
    out += `Time: ${new Date().toLocaleTimeString()}\n`;
    out += '--------------------------------\n';
    out += this.BOLD_ON;
    out += 'QTY  ITEM\n';
    out += this.BOLD_OFF;
    out += '--------------------------------\n';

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

    out += '--------------------------------\n';
    out += this.FEED_3;
    out += this.CUT;

    return Buffer.from(out, 'latin1');
  }

  /**
   * Generates 80mm ESC/POS Customer Bill / Receipt.
   */
  static generateCustomerReceipt(order: PrintOrderData): Buffer {
    let out = '';
    out += this.INIT;
    out += this.ALIGN_CENTER;
    out += this.BOLD_ON;
    out += 'FIZZ & BREW\n';
    out += this.BOLD_OFF;
    out += 'Specialty Coffee & Sodas\n';
    out += 'Islamabad, Pakistan\n';
    out += '================================\n';

    out += this.ALIGN_LEFT;
    out += `Token: #${order.dailyTokenNumber}  |  Bill: ${order.invoiceNumber}\n`;
    out += `Date: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}\n`;
    out += `Cashier: ${order.cashierName || 'Cashier'}\n`;
    if (order.customerName || order.customerPhone) {
      out += `Customer: ${order.customerName || ''} (${order.customerPhone || ''})\n`;
    }
    out += '--------------------------------\n';
    out += 'ITEM                   QTY  AMT\n';
    out += '--------------------------------\n';

    for (const item of order.items) {
      const namePart = `${item.name} (${item.variantName})`.slice(0, 20).padEnd(21);
      const qtyPart = String(item.quantity).padStart(2);
      const amtPart = String(item.subtotal).padStart(7);
      out += `${namePart} ${qtyPart} ${amtPart}\n`;

      if (item.modifiers) {
        for (const m of item.modifiers) {
          out += `  + ${m}\n`;
        }
      }
    }

    out += '--------------------------------\n';
    out += `Subtotal:              Rs. ${order.subtotal}\n`;
    if (order.discountAmount > 0) {
      out += `Discount:             -Rs. ${order.discountAmount}\n`;
    }
    out += this.BOLD_ON;
    out += `TOTAL PAYABLE:         Rs. ${order.grandTotal}\n`;
    out += this.BOLD_OFF;
    out += '--------------------------------\n';
    out += `Paid Via:              ${order.paymentMethod || 'CASH'}\n`;
    if (order.cashTendered) {
      out += `Cash Tendered:         Rs. ${order.cashTendered}\n`;
      out += `Change Returned:       Rs. ${order.changeDue || 0}\n`;
    }
    out += '================================\n';
    out += this.ALIGN_CENTER;
    out += 'Thank you for your visit!\n';
    out += 'Follow us @fizzandbrew\n';
    out += this.FEED_3;
    out += this.CUT;

    return Buffer.from(out, 'latin1');
  }
}

