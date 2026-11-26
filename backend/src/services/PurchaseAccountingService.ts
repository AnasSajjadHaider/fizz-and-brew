import { PurchaseStatus } from '@fizz-and-brew/shared';

const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const round4 = (v: number) => Math.round((v + Number.EPSILON) * 10000) / 10000;

export interface InvoiceCalcLineInput {
  ingredientId: string;
  baseQty: number;
  lineTotal: number;
}

export interface AllocatedInvoiceLine extends InvoiceCalcLineInput {
  effectiveLineTotal: number;
  effectiveCostPerBaseUnit: number;
}

export interface OpenInvoiceForFifo {
  id: string;
  invoiceNumber: string;
  totalAmount: number;
  returnedAmount?: number;
  paidAmount: number;
}

export interface FifoInvoiceAllocation {
  invoiceId: string;
  invoiceNumber: string;
  appliedAmount: number;
  nextPaidAmount: number;
  nextStatus: PurchaseStatus;
}

export class PurchaseAccountingService {
  /**
   * Computes subtotal, grand total, and proportionally allocates invoice-level
   * discounts and freight/other charges across item costs so Inventory Asset
   * matches net Accounts Payable.
   */
  static calculateInvoiceTotals(
    lines: InvoiceCalcLineInput[],
    discountAmount = 0,
    otherCharges = 0
  ): {
    subtotal: number;
    discountAmount: number;
    otherCharges: number;
    totalAmount: number;
    allocatedLines: AllocatedInvoiceLine[];
  } {
    const cleanDiscount = round2(Math.max(0, discountAmount));
    const cleanCharges = round2(Math.max(0, otherCharges));
    const subtotal = round2(lines.reduce((sum, l) => sum + round2(l.lineTotal), 0));
    const totalAmount = round2(Math.max(0, subtotal - cleanDiscount + cleanCharges));

    const factor = subtotal > 0 ? totalAmount / subtotal : 1;

    const allocatedLines: AllocatedInvoiceLine[] = lines.map((line) => {
      const effectiveLineTotal = round2(line.lineTotal * factor);
      const effectiveCostPerBaseUnit =
        line.baseQty > 0 ? round4((line.lineTotal * factor) / line.baseQty) : 0;
      return {
        ...line,
        effectiveLineTotal,
        effectiveCostPerBaseUnit,
      };
    });

    return {
      subtotal,
      discountAmount: cleanDiscount,
      otherCharges: cleanCharges,
      totalAmount,
      allocatedLines,
    };
  }

  /**
   * Allocates a vendor payment across open invoices in chronological FIFO order.
   * Any surplus beyond total unpaid bills stays as unallocated advance (credit balance).
   */
  static allocatePaymentFifo(
    openInvoices: OpenInvoiceForFifo[],
    paymentAmount: number
  ): {
    allocations: FifoInvoiceAllocation[];
    unallocatedAdvance: number;
  } {
    let remaining = round2(Math.max(0, paymentAmount));
    const allocations: FifoInvoiceAllocation[] = [];

    for (const inv of openInvoices) {
      if (remaining <= 0) break;
      const returned = round2(inv.returnedAmount || 0);
      const due = round2(Math.max(0, inv.totalAmount - returned - inv.paidAmount));
      if (due <= 0) continue;

      const applied = round2(Math.min(remaining, due));
      const nextPaidAmount = round2(inv.paidAmount + applied);
      const nextStatus: PurchaseStatus =
        returned + nextPaidAmount >= inv.totalAmount - 0.005 ? 'PAID' : 'PARTIAL';

      allocations.push({
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        appliedAmount: applied,
        nextPaidAmount,
        nextStatus,
      });

      remaining = round2(remaining - applied);
    }

    return {
      allocations,
      unallocatedAdvance: remaining,
    };
  }
}

