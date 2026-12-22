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
   * Format a number into clean currency format.
   * If val is integer like 1530, preserves as 'Rs. 1530' or '1530.00' safely.
   */
  private static formatPrice(val: number | string | undefined | null): string {
    if (val === undefined || val === null) return '0.00';
    const num = typeof val === 'number' ? val : parseFloat(String(val));
    if (isNaN(num)) return String(val);
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /**
   * Guarantees left and right text stay on the same line without overflowing lineWidth.
   */
  private static padRow(left: string, right: string, totalWidth: number): string {
    const maxLeft = Math.max(1, totalWidth - right.length - 1);
    const safeLeft = left.length > maxLeft ? left.slice(0, maxLeft) : left;
    return safeLeft + right.padStart(totalWidth - safeLeft.length);
  }

  private static formatItemBlock(displayName: string, rightCols: string, lineWidth: number): string {
    if (displayName.length + 1 + rightCols.length <= lineWidth) {
      return `${this.padRow(displayName, rightCols, lineWidth)}\n`;
    }
    const wrapped = this.wrapText(displayName, lineWidth);
    return wrapped.map((line) => `${line}\n`).join('') + `${rightCols.padStart(lineWidth)}\n`;
  }

  /**
   * Word wraps text so each line is strictly <= maxWidth characters.
   */
  private static wrapText(text: string, maxWidth: number): string[] {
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

  /**
   * Generates binary ESC/POS Kitchen Order Token (KOT) slip for Barista / Kitchen.
   */
  static generateKOT(order: PrintOrderData, width: PaperWidth = 80): Buffer {
    const lineWidth = this.getLineWidth(width);
    let out = '';
    out += this.INIT;
    out += this.ALIGN_CENTER;
    out += this.BOLD_ON;
    out += 'FIZZ & BREW\n';
    out += 'THE SPOT FOR CHILL\n';
    out += '* KITCHEN TOKEN *\n';
    if (order.isEdited) {
      out += '*** EDITED ORDER ***\n';
    }
    out += this.DOUBLE_ON;
    out += `#${order.dailyTokenNumber}\n`;
    out += this.DOUBLE_OFF;
    out += this.BOLD_OFF;

    out += this.ALIGN_LEFT;
    const orderTypeStr = order.orderType.replace('_', ' ');
    if (order.tableNumber) {
      if (width === 58) {
        out += `Type: ${orderTypeStr}\n`;
        out += `Table: ${order.tableNumber}\n`;
      } else {
        out += `Type: ${orderTypeStr} | Table: ${order.tableNumber}\n`;
      }
    } else {
      out += `Type: ${orderTypeStr}\n`;
    }

    out += `Server: ${(order.waiterName || order.cashierName || 'Staff').slice(0, lineWidth - 8)}\n`;
    out += `Time: ${order.createdAt ? new Date(order.createdAt).toLocaleTimeString() : new Date().toLocaleTimeString()}\n`;
    out += this.divider('-', width);
    out += this.BOLD_ON;
    out += 'QTY  ITEM\n';
    out += this.BOLD_OFF;
    out += this.divider('-', width);

    for (const item of order.items) {
      const prefix = `[${item.quantity}]  `;
      const editedTag = item.isEdited ? ' [EDITED]' : '';
      const fullName = `${item.name} (${item.variantName})${editedTag}`;

      if (prefix.length + fullName.length <= lineWidth) {
        out += `${prefix}${fullName}\n`;
      } else {
        const wrapped = this.wrapText(fullName, lineWidth - prefix.length);
        out += `${prefix}${wrapped[0]}\n`;
        for (let i = 1; i < wrapped.length; i++) {
          out += `     ${wrapped[i]}\n`;
        }
      }

      if (item.modifiers && item.modifiers.length > 0) {
        for (const mod of item.modifiers) {
          const wrappedMod = this.wrapText(`+ ${mod}`, lineWidth - 5);
          for (const ml of wrappedMod) {
            out += `     ${ml}\n`;
          }
        }
      }
      if (item.notes) {
        const wrappedNote = this.wrapText(`* Note: ${item.notes}`, lineWidth - 5);
        for (const nl of wrappedNote) {
          out += `     ${nl}\n`;
        }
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
    if (order.isEdited) {
      out += center('*** EDITED ORDER ***');
    }
    out += center(`[ #${order.dailyTokenNumber} ]`);

    const orderTypeStr = order.orderType.replace('_', ' ');
    if (order.tableNumber) {
      if (width === 58) {
        out += `Type: ${orderTypeStr}\n`;
        out += `Table: ${order.tableNumber}\n`;
      } else {
        out += `Type: ${orderTypeStr} | Table: ${order.tableNumber}\n`;
      }
    } else {
      out += `Type: ${orderTypeStr}\n`;
    }

    out += `Server: ${(order.waiterName || order.cashierName || 'Staff').slice(0, lineWidth - 8)}\n`;
    out += `Time: ${order.createdAt ? new Date(order.createdAt).toLocaleTimeString() : new Date().toLocaleTimeString()}\n`;
    out += this.divider('-', width);
    out += 'QTY  ITEM\n';
    out += this.divider('-', width);

    for (const item of order.items) {
      const prefix = `[${item.quantity}]  `;
      const editedTag = item.isEdited ? ' [EDITED]' : '';
      const fullName = `${item.name} (${item.variantName})${editedTag}`;

      if (prefix.length + fullName.length <= lineWidth) {
        out += `${prefix}${fullName}\n`;
      } else {
        const wrapped = this.wrapText(fullName, lineWidth - prefix.length);
        out += `${prefix}${wrapped[0]}\n`;
        for (let i = 1; i < wrapped.length; i++) {
          out += `     ${wrapped[i]}\n`;
        }
      }

      if (item.modifiers && item.modifiers.length > 0) {
        for (const mod of item.modifiers) {
          const wrappedMod = this.wrapText(`+ ${mod}`, lineWidth - 5);
          for (const ml of wrappedMod) {
            out += `     ${ml}\n`;
          }
        }
      }
      if (item.notes) {
        const wrappedNote = this.wrapText(`* Note: ${item.notes}`, lineWidth - 5);
        for (const nl of wrappedNote) {
          out += `     ${nl}\n`;
        }
      }
    }

    out += this.divider('-', width);
    return out;
  }

  private static formatDiscountLabel(order: PrintOrderData): string {
    const type = order.discountType;
    const val = order.discountValue != null ? Number(order.discountValue) : null;
    if (type === 'PERCENTAGE' && val != null && val > 0) {
      const pctStr = Number.isInteger(val) ? String(val) : String(Number(val.toFixed(2)));
      return `Discount (${pctStr}%):`;
    }
    if (type === 'FIXED_AMOUNT' && val != null && val > 0) {
      const flatStr = Number.isInteger(val) ? String(val) : String(Number(val.toFixed(2)));
      return `Discount (Flat ${flatStr}):`;
    }
    if (order.subtotal > 0 && order.discountAmount > 0) {
      const rawPct = (order.discountAmount / order.subtotal) * 100;
      const roundedPct = Math.round(rawPct);
      if (roundedPct >= 1 && roundedPct <= 100 && Math.abs(rawPct - roundedPct) < 0.05) {
        return `Discount (${roundedPct}%):`;
      }
      const flatStr = Number.isInteger(order.discountAmount)
        ? String(order.discountAmount)
        : String(Number(order.discountAmount.toFixed(2)));
      return `Discount (Flat ${flatStr}):`;
    }
    return 'Discount:';
  }

  private static formatReceiptTotals(
    order: PrintOrderData,
    width: PaperWidth,
    boldOn = '',
    boldOff = ''
  ): string {
    const lineWidth = this.getLineWidth(width);
    const deliveryFee = Number(order.deliveryFee ?? 0);
    let out = '';

    out += this.divider('-', width);
    out += this.padRow('Subtotal:', `Rs. ${this.formatPrice(order.subtotal)}`, lineWidth) + '\n';
    if (order.discountAmount > 0) {
      out += this.padRow(this.formatDiscountLabel(order), `-Rs. ${this.formatPrice(order.discountAmount)}`, lineWidth) + '\n';
    }
    const netOrderTotal = Math.max(0, order.subtotal - order.discountAmount);
    if (order.taxableSubtotal !== undefined && order.taxableSubtotal < netOrderTotal) {
      out += this.padRow('Taxable:', `Rs. ${this.formatPrice(order.taxableSubtotal)}`, lineWidth) + '\n';
    }

    if (order.isUnpaid) {
      if (deliveryFee > 0) {
        out += this.padRow('Delivery Fee:', `Rs. ${this.formatPrice(deliveryFee)}`, lineWidth) + '\n';
      }
      const hasDualTax = (order.cashTaxRate || 0) > 0 || (order.cardTaxRate || 0) > 0;
      if (hasDualTax) {
        out += boldOn;
        out += this.padRow(`Cash (${order.cashTaxRate || 0}% Tax):`, `Rs. ${this.formatPrice(order.cashTotal ?? order.grandTotal)}`, lineWidth) + '\n';
        out += this.padRow(`Card (${order.cardTaxRate || 0}% Tax):`, `Rs. ${this.formatPrice(order.cardTotal ?? order.grandTotal)}`, lineWidth) + '\n';
        out += boldOff;
      } else {
        out += boldOn;
        out += this.padRow('TOTAL PAYABLE:', `Rs. ${this.formatPrice(order.cashTotal ?? order.grandTotal)}`, lineWidth) + '\n';
        out += boldOff;
      }
      out += this.divider('-', width);
      out += 'Status: UNPAID\n';
    } else {
      if ((order.taxAmount || 0) > 0) {
        const rateLabel = order.taxRate ? ` (${order.taxRate}%)` : '';
        out += this.padRow(`GST${rateLabel}:`, `Rs. ${this.formatPrice(order.taxAmount!)}`, lineWidth) + '\n';
      }
      if (deliveryFee > 0) {
        out += this.padRow('Delivery Fee:', `Rs. ${this.formatPrice(deliveryFee)}`, lineWidth) + '\n';
      }
      out += boldOn;
      out += this.padRow('TOTAL PAYABLE:', `Rs. ${this.formatPrice(order.grandTotal)}`, lineWidth) + '\n';
      out += boldOff;
      out += this.divider('-', width);

      out += `Paid Via: ${order.paymentMethod || 'CASH'}\n`;
      if (order.amountPaidCash && order.amountPaidCash > 0) {
        out += this.padRow('Cash:', `Rs. ${this.formatPrice(order.amountPaidCash)}`, lineWidth) + '\n';
      }
      if (order.amountPaidCard && order.amountPaidCard > 0) {
        out += this.padRow('Card:', `Rs. ${this.formatPrice(order.amountPaidCard)}`, lineWidth) + '\n';
      }
      if (order.amountPaidDigital && order.amountPaidDigital > 0) {
        out += this.padRow('Digital:', `Rs. ${this.formatPrice(order.amountPaidDigital)}`, lineWidth) + '\n';
      }
      if (order.cashTendered && order.cashTendered > 0) {
        out += this.padRow('Cash Tendered:', `Rs. ${this.formatPrice(order.cashTendered)}`, lineWidth) + '\n';
        out += this.padRow('Change Returned:', `Rs. ${this.formatPrice(order.changeDue || 0)}`, lineWidth) + '\n';
      }
    }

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
    out += 'Shop 1, SB 9, Block 2\n';
    out += 'Gulshan-e-Iqbal, Karachi\n';
    out += '+92 311 0044032\n';
    if (order.isUnpaid) {
      out += this.BOLD_ON;
      out += '*** UNPAID BILL ***\n';
      out += this.BOLD_OFF;
    }
    out += this.divider('=', width);

    out += this.ALIGN_LEFT;
    const tokenStr = `#${order.dailyTokenNumber}`;
    const billStr = `${order.invoiceNumber}`;
    if (width === 58) {
      out += `Token: ${tokenStr}\n`;
      out += `Bill: ${billStr}\n`;
    } else {
      out += this.padRow(`Token: ${tokenStr}`, `Bill: ${billStr}`, lineWidth) + '\n';
    }

    out += `Date: ${order.createdAt ? new Date(order.createdAt).toLocaleString() : new Date().toLocaleString()}\n`;
    const orderTypeStr = order.orderType.replace('_', ' ');
    if (order.tableNumber) {
      if (width === 58) {
        out += `Type: ${orderTypeStr}\n`;
        out += `Table: ${order.tableNumber}\n`;
      } else {
        out += `Type: ${orderTypeStr} | Table: ${order.tableNumber}\n`;
      }
    } else {
      out += `Type: ${orderTypeStr}\n`;
    }

    out += `Cashier: ${(order.cashierName || 'Cashier').slice(0, lineWidth - 9)}\n`;
    if (order.customerName) {
      out += `Customer: ${order.customerName.slice(0, lineWidth - 10)}\n`;
    }
    out += this.divider('-', width);

    if (width === 58) {
      // 58mm: Exactly 32 columns
      // Header: ITEM(18) + ' '(1) + QTY(3) + ' '(1) + TOTAL(9) = 32 chars
      out += 'ITEM              QTY     TOTAL\n';
      out += this.divider('-', width);
      for (const item of order.items) {
        const displayName = `${item.name} (${item.variantName})${item.isTaxable === false ? ' [No Tax]' : ''}`;
        const qtyPart = String(item.quantity).padStart(3);
        const amtPart = this.formatPrice(item.subtotal).padStart(9);
        out += this.formatItemBlock(displayName, `${qtyPart} ${amtPart}`, lineWidth);

        if (item.modifiers && item.modifiers.length > 0) {
          for (const m of item.modifiers) {
            const wrappedM = this.wrapText(`+ ${m}`, lineWidth - 2);
            for (const ml of wrappedM) {
              out += `  ${ml}\n`;
            }
          }
        }
      }
    } else {
      // 80mm: Exactly 42 columns
      // Header: ITEM(21) + ' '(1) + QTY(3) + ' '(1) + PRICE(7) + ' '(1) + TOTAL(8) = 42 chars
      out += 'ITEM                 QTY   PRICE    TOTAL\n';
      out += this.divider('-', width);
      for (const item of order.items) {
        const displayName = `${item.name} (${item.variantName})${item.isTaxable === false ? ' [No Tax]' : ''}`;
        const qtyPart = String(item.quantity).padStart(3);
        const pricePart = this.formatPrice(item.unitPrice).padStart(7);
        const amtPart = this.formatPrice(item.subtotal).padStart(8);
        out += this.formatItemBlock(displayName, `${qtyPart} ${pricePart} ${amtPart}`, lineWidth);

        if (item.modifiers && item.modifiers.length > 0) {
          for (const m of item.modifiers) {
            const wrappedM = this.wrapText(`+ ${m}`, lineWidth - 2);
            for (const ml of wrappedM) {
              out += `  ${ml}\n`;
            }
          }
        }
      }
    }

    out += this.formatReceiptTotals(order, width, this.BOLD_ON, this.BOLD_OFF);

    out += this.divider('=', width);
    out += this.ALIGN_CENTER;
    if (order.loyaltyTarget && order.loyaltyTarget > 0 && order.loyaltyPoints !== undefined) {
      if (order.loyaltyRewardCompleted) {
        out += `Loyalty: ${order.loyaltyTarget}/${order.loyaltyTarget} REWARD!\n`;
      } else {
        out += `Loyalty Points: ${order.loyaltyPoints} / ${order.loyaltyTarget}\n`;
      }
      const loyaltyHint =
        width === 58
          ? `1 pt/order = Free at ${order.loyaltyTarget}!`
          : `Earn 1 pt/order - Free treat at ${order.loyaltyTarget}!`;
      out += `${loyaltyHint.slice(0, lineWidth)}\n`;
      out += this.divider('-', width);
    }
    out += 'Thank you for chilling with us!\n';
    out += 'Follow @COFFEEWITHFIZZ\n';
    out += this.divider('-', width);
    out += 'Software by SystemsTen\n';
    out += '+92 328 2790838\n';
    out += this.divider('=', width);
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
    out += center('Shop 1, SB 9, Block 2');
    out += center('Gulshan-e-Iqbal, Karachi');
    out += center('+92 311 0044032');
    if (order.isUnpaid) {
      out += center('*** UNPAID BILL ***');
    }
    out += this.divider('=', width);

    const tokenStr = `#${order.dailyTokenNumber}`;
    const billStr = `${order.invoiceNumber}`;
    if (width === 58) {
      out += `Token: ${tokenStr}\n`;
      out += `Bill: ${billStr}\n`;
    } else {
      out += this.padRow(`Token: ${tokenStr}`, `Bill: ${billStr}`, lineWidth) + '\n';
    }

    out += `Date: ${order.createdAt ? new Date(order.createdAt).toLocaleString() : new Date().toLocaleString()}\n`;
    const orderTypeStr = order.orderType.replace('_', ' ');
    if (order.tableNumber) {
      if (width === 58) {
        out += `Type: ${orderTypeStr}\n`;
        out += `Table: ${order.tableNumber}\n`;
      } else {
        out += `Type: ${orderTypeStr} | Table: ${order.tableNumber}\n`;
      }
    } else {
      out += `Type: ${orderTypeStr}\n`;
    }

    out += `Cashier: ${(order.cashierName || 'Cashier').slice(0, lineWidth - 9)}\n`;
    if (order.customerName) {
      out += `Customer: ${order.customerName.slice(0, lineWidth - 10)}\n`;
    }
    out += this.divider('-', width);

    if (width === 58) {
      out += 'ITEM              QTY     TOTAL\n';
      out += this.divider('-', width);
      for (const item of order.items) {
        const displayName = `${item.name} (${item.variantName})${item.isTaxable === false ? ' [No Tax]' : ''}`;
        const qtyPart = String(item.quantity).padStart(3);
        const amtPart = this.formatPrice(item.subtotal).padStart(9);
        out += this.formatItemBlock(displayName, `${qtyPart} ${amtPart}`, lineWidth);

        if (item.modifiers && item.modifiers.length > 0) {
          for (const m of item.modifiers) {
            const wrappedM = this.wrapText(`+ ${m}`, lineWidth - 2);
            for (const ml of wrappedM) {
              out += `  ${ml}\n`;
            }
          }
        }
      }
    } else {
      out += 'ITEM                 QTY   PRICE    TOTAL\n';
      out += this.divider('-', width);
      for (const item of order.items) {
        const displayName = `${item.name} (${item.variantName})${item.isTaxable === false ? ' [No Tax]' : ''}`;
        const qtyPart = String(item.quantity).padStart(3);
        const pricePart = this.formatPrice(item.unitPrice).padStart(7);
        const amtPart = this.formatPrice(item.subtotal).padStart(8);
        out += this.formatItemBlock(displayName, `${qtyPart} ${pricePart} ${amtPart}`, lineWidth);

        if (item.modifiers && item.modifiers.length > 0) {
          for (const m of item.modifiers) {
            const wrappedM = this.wrapText(`+ ${m}`, lineWidth - 2);
            for (const ml of wrappedM) {
              out += `  ${ml}\n`;
            }
          }
        }
      }
    }

    out += this.formatReceiptTotals(order, width);

    out += this.divider('=', width);
    if (order.loyaltyTarget && order.loyaltyTarget > 0 && order.loyaltyPoints !== undefined) {
      if (order.loyaltyRewardCompleted) {
        out += center(`Loyalty: ${order.loyaltyTarget}/${order.loyaltyTarget} REWARD!`);
      } else {
        out += center(`Loyalty Points: ${order.loyaltyPoints} / ${order.loyaltyTarget}`);
      }
      const loyaltyHint =
        width === 58
          ? `1 pt/order = Free at ${order.loyaltyTarget}!`
          : `Earn 1 pt/order - Free treat at ${order.loyaltyTarget}!`;
      out += center(loyaltyHint.slice(0, lineWidth));
      out += this.divider('-', width);
    }
    out += center('Thank you for chilling with us!');
    out += center('Follow @COFFEEWITHFIZZ');
    out += this.divider('-', width);
    out += center('Software by SystemsTen');
    out += center('+92 328 2790838');
    out += this.divider('=', width);
    return out;
  }
}
