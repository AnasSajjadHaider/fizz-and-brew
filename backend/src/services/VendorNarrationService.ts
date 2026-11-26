import { VendorPaymentMethod, SupplierBalanceType } from '@fizz-and-brew/shared';

function sanitizeSingleLine(raw: string, maxLen = 160): string {
  const clean = raw.replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3).trimEnd()}...`;
}

export function formatVendorMethodLabel(method?: VendorPaymentMethod | string | null): string {
  switch (method) {
    case 'CASH_DRAWER':
      return 'Cash Drawer';
    case 'BANK_TRANSFER':
      return 'Bank';
    case 'DIGITAL_WALLET':
      return 'Wallet';
    case 'OWNER_CASH':
      return 'Owner';
    default:
      return 'Payment';
  }
}

export class VendorNarrationService {
  static formatOpening(params: {
    balanceType: SupplierBalanceType | 'PAYABLE' | 'ADVANCE';
    amount: number;
    notes?: string | null;
  }): string {
    const side = params.balanceType === 'ADVANCE' ? 'Advance Receivable' : 'Opening Payable';
    const notePart = params.notes?.trim() ? ` · ${params.notes.trim()}` : '';
    return sanitizeSingleLine(`${side} brought forward (Rs. ${Math.round(params.amount).toLocaleString()})${notePart}`);
  }

  static formatPurchase(params: {
    invoiceNumber: string;
    vendorBillNo?: string | null;
    items: Array<{ name: string; displayQtyUnit: string }>;
    totalAmount: number;
    paidAmount: number;
    paymentMethod?: VendorPaymentMethod | string | null;
  }): string {
    const visible = params.items.slice(0, 2).map((i) => `${i.name} ${i.displayQtyUnit}`);
    const extra = params.items.length > 2 ? ` +${params.items.length - 2} more` : '';
    const refPart = params.vendorBillNo?.trim() ? ` (${params.vendorBillNo.trim()})` : '';
    let statusTag = 'Credit';
    if (params.paidAmount >= params.totalAmount - 0.005 && params.totalAmount > 0) {
      statusTag = `Paid via ${formatVendorMethodLabel(params.paymentMethod)}`;
    } else if (params.paidAmount > 0) {
      statusTag = `Part-Paid Rs. ${Math.round(params.paidAmount).toLocaleString()}`;
    }

    return sanitizeSingleLine(
      `Bill #${params.invoiceNumber}${refPart} · ${visible.join(', ')}${extra} · ${statusTag}`
    );
  }

  static formatPayment(params: {
    paymentNumber: string;
    paymentMethod: VendorPaymentMethod | string;
    referenceNo?: string | null;
    settledInvoices?: string[];
    amount: number;
    isAdvance?: boolean;
  }): string {
    const mode = formatVendorMethodLabel(params.paymentMethod);
    const refPart = params.referenceNo?.trim() ? ` (${params.referenceNo.trim()})` : '';
    let target = 'On Account';
    if (params.settledInvoices && params.settledInvoices.length > 0) {
      const shown = params.settledInvoices.slice(0, 2).map((inv) => `#${inv}`).join(', ');
      const extra = params.settledInvoices.length > 2 ? ` +${params.settledInvoices.length - 2}` : '';
      target = `Settled ${shown}${extra}`;
    } else if (params.isAdvance) {
      target = 'Advance Payment';
    }
    return sanitizeSingleLine(`Pay #${params.paymentNumber} · Paid via ${mode}${refPart} · ${target}`);
  }

  static formatReturn(params: {
    returnNumber: string;
    items: Array<{ name: string; displayQtyUnit: string }>;
    reason: string;
    refundToCashDrawer: boolean;
  }): string {
    const visible = params.items.slice(0, 2).map((i) => `${i.name} ${i.displayQtyUnit}`);
    const extra = params.items.length > 2 ? ` +${params.items.length - 2} more` : '';
    const refundTag = params.refundToCashDrawer ? ' · Cash Refund' : '';
    return sanitizeSingleLine(
      `Return #${params.returnNumber} · ${visible.join(', ')}${extra} (${params.reason})${refundTag}`
    );
  }

  static formatVoid(params: { invoiceNumber: string; reason: string }): string {
    return sanitizeSingleLine(`Void #${params.invoiceNumber} · ${params.reason}`);
  }
}

