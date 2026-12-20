import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import {
  CreatePurchaseInvoiceSchema,
  VoidPurchaseInvoiceSchema,
  CreateVendorPaymentSchema,
  CreatePurchaseReturnSchema,
  UpdateSupplierSchema,
  VendorOpeningBalanceSchema,
  UserRole,
  VendorPaymentMethod,
  VendorLedgerType,
  PurchaseStatus,
} from '@fizz-and-brew/shared';
import { prisma } from '../db/prisma.js';
import { UnitConversionService } from '../services/UnitConversionService.js';
import { VendorNarrationService } from '../services/VendorNarrationService.js';
import { PurchaseAccountingService } from '../services/PurchaseAccountingService.js';
import { RecipeDeductionService } from '../services/RecipeDeductionService.js';
import { ShiftAccountingService } from '../services/ShiftAccountingService.js';
import { invalidateAnalyticsCache } from '../services/analyticsCache.js';
import { bumpActiveShiftVersion } from './shiftController.js';

const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const round4 = (v: number) => Math.round((v + Number.EPSILON) * 10000) / 10000;

export class HttpError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
    this.name = 'HttpError';
  }
}

export function handleControllerError(res: Response, err: unknown, fallbackMessage = 'Request failed') {
  if (err instanceof HttpError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    return res.status(409).json({ error: 'Duplicate request or reference conflict' });
  }
  console.error(fallbackMessage, err);
  return res.status(500).json({ error: fallbackMessage });
}

export async function getNextVendorDocNumber(
  tx: Prisma.TransactionClient,
  counterId: 'PURCHASE_INVOICE' | 'VENDOR_PAYMENT' | 'VENDOR_RETURN',
  prefix: 'PUR' | 'PAY' | 'RET'
): Promise<string> {
  const rows = await tx.$queryRaw<Array<{ value: number }>>`
    INSERT INTO "SystemCounter" (id, value, "updatedAt")
    VALUES (${counterId}, 1001, NOW())
    ON CONFLICT (id) DO UPDATE
    SET value = "SystemCounter".value + 1, "updatedAt" = NOW()
    RETURNING value
  `;
  const nextVal = rows[0]?.value ?? 1001;
  return `${prefix}-${nextVal}`;
}

export async function getNextPurchaseNumber(_req: Request, res: Response) {
  try {
    const rows = await prisma.$queryRaw<Array<{ value: number }>>`
      SELECT value FROM "SystemCounter" WHERE id = 'PURCHASE_INVOICE' LIMIT 1
    `;
    const current = Number(rows[0]?.value ?? 1000);
    return res.json({ nextInvoiceNumber: `PUR-${current + 1}` });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to fetch next purchase number');
  }
}

export async function lockActiveSupplier(tx: Prisma.TransactionClient, supplierId: string) {
  const rows = await tx.$queryRaw<
    Array<{
      id: string;
      name: string;
      isActive: boolean;
      currentBalance: Prisma.Decimal;
    }>
  >`
    SELECT id, name, "isActive", "currentBalance"
    FROM "Supplier"
    WHERE id = ${supplierId}
    FOR UPDATE
  `;
  const sup = rows[0];
  if (!sup || !sup.isActive) {
    throw new HttpError(404, 'Vendor not found or inactive');
  }
  return sup;
}

export async function lockAndFetchActiveIngredients(tx: Prisma.TransactionClient, ingredientIds: string[]) {
  const uniqueIds = [...new Set(ingredientIds)].sort();
  if (uniqueIds.length === 0) return new Map();

  const rows = await tx.$queryRaw<
    Array<{
      id: string;
      name: string;
      supplierId: string | null;
      currentStock: Prisma.Decimal;
      costPerBaseUnit: Prisma.Decimal;
      baseUnitSymbol: string;
    }>
  >`
    SELECT
      i.id,
      i.name,
      i."supplierId",
      i."currentStock",
      i."costPerBaseUnit",
      u.symbol AS "baseUnitSymbol"
    FROM "Ingredient" i
    JOIN "Unit" u ON u.id = i."baseUnitId"
    WHERE i."isActive" = true AND i.id = ANY(${uniqueIds}::text[])
    ORDER BY i.id ASC
    FOR UPDATE OF i
  `;

  const map = new Map(rows.map((r) => [r.id, r]));
  for (const id of uniqueIds) {
    if (!map.has(id)) {
      throw new HttpError(400, `Ingredient not found or inactive: ${id}`);
    }
  }
  return map;
}

export async function batchAdjustIngredientStock(
  tx: Prisma.TransactionClient,
  updates: Array<{ id: string; delta: number; nextCost: number | null; supId: string | null }>
) {
  if (updates.length === 0) return;
  await tx.$executeRaw`
    UPDATE "Ingredient" i
    SET
      "currentStock" = i."currentStock" + v.delta,
      "costPerBaseUnit" = COALESCE(v."nextCost", i."costPerBaseUnit"),
      "supplierId" = COALESCE(i."supplierId", v."supId"),
      "updatedAt" = NOW()
    FROM jsonb_to_recordset(${JSON.stringify(updates)}::jsonb) AS v(
      id text,
      delta numeric,
      "nextCost" numeric,
      "supId" text
    )
    WHERE i.id = v.id
  `;
}

export async function updateSupplierAccountingStats(
  tx: Prisma.TransactionClient,
  params: {
    supplierId: string;
    addPurchased?: number;
    addPaid?: number;
    nextBalance?: number;
    txDate: Date;
  }
) {
  const purInc = round2(params.addPurchased || 0);
  const payInc = round2(params.addPaid || 0);
  const nextBal = params.nextBalance !== undefined ? round2(params.nextBalance) : null;
  await tx.$executeRaw`
    UPDATE "Supplier"
    SET
      "currentBalance" = COALESCE(${nextBal}::numeric, "currentBalance"),
      "totalPurchased" = "totalPurchased" + ${purInc},
      "totalPaid" = "totalPaid" + ${payInc},
      "lastTransactionAt" = GREATEST(COALESCE("lastTransactionAt", ${params.txDate}), ${params.txDate}),
      "updatedAt" = NOW()
    WHERE id = ${params.supplierId}
  `;
}

export async function appendVendorLedgerEntry(
  tx: Prisma.TransactionClient,
  params: {
    supplierId: string;
    entryDate: Date;
    type: VendorLedgerType;
    refNumber: string;
    narration: string;
    debit: number;
    credit: number;
    paymentMethod?: VendorPaymentMethod | null;
    purchaseInvoiceId?: string | null;
    vendorPaymentId?: string | null;
    vendorReturnId?: string | null;
    idempotencyKey?: string | null;
    createdByUserId: string;
    knownSupplierBalance?: number;
    skipSupplierBalanceUpdate?: boolean;
  }
) {
  let currentBalance: number;
  if (params.knownSupplierBalance !== undefined) {
    currentBalance = params.knownSupplierBalance;
  } else {
    const lockedRows = await tx.$queryRaw<Array<{ id: string; currentBalance: Prisma.Decimal }>>`
      SELECT id, "currentBalance"
      FROM "Supplier"
      WHERE id = ${params.supplierId}
      FOR UPDATE
    `;
    if (!lockedRows || lockedRows.length === 0) {
      throw new HttpError(404, 'Vendor not found');
    }
    currentBalance = Number(lockedRows[0].currentBalance);
  }

  const cleanDebit = round2(Math.max(0, params.debit));
  const cleanCredit = round2(Math.max(0, params.credit));

  const latest = await tx.vendorLedgerEntry.findFirst({
    where: { supplierId: params.supplierId },
    orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: { entryDate: true },
  });

  const isBackdated = Boolean(latest && params.entryDate.getTime() < latest.entryDate.getTime());

  if (!isBackdated) {
    const nextBalance = round2(currentBalance + cleanCredit - cleanDebit);
    const created = await tx.vendorLedgerEntry.create({
      data: {
        supplierId: params.supplierId,
        entryDate: params.entryDate,
        type: params.type,
        refNumber: params.refNumber,
        narration: params.narration,
        debit: cleanDebit,
        credit: cleanCredit,
        balanceAfter: nextBalance,
        paymentMethod: params.paymentMethod ?? null,
        purchaseInvoiceId: params.purchaseInvoiceId ?? null,
        vendorPaymentId: params.vendorPaymentId ?? null,
        vendorReturnId: params.vendorReturnId ?? null,
        idempotencyKey: params.idempotencyKey ?? null,
        createdByUserId: params.createdByUserId,
      },
      select: {
        id: true,
        entryDate: true,
        type: true,
        refNumber: true,
        narration: true,
        debit: true,
        credit: true,
        balanceAfter: true,
        paymentMethod: true,
        createdAt: true,
      },
    });

    if (!params.skipSupplierBalanceUpdate) {
      await tx.supplier.update({
        where: { id: params.supplierId },
        data: { currentBalance: nextBalance },
      });
    }

    return { ...created, currentSupplierBalance: nextBalance };
  }

  const created = await tx.vendorLedgerEntry.create({
    data: {
      supplierId: params.supplierId,
      entryDate: params.entryDate,
      type: params.type,
      refNumber: params.refNumber,
      narration: params.narration,
      debit: cleanDebit,
      credit: cleanCredit,
      balanceAfter: 0,
      paymentMethod: params.paymentMethod ?? null,
      purchaseInvoiceId: params.purchaseInvoiceId ?? null,
      vendorPaymentId: params.vendorPaymentId ?? null,
      vendorReturnId: params.vendorReturnId ?? null,
      idempotencyKey: params.idempotencyKey ?? null,
      createdByUserId: params.createdByUserId,
    },
    select: {
      id: true,
      entryDate: true,
      type: true,
      refNumber: true,
      narration: true,
      debit: true,
      credit: true,
      balanceAfter: true,
      paymentMethod: true,
      createdAt: true,
    },
  });

  const updatedRows = await tx.$queryRaw<Array<{ id: string; balanceAfter: Prisma.Decimal }>>`
    WITH ordered AS (
      SELECT
        id,
        ROUND(SUM(credit - debit) OVER (ORDER BY "entryDate" ASC, "createdAt" ASC, id ASC)::numeric, 2) AS running_bal
      FROM "VendorLedgerEntry"
      WHERE "supplierId" = ${params.supplierId}
    )
    UPDATE "VendorLedgerEntry" v
    SET "balanceAfter" = ordered.running_bal
    FROM ordered
    WHERE v.id = ordered.id
    RETURNING v.id, v."balanceAfter"
  `;

  const rowBalMap = new Map(updatedRows.map((r) => [r.id, Number(r.balanceAfter)]));

  const finalLatest = await tx.vendorLedgerEntry.findFirst({
    where: { supplierId: params.supplierId },
    orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: { balanceAfter: true },
  });

  const finalBalance = finalLatest ? Number(finalLatest.balanceAfter) : 0;
  if (!params.skipSupplierBalanceUpdate) {
    await tx.supplier.update({
      where: { id: params.supplierId },
      data: { currentBalance: finalBalance },
    });
  }

  return {
    ...created,
    balanceAfter: new Prisma.Decimal(rowBalMap.get(created.id) ?? 0),
    currentSupplierBalance: finalBalance,
  };
}

export async function assertAndRecordCashDrawerMovement(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    role: string;
    direction: 'OUT' | 'IN';
    amount: number;
    reason: string;
  }
): Promise<{ shiftId: string; cashMovementId: string }> {
  const lockedShifts = await tx.$queryRaw<Array<{ id: string; openingFloat: Prisma.Decimal }>>`
    SELECT id, "openingFloat"
    FROM "Shift"
    WHERE status = 'OPEN'
      ${params.role === 'SUPER_ADMIN' ? Prisma.empty : Prisma.sql`AND "userId" = ${params.userId}`}
    ORDER BY "createdAt" DESC
    LIMIT 1
    FOR UPDATE
  `;

  const activeShift = lockedShifts[0];
  if (!activeShift) {
    throw new HttpError(403, 'No open shift found. Open a cashier shift or select Bank / Wallet / Owner payment.');
  }

  if (params.direction === 'OUT') {
    const [movements, paidOrderAgg] = await Promise.all([
      tx.cashMovement.findMany({
        where: { shiftId: activeShift.id },
        select: { type: true, amount: true },
      }),
      tx.order.aggregate({
        where: { shiftId: activeShift.id, status: 'PAID' },
        _sum: { amountPaidCash: true },
      }),
    ]);

    const cashSales = ShiftAccountingService.roundCurrency(Number(paidOrderAgg._sum.amountPaidCash || 0));
    const { cashIn, cashOut } = ShiftAccountingService.summarizeMovements(
      movements.map((m) => ({ type: m.type, amount: Number(m.amount) }))
    );
    const expectedCash = ShiftAccountingService.calculateExpectedCash({
      openingFloat: round2(Number(activeShift.openingFloat || 0)),
      cashSales,
      cashIn,
      cashOut,
    });

    if (params.amount > expectedCash) {
      throw new HttpError(400, `Insufficient cash in drawer (Available: Rs. ${expectedCash.toLocaleString()})`);
    }
  }

  const movement = await tx.cashMovement.create({
    data: {
      shiftId: activeShift.id,
      userId: params.userId,
      type: params.direction === 'OUT' ? 'CASH_OUT' : 'CASH_IN',
      amount: round2(params.amount),
      reason: params.reason.slice(0, 120),
    },
    select: { id: true },
  });
  bumpActiveShiftVersion();

  return { shiftId: activeShift.id, cashMovementId: movement.id };
}

const PURCHASE_INVOICE_SELECT = {
  id: true,
  invoiceNumber: true,
  vendorBillNo: true,
  supplierId: true,
  invoiceDate: true,
  subtotal: true,
  discountAmount: true,
  otherCharges: true,
  totalAmount: true,
  returnedAmount: true,
  paidAmount: true,
  status: true,
  notes: true,
  voidReason: true,
  voidedAt: true,
  createdAt: true,
  supplier: { select: { name: true } },
  createdByUser: { select: { name: true } },
  items: {
    select: {
      id: true,
      ingredientId: true,
      quantity: true,
      unitLabel: true,
      unitMultiplier: true,
      baseQuantity: true,
      unitCostInput: true,
      costPerBaseUnit: true,
      lineTotal: true,
      ingredient: { select: { name: true, baseUnit: { select: { symbol: true } } } },
    },
  },
} as const;

function serializePurchaseInvoice(inv: any) {
  const totalAmount = Number(inv.totalAmount);
  const returnedAmount = Number(inv.returnedAmount || 0);
  const paidAmount = Number(inv.paidAmount);
  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    vendorBillNo: inv.vendorBillNo,
    supplierId: inv.supplierId,
    supplierName: inv.supplier?.name,
    invoiceDate: inv.invoiceDate,
    subtotal: Number(inv.subtotal),
    discountAmount: Number(inv.discountAmount),
    otherCharges: Number(inv.otherCharges),
    totalAmount,
    returnedAmount,
    paidAmount,
    balanceDue: round2(Math.max(0, totalAmount - returnedAmount - paidAmount)),
    status: inv.status as PurchaseStatus,
    notes: inv.notes,
    voidReason: inv.voidReason,
    voidedAt: inv.voidedAt,
    createdByName: inv.createdByUser?.name,
    createdAt: inv.createdAt,
    items: (inv.items || []).map((it: any) => ({
      id: it.id,
      ingredientId: it.ingredientId,
      ingredientName: it.ingredient?.name,
      baseUnit: it.ingredient?.baseUnit?.symbol,
      quantity: Number(it.quantity),
      unitLabel: it.unitLabel,
      unitMultiplier: Number(it.unitMultiplier),
      baseQuantity: Number(it.baseQuantity),
      unitCostInput: Number(it.unitCostInput),
      costPerBaseUnit: Number(it.costPerBaseUnit),
      lineTotal: Number(it.lineTotal),
    })),
  };
}

export async function createPurchaseInvoice(req: Request, res: Response) {
  try {
    const parsed = CreatePurchaseInvoiceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid purchase bill payload' });
    }

    const data = parsed.data;
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    const findByIdem = async (key: string) =>
      prisma.purchaseInvoice.findUnique({
        where: { idempotencyKey: key },
        select: {
          ...PURCHASE_INVOICE_SELECT,
          payments: {
            take: 1,
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              paymentNumber: true,
              amount: true,
              paymentMethod: true,
              cashMovementId: true,
            },
          },
        },
      });

    if (data.idempotencyKey) {
      const existing = await findByIdem(data.idempotencyKey);
      if (existing) {
        return res.status(200).json({
          success: true,
          deduplicated: true,
          invoice: serializePurchaseInvoice(existing),
          payment: existing.payments[0]
            ? {
                id: existing.payments[0].id,
                paymentNumber: existing.payments[0].paymentNumber,
                amount: Number(existing.payments[0].amount),
                paymentMethod: existing.payments[0].paymentMethod,
                cashMovementId: existing.payments[0].cashMovementId,
              }
            : null,
        });
      }
    }

    const invoiceDate = data.invoiceDate ? new Date(data.invoiceDate) : new Date();
    const paidAmount = round2(data.paidAmount || 0);

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const supplier = await lockActiveSupplier(tx, data.supplierId);
          const ingMap = await lockAndFetchActiveIngredients(
            tx,
            data.items.map((i) => i.ingredientId)
          );

          const resolvedLines = data.items.map((item) => {
            const ing = ingMap.get(item.ingredientId)!;
            const resolved = UnitConversionService.resolvePurchaseLine({
              quantity: item.quantity,
              unitLabel: item.unitLabel,
              unitMultiplier: item.unitMultiplier,
              pricingMode: item.pricingMode,
              priceInput: item.priceInput,
              baseUnitSymbol: ing.baseUnitSymbol,
            });
            return {
              ...item,
              ingredientName: ing.name,
              ...resolved,
            };
          });

          const totals = PurchaseAccountingService.calculateInvoiceTotals(
            resolvedLines.map((l) => ({
              ingredientId: l.ingredientId,
              baseQty: l.baseQty,
              lineTotal: l.lineTotal,
            })),
            data.discountAmount,
            data.otherCharges
          );

          const appliedToInvoice = round2(Math.min(paidAmount, totals.totalAmount));
          const status: PurchaseStatus =
            appliedToInvoice >= totals.totalAmount - 0.005 && totals.totalAmount > 0
              ? 'PAID'
              : appliedToInvoice > 0
              ? 'PARTIAL'
              : totals.totalAmount === 0
              ? 'PAID'
              : 'UNPAID';

          const invoiceNumber = await getNextVendorDocNumber(tx, 'PURCHASE_INVOICE', 'PUR');

          // Validate & reserve cash drawer BEFORE any mutations if paying from register
          let shiftId: string | null = null;
          let cashMovementId: string | null = null;
          if (paidAmount > 0 && data.paymentMethod === 'CASH_DRAWER') {
            const drawerRes = await assertAndRecordCashDrawerMovement(tx, {
              userId,
              role: userRole,
              direction: 'OUT',
              amount: paidAmount,
              reason: `Vendor Pay: ${supplier.name} (#${invoiceNumber})`,
            });
            shiftId = drawerRes.shiftId;
            cashMovementId = drawerRes.cashMovementId;
          }

          const createdInvoice = await tx.purchaseInvoice.create({
            data: {
              invoiceNumber,
              vendorBillNo: data.vendorBillNo || null,
              supplierId: data.supplierId,
              invoiceDate,
              subtotal: totals.subtotal,
              discountAmount: totals.discountAmount,
              otherCharges: totals.otherCharges,
              totalAmount: totals.totalAmount,
              paidAmount: appliedToInvoice,
              status,
              notes: data.notes || null,
              idempotencyKey: data.idempotencyKey || null,
              createdByUserId: userId,
              items: {
                create: resolvedLines.map((line, idx) => ({
                  ingredientId: line.ingredientId,
                  quantity: line.quantity,
                  unitLabel: line.unitLabel,
                  unitMultiplier: line.unitMultiplier,
                  baseQuantity: line.baseQty,
                  unitCostInput: line.unitCostInput,
                  costPerBaseUnit: totals.allocatedLines[idx].effectiveCostPerBaseUnit,
                  lineTotal: line.lineTotal,
                })),
              },
            },
            select: PURCHASE_INVOICE_SELECT,
          });

          // Aggregate per-ingredient additions using exact effectiveLineTotal for zero WAC rounding drift
          const ingAgg = new Map<string, { totalQty: number; totalCostValue: number }>();
          resolvedLines.forEach((line, idx) => {
            const effTotal = totals.allocatedLines[idx].effectiveLineTotal;
            const prev = ingAgg.get(line.ingredientId) || { totalQty: 0, totalCostValue: 0 };
            ingAgg.set(line.ingredientId, {
              totalQty: round4(prev.totalQty + line.baseQty),
              totalCostValue: prev.totalCostValue + effTotal,
            });
          });

          const ingUpdates: Array<{ id: string; delta: number; nextCost: number | null; supId: string | null }> = [];
          const stockLogsToCreate: Prisma.StockLogCreateManyInput[] = [];
          for (const [ingredientId, agg] of ingAgg.entries()) {
            const ing = ingMap.get(ingredientId)!;
            const avgIncomingCost = agg.totalQty > 0 ? round4(agg.totalCostValue / agg.totalQty) : 0;
            const nextCost = RecipeDeductionService.calculateWeightedAverageCost({
              existingStock: Number(ing.currentStock),
              existingCost: Number(ing.costPerBaseUnit),
              incomingQty: agg.totalQty,
              incomingCost: avgIncomingCost,
            });

            ingUpdates.push({
              id: ingredientId,
              delta: agg.totalQty,
              nextCost,
              supId: ing.supplierId ? null : data.supplierId,
            });

            stockLogsToCreate.push({
              ingredientId,
              supplierId: data.supplierId,
              userId,
              type: 'RESTOCK',
              quantityDelta: agg.totalQty,
              unitCost: avgIncomingCost,
              reason: `Purchase #${invoiceNumber}`,
              createdAt: invoiceDate,
            });
          }

          await Promise.all([
            batchAdjustIngredientStock(tx, ingUpdates),
            stockLogsToCreate.length > 0 ? tx.stockLog.createMany({ data: stockLogsToCreate }) : Promise.resolve(),
          ]);

          // 1. Append CREDIT ledger entry for the bill (reuses locked supplier balance, skips redundant lock & update)
          const narration = VendorNarrationService.formatPurchase({
            invoiceNumber,
            vendorBillNo: data.vendorBillNo,
            items: resolvedLines.map((l) => ({ name: l.ingredientName, displayQtyUnit: l.displayQtyUnit })),
            totalAmount: totals.totalAmount,
            paidAmount: 0,
          });

          const purLedger = await appendVendorLedgerEntry(tx, {
            supplierId: data.supplierId,
            entryDate: invoiceDate,
            type: 'PURCHASE',
            refNumber: invoiceNumber,
            narration,
            debit: 0,
            credit: totals.totalAmount,
            purchaseInvoiceId: createdInvoice.id,
            createdByUserId: userId,
            knownSupplierBalance: Number(supplier.currentBalance),
            skipSupplierBalanceUpdate: true,
          });
          let latestBalance = purLedger.currentSupplierBalance;

          // 2. Optional immediate payment (+1ms strictly orders PAYMENT after PURCHASE)
          let createdPayment: any = null;
          const paymentDate = new Date(invoiceDate.getTime() + 1);
          if (paidAmount > 0 && data.paymentMethod) {
            const paymentNumber = await getNextVendorDocNumber(tx, 'VENDOR_PAYMENT', 'PAY');
            createdPayment = await tx.vendorPayment.create({
              data: {
                paymentNumber,
                supplierId: data.supplierId,
                purchaseInvoiceId: createdInvoice.id,
                shiftId,
                cashMovementId,
                paymentDate,
                amount: paidAmount,
                paymentMethod: data.paymentMethod,
                referenceNo: data.paymentReferenceNo || null,
                notes: `Against #${invoiceNumber}`,
                createdByUserId: userId,
              },
              select: {
                id: true,
                paymentNumber: true,
                amount: true,
                paymentMethod: true,
                cashMovementId: true,
              },
            });

            const payNarration = VendorNarrationService.formatPayment({
              paymentNumber,
              paymentMethod: data.paymentMethod,
              referenceNo: data.paymentReferenceNo,
              settledInvoices: [invoiceNumber],
              amount: paidAmount,
              isAdvance: paidAmount > totals.totalAmount,
            });

            const payLedger = await appendVendorLedgerEntry(tx, {
              supplierId: data.supplierId,
              entryDate: paymentDate,
              type: 'PAYMENT',
              refNumber: paymentNumber,
              narration: payNarration,
              debit: paidAmount,
              credit: 0,
              paymentMethod: data.paymentMethod,
              purchaseInvoiceId: createdInvoice.id,
              vendorPaymentId: createdPayment.id,
              createdByUserId: userId,
              knownSupplierBalance: latestBalance,
              skipSupplierBalanceUpdate: true,
            });
            latestBalance = payLedger.currentSupplierBalance;
          }

          await updateSupplierAccountingStats(tx, {
            supplierId: data.supplierId,
            addPurchased: totals.totalAmount,
            addPaid: paidAmount,
            nextBalance: latestBalance,
            txDate: paidAmount > 0 ? paymentDate : invoiceDate,
          });

          return { createdInvoice, createdPayment };
        },
        { maxWait: 10000, timeout: 15000 }
      );

      invalidateAnalyticsCache();
      return res.status(201).json({
        success: true,
        invoice: serializePurchaseInvoice(result.createdInvoice),
        payment: result.createdPayment
          ? {
              id: result.createdPayment.id,
              paymentNumber: result.createdPayment.paymentNumber,
              amount: Number(result.createdPayment.amount),
              paymentMethod: result.createdPayment.paymentMethod,
              cashMovementId: result.createdPayment.cashMovementId,
            }
          : null,
      });
    } catch (txErr) {
      if (txErr instanceof Prisma.PrismaClientKnownRequestError && txErr.code === 'P2002' && data.idempotencyKey) {
        const existing = await findByIdem(data.idempotencyKey);
        if (existing) {
          return res.status(200).json({
            success: true,
            deduplicated: true,
            invoice: serializePurchaseInvoice(existing),
            payment: existing.payments[0]
              ? {
                  id: existing.payments[0].id,
                  paymentNumber: existing.payments[0].paymentNumber,
                  amount: Number(existing.payments[0].amount),
                  paymentMethod: existing.payments[0].paymentMethod,
                  cashMovementId: existing.payments[0].cashMovementId,
                }
              : null,
          });
        }
      }
      throw txErr;
    }
  } catch (err) {
    return handleControllerError(res, err, 'Failed to create purchase bill');
  }
}

export async function getPurchaseInvoices(req: Request, res: Response) {
  try {
    const supplierId = typeof req.query.supplierId === 'string' ? req.query.supplierId : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : 'ALL';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;

    const where: Prisma.PurchaseInvoiceWhereInput = {};
    if (supplierId) where.supplierId = supplierId;
    if (status !== 'ALL' && ['UNPAID', 'PARTIAL', 'PAID', 'VOIDED'].includes(status)) {
      where.status = status as PurchaseStatus;
    }
    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: 'insensitive' } },
        { vendorBillNo: { contains: search, mode: 'insensitive' } },
        { supplier: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const rows = await prisma.purchaseInvoice.findMany({
      where,
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: [{ invoiceDate: 'desc' }, { id: 'desc' }],
      select: PURCHASE_INVOICE_SELECT,
    });

    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? sliced[sliced.length - 1].id : null;

    return res.json({
      invoices: sliced.map(serializePurchaseInvoice),
      nextCursor,
    });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to fetch purchase bills');
  }
}

export async function getPurchaseInvoiceDetail(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const invoice = await prisma.purchaseInvoice.findUnique({
      where: { id },
      select: {
        ...PURCHASE_INVOICE_SELECT,
        supplier: { select: { id: true, name: true, phone: true } },
        payments: {
          orderBy: { paymentDate: 'desc' },
          select: {
            id: true,
            paymentNumber: true,
            amount: true,
            paymentMethod: true,
            referenceNo: true,
            paymentDate: true,
            createdByUser: { select: { name: true } },
          },
        },
      },
    });

    if (!invoice) {
      return res.status(404).json({ error: 'Purchase invoice not found' });
    }

    return res.json({
      invoice: {
        ...serializePurchaseInvoice(invoice),
        payments: invoice.payments.map((p) => ({
          id: p.id,
          paymentNumber: p.paymentNumber,
          amount: Number(p.amount),
          paymentMethod: p.paymentMethod,
          referenceNo: p.referenceNo,
          paymentDate: p.paymentDate,
          createdByName: p.createdByUser.name,
        })),
      },
    });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to load purchase invoice detail');
  }
}

export async function voidPurchaseInvoice(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const parsed = VoidPurchaseInvoiceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Void reason and admin password required' });
    }

    const { reason, adminPassword } = parsed.data;
    const admins = await prisma.user.findMany({
      where: { role: UserRole.SUPER_ADMIN, isActive: true },
      select: { id: true, passwordHash: true },
    });

    let authorizedAdmin: { id: string } | null = null;
    for (const admin of admins) {
      if (await bcrypt.compare(adminPassword, admin.passwordHash)) {
        authorizedAdmin = { id: admin.id };
        break;
      }
    }
    if (!authorizedAdmin) {
      return res.status(403).json({ error: 'Invalid admin password: Void denied' });
    }

    const updated = await prisma.$transaction(
      async (tx) => {
        // Lock PurchaseInvoice row FIRST to prevent concurrent double-void
        await tx.$queryRaw`SELECT id FROM "PurchaseInvoice" WHERE id = ${id} FOR UPDATE`;
        const invoice = await tx.purchaseInvoice.findUnique({
          where: { id },
          select: {
            id: true,
            invoiceNumber: true,
            supplierId: true,
            totalAmount: true,
            paidAmount: true,
            returnedAmount: true,
            status: true,
            items: { select: { ingredientId: true, baseQuantity: true } },
          },
        });

        if (!invoice) {
          throw new HttpError(404, 'Purchase invoice not found');
        }
        if (invoice.status === 'VOIDED') {
          throw new HttpError(400, 'Purchase invoice is already voided');
        }
        if (Number(invoice.paidAmount) > 0 || Number(invoice.returnedAmount) > 0) {
          throw new HttpError(400, 'Cannot void a bill with applied payments or returns.');
        }

        const sup = await lockActiveSupplier(tx, invoice.supplierId);

        const ingReversals = new Map<string, number>();
        for (const item of invoice.items) {
          const prev = ingReversals.get(item.ingredientId) || 0;
          ingReversals.set(item.ingredientId, round4(prev + Number(item.baseQuantity)));
        }

        const ingUpdates: Array<{ id: string; delta: number; nextCost: number | null; supId: string | null }> = [];
        const logs: Prisma.StockLogCreateManyInput[] = [];
        for (const [ingredientId, qty] of ingReversals.entries()) {
          ingUpdates.push({ id: ingredientId, delta: -qty, nextCost: null, supId: null });
          logs.push({
            ingredientId,
            supplierId: invoice.supplierId,
            userId: req.user!.userId,
            type: 'ADJUSTMENT',
            quantityDelta: -qty,
            reason: `Void #${invoice.invoiceNumber}: ${reason}`,
          });
        }

        const totalAmount = Number(invoice.totalAmount);
        const narration = VendorNarrationService.formatVoid({
          invoiceNumber: invoice.invoiceNumber,
          reason,
        });

        const [, , ledgerEntry] = await Promise.all([
          batchAdjustIngredientStock(tx, ingUpdates),
          logs.length > 0 ? tx.stockLog.createMany({ data: logs }) : Promise.resolve(),
          appendVendorLedgerEntry(tx, {
            supplierId: invoice.supplierId,
            entryDate: new Date(),
            type: 'VOID',
            refNumber: invoice.invoiceNumber,
            narration,
            debit: totalAmount,
            credit: 0,
            purchaseInvoiceId: invoice.id,
            createdByUserId: req.user!.userId,
            knownSupplierBalance: Number(sup.currentBalance),
            skipSupplierBalanceUpdate: true,
          }),
        ]);

        const [voided] = await Promise.all([
          tx.purchaseInvoice.update({
            where: { id: invoice.id },
            data: {
              status: 'VOIDED',
              voidReason: reason,
              voidedAt: new Date(),
              voidedByUserId: authorizedAdmin!.id,
            },
            select: PURCHASE_INVOICE_SELECT,
          }),
          tx.supplier.update({
            where: { id: invoice.supplierId },
            data: {
              currentBalance: ledgerEntry.currentSupplierBalance,
              totalPurchased: { decrement: totalAmount },
            },
          }),
        ]);

        return voided;
      },
      { maxWait: 10000, timeout: 15000 }
    );

    invalidateAnalyticsCache();
    return res.json({ success: true, invoice: serializePurchaseInvoice(updated) });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to void purchase bill');
  }
}

export async function recordVendorPayment(req: Request, res: Response) {
  try {
    const { id: supplierId } = req.params;
    const parsed = CreateVendorPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment payload' });
    }

    const data = parsed.data;
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    const findPayByIdem = async (key: string) =>
      prisma.vendorPayment.findUnique({
        where: { idempotencyKey: key },
        select: {
          id: true,
          paymentNumber: true,
          amount: true,
          paymentMethod: true,
          referenceNo: true,
          cashMovementId: true,
          paymentDate: true,
          supplier: { select: { currentBalance: true } },
        },
      });

    if (data.idempotencyKey) {
      const existing = await findPayByIdem(data.idempotencyKey);
      if (existing) {
        return res.status(200).json({
          success: true,
          deduplicated: true,
          payment: {
            id: existing.id,
            paymentNumber: existing.paymentNumber,
            amount: Number(existing.amount),
            paymentMethod: existing.paymentMethod,
            referenceNo: existing.referenceNo,
            cashMovementId: existing.cashMovementId,
            paymentDate: existing.paymentDate,
          },
          allocations: [],
          unallocatedAdvance: 0,
          supplierBalance: Number(existing.supplier.currentBalance),
        });
      }
    }

    const paymentDate = data.paymentDate ? new Date(data.paymentDate) : new Date();
    const amount = round2(data.amount);

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          // 1. Serialize concurrent payments/bills for this vendor upfront
          const supplier = await lockActiveSupplier(tx, supplierId);

          // 2. Validate & reserve cash drawer BEFORE mutating any bills
          const paymentNumber = await getNextVendorDocNumber(tx, 'VENDOR_PAYMENT', 'PAY');
          let shiftId: string | null = null;
          let cashMovementId: string | null = null;
          if (data.paymentMethod === 'CASH_DRAWER') {
            const drawerRes = await assertAndRecordCashDrawerMovement(tx, {
              userId,
              role: userRole,
              direction: 'OUT',
              amount,
              reason: `Vendor Pay: ${supplier.name} (#${paymentNumber})`,
            });
            shiftId = drawerRes.shiftId;
            cashMovementId = drawerRes.cashMovementId;
          }

          // 3. Fetch & allocate open invoices cleanly under the Supplier lock
          let openInvoices: Array<{
            id: string;
            invoiceNumber: string;
            totalAmount: number;
            returnedAmount: number;
            paidAmount: number;
          }> = [];
          if (data.purchaseInvoiceId) {
            const targetInv = await tx.purchaseInvoice.findFirst({
              where: { id: data.purchaseInvoiceId, supplierId, status: { not: 'VOIDED' } },
              select: { id: true, invoiceNumber: true, totalAmount: true, returnedAmount: true, paidAmount: true },
            });
            if (!targetInv) {
              throw new HttpError(404, 'Target purchase bill not found for this vendor');
            }
            openInvoices = [
              {
                id: targetInv.id,
                invoiceNumber: targetInv.invoiceNumber,
                totalAmount: Number(targetInv.totalAmount),
                returnedAmount: Number(targetInv.returnedAmount),
                paidAmount: Number(targetInv.paidAmount),
              },
            ];
          } else {
            const rows = await tx.purchaseInvoice.findMany({
              where: { supplierId, status: { in: ['UNPAID', 'PARTIAL'] } },
              orderBy: [{ invoiceDate: 'asc' }, { createdAt: 'asc' }],
              select: { id: true, invoiceNumber: true, totalAmount: true, returnedAmount: true, paidAmount: true },
            });
            openInvoices = rows.map((r) => ({
              id: r.id,
              invoiceNumber: r.invoiceNumber,
              totalAmount: Number(r.totalAmount),
              returnedAmount: Number(r.returnedAmount),
              paidAmount: Number(r.paidAmount),
            }));
          }

          const { allocations, unallocatedAdvance } = PurchaseAccountingService.allocatePaymentFifo(
            openInvoices,
            amount
          );

          if (allocations.length > 0) {
            await tx.$executeRaw`
              UPDATE "PurchaseInvoice" p
              SET
                "paidAmount" = v."nextPaidAmount",
                "status" = v."nextStatus"::"PurchaseStatus",
                "updatedAt" = NOW()
              FROM jsonb_to_recordset(${JSON.stringify(allocations)}::jsonb) AS v(
                "invoiceId" text,
                "nextPaidAmount" numeric,
                "nextStatus" text
              )
              WHERE p.id = v."invoiceId"
            `;
          }

          const payment = await tx.vendorPayment.create({
            data: {
              paymentNumber,
              supplierId,
              purchaseInvoiceId: data.purchaseInvoiceId || allocations[0]?.invoiceId || null,
              shiftId,
              cashMovementId,
              paymentDate,
              amount,
              paymentMethod: data.paymentMethod,
              referenceNo: data.referenceNo || null,
              notes: data.notes || null,
              idempotencyKey: data.idempotencyKey || null,
              createdByUserId: userId,
            },
            select: {
              id: true,
              paymentNumber: true,
              amount: true,
              paymentMethod: true,
              referenceNo: true,
              cashMovementId: true,
              paymentDate: true,
            },
          });

          const narration = VendorNarrationService.formatPayment({
            paymentNumber,
            paymentMethod: data.paymentMethod,
            referenceNo: data.referenceNo,
            settledInvoices: allocations.map((a) => a.invoiceNumber),
            amount,
            isAdvance: unallocatedAdvance > 0,
          });

          const ledgerEntry = await appendVendorLedgerEntry(tx, {
            supplierId,
            entryDate: paymentDate,
            type: 'PAYMENT',
            refNumber: paymentNumber,
            narration,
            debit: amount,
            credit: 0,
            paymentMethod: data.paymentMethod,
            purchaseInvoiceId: data.purchaseInvoiceId || allocations[0]?.invoiceId || null,
            vendorPaymentId: payment.id,
            createdByUserId: userId,
            knownSupplierBalance: Number(supplier.currentBalance),
            skipSupplierBalanceUpdate: true,
          });

          await updateSupplierAccountingStats(tx, {
            supplierId,
            addPaid: amount,
            nextBalance: ledgerEntry.currentSupplierBalance,
            txDate: paymentDate,
          });

          return {
            payment,
            allocations,
            unallocatedAdvance,
            supplierBalance: ledgerEntry.currentSupplierBalance,
          };
        },
        { maxWait: 10000, timeout: 15000 }
      );

      return res.status(201).json({
        success: true,
        payment: {
          id: result.payment.id,
          paymentNumber: result.payment.paymentNumber,
          amount: Number(result.payment.amount),
          paymentMethod: result.payment.paymentMethod,
          referenceNo: result.payment.referenceNo,
          cashMovementId: result.payment.cashMovementId,
          paymentDate: result.payment.paymentDate,
        },
        allocations: result.allocations,
        unallocatedAdvance: result.unallocatedAdvance,
        supplierBalance: result.supplierBalance,
      });
    } catch (txErr) {
      if (txErr instanceof Prisma.PrismaClientKnownRequestError && txErr.code === 'P2002' && data.idempotencyKey) {
        const existing = await findPayByIdem(data.idempotencyKey);
        if (existing) {
          return res.status(200).json({
            success: true,
            deduplicated: true,
            payment: {
              id: existing.id,
              paymentNumber: existing.paymentNumber,
              amount: Number(existing.amount),
              paymentMethod: existing.paymentMethod,
              referenceNo: existing.referenceNo,
              cashMovementId: existing.cashMovementId,
              paymentDate: existing.paymentDate,
            },
            allocations: [],
            unallocatedAdvance: 0,
            supplierBalance: Number(existing.supplier.currentBalance),
          });
        }
      }
      throw txErr;
    }
  } catch (err) {
    return handleControllerError(res, err, 'Failed to record vendor payment');
  }
}

export async function createPurchaseReturn(req: Request, res: Response) {
  try {
    const { id: supplierId } = req.params;
    const parsed = CreatePurchaseReturnSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid purchase return payload' });
    }

    const data = parsed.data;
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    const findRetByIdem = async (key: string) =>
      prisma.vendorReturn.findUnique({
        where: { idempotencyKey: key },
        select: {
          id: true,
          returnNumber: true,
          totalAmount: true,
          refundToCashDrawer: true,
          cashMovementId: true,
          supplier: { select: { currentBalance: true } },
        },
      });

    if (data.idempotencyKey) {
      const existing = await findRetByIdem(data.idempotencyKey);
      if (existing) {
        return res.status(200).json({
          success: true,
          deduplicated: true,
          vendorReturn: {
            id: existing.id,
            returnNumber: existing.returnNumber,
            totalAmount: Number(existing.totalAmount),
            refundToCashDrawer: existing.refundToCashDrawer,
            cashMovementId: existing.cashMovementId,
          },
          supplierBalance: Number(existing.supplier.currentBalance),
        });
      }
    }

    const returnDate = data.returnDate ? new Date(data.returnDate) : new Date();

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const supplier = await lockActiveSupplier(tx, supplierId);
          const ingMap = await lockAndFetchActiveIngredients(
            tx,
            data.items.map((i) => i.ingredientId)
          );

          const resolvedItems = data.items.map((item) => {
            const ing = ingMap.get(item.ingredientId)!;
            const baseQuantity = round4(item.quantity * item.unitMultiplier);
            const lineTotal = round2(item.quantity * item.unitCost);
            return {
              ...item,
              ingredientName: ing.name,
              baseQuantity,
              lineTotal,
              displayQtyUnit: `${Number(item.quantity.toFixed(4))} ${item.unitLabel}`,
            };
          });
          const totalAmount = round2(resolvedItems.reduce((sum, i) => sum + i.lineTotal, 0));

          let linkedInv: {
            id: string;
            totalAmount: Prisma.Decimal;
            returnedAmount: Prisma.Decimal;
            paidAmount: Prisma.Decimal;
          } | null = null;
          if (data.purchaseInvoiceId) {
            linkedInv = await tx.purchaseInvoice.findFirst({
              where: { id: data.purchaseInvoiceId, supplierId, status: { not: 'VOIDED' } },
              select: { id: true, totalAmount: true, returnedAmount: true, paidAmount: true },
            });
            if (!linkedInv) {
              throw new HttpError(404, 'Linked purchase bill not found');
            }
          }

          const returnNumber = await getNextVendorDocNumber(tx, 'VENDOR_RETURN', 'RET');

          let shiftId: string | null = null;
          let cashMovementId: string | null = null;
          if (data.refundToCashDrawer && totalAmount > 0) {
            const drawerRes = await assertAndRecordCashDrawerMovement(tx, {
              userId,
              role: userRole,
              direction: 'IN',
              amount: totalAmount,
              reason: `Vendor Refund: ${supplier.name} (#${returnNumber})`,
            });
            shiftId = drawerRes.shiftId;
            cashMovementId = drawerRes.cashMovementId;
          }

          const vendorReturn = await tx.vendorReturn.create({
            data: {
              returnNumber,
              supplierId,
              purchaseInvoiceId: data.purchaseInvoiceId || null,
              shiftId,
              cashMovementId,
              returnDate,
              totalAmount,
              refundToCashDrawer: data.refundToCashDrawer,
              reason: data.reason,
              idempotencyKey: data.idempotencyKey || null,
              createdByUserId: userId,
              items: {
                create: resolvedItems.map((it) => ({
                  ingredientId: it.ingredientId,
                  quantity: it.quantity,
                  unitLabel: it.unitLabel,
                  unitMultiplier: it.unitMultiplier,
                  baseQuantity: it.baseQuantity,
                  unitCost: it.unitCost,
                  lineTotal: it.lineTotal,
                })),
              },
            },
            select: {
              id: true,
              returnNumber: true,
              totalAmount: true,
              refundToCashDrawer: true,
              cashMovementId: true,
            },
          });

          const ingDec = new Map<string, number>();
          for (const it of resolvedItems) {
            ingDec.set(it.ingredientId, round4((ingDec.get(it.ingredientId) || 0) + it.baseQuantity));
          }

          const ingUpdates: Array<{ id: string; delta: number; nextCost: number | null; supId: string | null }> = [];
          const stockLogs: Prisma.StockLogCreateManyInput[] = [];
          for (const [ingredientId, qty] of ingDec.entries()) {
            ingUpdates.push({ id: ingredientId, delta: -qty, nextCost: null, supId: null });
            stockLogs.push({
              ingredientId,
              supplierId,
              userId,
              type: 'ADJUSTMENT',
              quantityDelta: -qty,
              reason: `Return #${returnNumber}: ${data.reason}`,
              createdAt: returnDate,
            });
          }
          await batchAdjustIngredientStock(tx, ingUpdates);
          if (stockLogs.length > 0) {
            await tx.stockLog.createMany({ data: stockLogs });
          }

          // Update linked PurchaseInvoice returnedAmount & status when not immediately refunded in cash
          if (linkedInv && !data.refundToCashDrawer && totalAmount > 0) {
            const nextReturned = round2(Number(linkedInv.returnedAmount) + totalAmount);
            const settledTotal = round2(nextReturned + Number(linkedInv.paidAmount));
            const invTotal = Number(linkedInv.totalAmount);
            const nextStatus: PurchaseStatus =
              settledTotal >= invTotal - 0.005 ? 'PAID' : settledTotal > 0 ? 'PARTIAL' : 'UNPAID';

            await tx.purchaseInvoice.update({
              where: { id: linkedInv.id },
              data: {
                returnedAmount: nextReturned,
                status: nextStatus,
              },
            });
          }

          const returnNarration = VendorNarrationService.formatReturn({
            returnNumber,
            items: resolvedItems.map((i) => ({ name: i.ingredientName, displayQtyUnit: i.displayQtyUnit })),
            reason: data.reason,
            refundToCashDrawer: data.refundToCashDrawer,
          });

          let latestEntry = await appendVendorLedgerEntry(tx, {
            supplierId,
            entryDate: returnDate,
            type: 'RETURN',
            refNumber: returnNumber,
            narration: returnNarration,
            debit: totalAmount,
            credit: 0,
            purchaseInvoiceId: data.purchaseInvoiceId || null,
            vendorReturnId: vendorReturn.id,
            createdByUserId: userId,
            knownSupplierBalance: Number(supplier.currentBalance),
            skipSupplierBalanceUpdate: true,
          });

          if (data.refundToCashDrawer && totalAmount > 0) {
            latestEntry = await appendVendorLedgerEntry(tx, {
              supplierId,
              entryDate: new Date(returnDate.getTime() + 1),
              type: 'ADJUSTMENT',
              refNumber: returnNumber,
              narration: `Cash Refund Received in Drawer · #${returnNumber}`,
              debit: 0,
              credit: totalAmount,
              paymentMethod: 'CASH_DRAWER',
              purchaseInvoiceId: data.purchaseInvoiceId || null,
              vendorReturnId: vendorReturn.id,
              createdByUserId: userId,
              knownSupplierBalance: latestEntry.currentSupplierBalance,
              skipSupplierBalanceUpdate: true,
            });
          }

          await updateSupplierAccountingStats(tx, {
            supplierId,
            nextBalance: latestEntry.currentSupplierBalance,
            txDate: data.refundToCashDrawer ? new Date(returnDate.getTime() + 1) : returnDate,
          });

          return {
            vendorReturn,
            supplierBalance: latestEntry.currentSupplierBalance,
          };
        },
        { maxWait: 10000, timeout: 15000 }
      );

      invalidateAnalyticsCache();
      return res.status(201).json({
        success: true,
        vendorReturn: {
          id: result.vendorReturn.id,
          returnNumber: result.vendorReturn.returnNumber,
          totalAmount: Number(result.vendorReturn.totalAmount),
          refundToCashDrawer: result.vendorReturn.refundToCashDrawer,
          cashMovementId: result.vendorReturn.cashMovementId,
        },
        supplierBalance: result.supplierBalance,
      });
    } catch (txErr) {
      if (txErr instanceof Prisma.PrismaClientKnownRequestError && txErr.code === 'P2002' && data.idempotencyKey) {
        const existing = await findRetByIdem(data.idempotencyKey);
        if (existing) {
          return res.status(200).json({
            success: true,
            deduplicated: true,
            vendorReturn: {
              id: existing.id,
              returnNumber: existing.returnNumber,
              totalAmount: Number(existing.totalAmount),
              refundToCashDrawer: existing.refundToCashDrawer,
              cashMovementId: existing.cashMovementId,
            },
            supplierBalance: Number(existing.supplier.currentBalance),
          });
        }
      }
      throw txErr;
    }
  } catch (err) {
    return handleControllerError(res, err, 'Failed to create purchase return');
  }
}

export async function getVendorPayments(req: Request, res: Response) {
  try {
    const supplierId = typeof req.query.supplierId === 'string' ? req.query.supplierId : undefined;
    const paymentMethod = typeof req.query.paymentMethod === 'string' ? req.query.paymentMethod.toUpperCase() : 'ALL';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;

    const where: Prisma.VendorPaymentWhereInput = {};
    if (supplierId) where.supplierId = supplierId;
    if (paymentMethod !== 'ALL' && ['CASH_DRAWER', 'BANK_TRANSFER', 'DIGITAL_WALLET', 'OWNER_CASH'].includes(paymentMethod)) {
      where.paymentMethod = paymentMethod as VendorPaymentMethod;
    }
    if (search) {
      where.OR = [
        { paymentNumber: { contains: search, mode: 'insensitive' } },
        { referenceNo: { contains: search, mode: 'insensitive' } },
        { supplier: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const rows = await prisma.vendorPayment.findMany({
      where,
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: [{ paymentDate: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        paymentNumber: true,
        supplierId: true,
        purchaseInvoiceId: true,
        paymentDate: true,
        amount: true,
        paymentMethod: true,
        referenceNo: true,
        notes: true,
        cashMovementId: true,
        createdAt: true,
        supplier: { select: { name: true } },
        purchaseInvoice: { select: { invoiceNumber: true } },
        createdByUser: { select: { name: true } },
      },
    });

    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? sliced[sliced.length - 1].id : null;

    return res.json({
      payments: sliced.map((p) => ({
        id: p.id,
        paymentNumber: p.paymentNumber,
        supplierId: p.supplierId,
        supplierName: p.supplier.name,
        purchaseInvoiceId: p.purchaseInvoiceId,
        invoiceNumber: p.purchaseInvoice?.invoiceNumber || null,
        paymentDate: p.paymentDate,
        amount: Number(p.amount),
        paymentMethod: p.paymentMethod,
        referenceNo: p.referenceNo,
        notes: p.notes,
        cashMovementId: p.cashMovementId,
        createdByName: p.createdByUser.name,
        createdAt: p.createdAt,
      })),
      nextCursor,
    });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to fetch vendor payments');
  }
}

function encodeLedgerCursor(row: { entryDate: Date; createdAt: Date; id: string }): string {
  return Buffer.from(
    JSON.stringify({
      d: row.entryDate.toISOString(),
      c: row.createdAt.toISOString(),
      i: row.id,
    }),
    'utf8'
  ).toString('base64url');
}

function decodeLedgerCursor(cursor?: string): { entryDate: Date; createdAt: Date; id: string } | null {
  if (!cursor) return null;
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    if (!parsed?.d || !parsed?.c || !parsed?.i) return null;
    const entryDate = new Date(parsed.d);
    const createdAt = new Date(parsed.c);
    if (Number.isNaN(entryDate.getTime()) || Number.isNaN(createdAt.getTime())) return null;
    return { entryDate, createdAt, id: String(parsed.i) };
  } catch {
    return null;
  }
}

export async function getVendorAccountsSummary(req: Request, res: Response) {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [pur30d, pay30d, vendors] = await Promise.all([
      prisma.purchaseInvoice.aggregate({
        where: { status: { not: 'VOIDED' }, invoiceDate: { gte: since30d } },
        _sum: { totalAmount: true },
      }),
      prisma.vendorPayment.aggregate({
        where: { paymentDate: { gte: since30d } },
        _sum: { amount: true },
      }),
      prisma.supplier.findMany({
        where: includeInactive ? undefined : { isActive: true },
        orderBy: [{ currentBalance: 'desc' }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          address: true,
          currentBalance: true,
          totalPurchased: true,
          totalPaid: true,
          lastTransactionAt: true,
          isActive: true,
          createdAt: true,
          _count: {
            select: {
              ingredients: { where: { isActive: true } },
              purchaseInvoices: { where: { status: { in: ['UNPAID', 'PARTIAL'] } } },
            },
          },
        },
      }),
    ]);

    let totalPayableRaw = 0;
    let payableVendorsCount = 0;
    let totalReceivableRaw = 0;
    let receivableVendorsCount = 0;
    for (const v of vendors) {
      if (!v.isActive) continue;
      const bal = Number(v.currentBalance);
      if (bal > 0) {
        totalPayableRaw += bal;
        payableVendorsCount += 1;
      } else if (bal < 0) {
        totalReceivableRaw += Math.abs(bal);
        receivableVendorsCount += 1;
      }
    }
    const totalPayable = round2(totalPayableRaw);
    const totalReceivable = round2(totalReceivableRaw);

    return res.json({
      summary: {
        totalPayable,
        payableVendorsCount,
        totalReceivable,
        receivableVendorsCount,
        netPosition: round2(totalPayable - totalReceivable),
        totalPurchased30d: round2(Number(pur30d._sum.totalAmount || 0)),
        totalPaid30d: round2(Number(pay30d._sum.amount || 0)),
      },
      vendors: vendors.map((v) => ({
        id: v.id,
        name: v.name,
        phone: v.phone,
        email: v.email,
        address: v.address,
        currentBalance: round2(Number(v.currentBalance)),
        totalPurchased: round2(Number(v.totalPurchased)),
        totalPaid: round2(Number(v.totalPaid)),
        lastTransactionAt: v.lastTransactionAt,
        isActive: v.isActive,
        createdAt: v.createdAt,
        linkedItemsCount: v._count.ingredients,
        unpaidBillsCount: v._count.purchaseInvoices,
      })),
    });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to fetch vendor accounts summary');
  }
}

export async function updateSupplier(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const parsed = UpdateSupplierSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid vendor payload' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string; currentBalance: Prisma.Decimal }>>`
        SELECT id, "currentBalance" FROM "Supplier" WHERE id = ${id} FOR UPDATE
      `;
      const existing = rows[0];
      if (!existing) {
        throw new HttpError(404, 'Vendor not found');
      }

      if (parsed.data.isActive === false && Math.abs(Number(existing.currentBalance)) > 0.005) {
        throw new HttpError(
          400,
          `Cannot deactivate vendor with balance Rs. ${Number(existing.currentBalance).toLocaleString()}. Settle or adjust balance first.`
        );
      }

      return tx.supplier.update({
        where: { id },
        data: {
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone || null } : {}),
          ...(parsed.data.email !== undefined ? { email: parsed.data.email || null } : {}),
          ...(parsed.data.address !== undefined ? { address: parsed.data.address || null } : {}),
          ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
        },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          address: true,
          currentBalance: true,
          isActive: true,
        },
      });
    });

    return res.json({
      success: true,
      supplier: {
        ...updated,
        currentBalance: Number(updated.currentBalance),
      },
    });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to update vendor');
  }
}

export async function setVendorOpeningBalance(req: Request, res: Response) {
  try {
    const { id: supplierId } = req.params;
    const parsed = VendorOpeningBalanceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid opening balance payload' });
    }

    const { balanceType, amount, entryDate: rawDate, notes, idempotencyKey } = parsed.data;

    if (idempotencyKey) {
      const existing = await prisma.vendorLedgerEntry.findUnique({
        where: { idempotencyKey },
        select: {
          id: true,
          type: true,
          refNumber: true,
          narration: true,
          debit: true,
          credit: true,
          balanceAfter: true,
          entryDate: true,
          supplier: { select: { currentBalance: true } },
        },
      });
      if (existing) {
        return res.status(200).json({
          success: true,
          deduplicated: true,
          entry: {
            id: existing.id,
            type: existing.type,
            refNumber: existing.refNumber,
            narration: existing.narration,
            debit: Number(existing.debit),
            credit: Number(existing.credit),
            balanceAfter: Number(existing.balanceAfter),
            entryDate: existing.entryDate,
          },
          supplierBalance: Number(existing.supplier.currentBalance),
        });
      }
    }

    const entryDate = rawDate ? new Date(rawDate) : new Date();
    const cleanAmount = round2(amount);
    const credit = balanceType === 'PAYABLE' ? cleanAmount : 0;
    const debit = balanceType === 'ADVANCE' ? cleanAmount : 0;
    const narration = VendorNarrationService.formatOpening({ balanceType, amount: cleanAmount, notes });

    const entry = await prisma.$transaction(
      async (tx) => {
        const sup = await lockActiveSupplier(tx, supplierId);

        const created = await appendVendorLedgerEntry(tx, {
          supplierId,
          entryDate,
          type: 'OPENING',
          refNumber: 'OPEN-BAL',
          narration,
          debit,
          credit,
          idempotencyKey: idempotencyKey || null,
          createdByUserId: req.user!.userId,
          knownSupplierBalance: Number(sup.currentBalance),
          skipSupplierBalanceUpdate: true,
        });

        await updateSupplierAccountingStats(tx, {
          supplierId,
          nextBalance: created.currentSupplierBalance,
          txDate: entryDate,
        });

        return created;
      },
      { maxWait: 10000, timeout: 15000 }
    );

    return res.status(201).json({
      success: true,
      entry: {
        id: entry.id,
        type: entry.type,
        refNumber: entry.refNumber,
        narration: entry.narration,
        debit: Number(entry.debit),
        credit: Number(entry.credit),
        balanceAfter: Number(entry.balanceAfter),
        entryDate: entry.entryDate,
      },
      supplierBalance: entry.currentSupplierBalance,
    });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to set opening balance');
  }
}

function escapeCsvCell(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function getVendorLedger(req: Request, res: Response) {
  try {
    const { id: supplierId } = req.params;
    const fromStr = typeof req.query.from === 'string' ? req.query.from : '';
    const toStr = typeof req.query.to === 'string' ? req.query.to : '';
    const typeFilter = typeof req.query.type === 'string' ? req.query.type.toUpperCase() : 'ALL';
    const format = typeof req.query.format === 'string' ? req.query.format.toLowerCase() : 'json';
    const limit = format === 'csv' ? 5000 : Math.min(50, Math.max(1, Number(req.query.limit) || 30));
    const decodedCursor =
      format === 'csv'
        ? null
        : decodeLedgerCursor(typeof req.query.cursor === 'string' ? req.query.cursor : undefined);

    const fromDate = fromStr ? new Date(fromStr) : null;
    const toDate = toStr ? new Date(toStr) : null;
    const validFrom = fromDate && !Number.isNaN(fromDate.getTime()) ? fromDate : null;
    const validTo = toDate && !Number.isNaN(toDate.getTime()) ? toDate : null;
    const isTypeFiltered =
      typeFilter !== 'ALL' &&
      ['OPENING', 'PURCHASE', 'PAYMENT', 'RETURN', 'VOID', 'ADJUSTMENT'].includes(typeFilter);

    const baseWhere: Prisma.VendorLedgerEntryWhereInput = {
      supplierId,
      ...(validFrom || validTo
        ? {
            entryDate: {
              ...(validFrom ? { gte: validFrom } : {}),
              ...(validTo ? { lte: validTo } : {}),
            },
          }
        : {}),
      ...(isTypeFiltered ? { type: typeFilter as VendorLedgerType } : {}),
    };

    // Fast path for CSV export: skips linkedItems, legacyStockLogs, and aggregates
    if (format === 'csv') {
      const [vendorHeader, csvRows] = await Promise.all([
        prisma.supplier.findUnique({ where: { id: supplierId }, select: { id: true, name: true } }),
        prisma.vendorLedgerEntry.findMany({
          where: baseWhere,
          take: limit,
          orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
          select: {
            entryDate: true,
            type: true,
            refNumber: true,
            narration: true,
            paymentMethod: true,
            debit: true,
            credit: true,
            balanceAfter: true,
          },
        }),
      ]);

      if (!vendorHeader) {
        return res.status(404).json({ error: 'Vendor not found' });
      }

      const header = 'Date,Type,Ref #,Narration,Payment Mode,Debit,Credit,Balance';
      const csvLines = csvRows.map((e) =>
        [
          escapeCsvCell(new Date(e.entryDate).toISOString().slice(0, 10)),
          escapeCsvCell(e.type),
          escapeCsvCell(e.refNumber),
          escapeCsvCell(e.narration),
          escapeCsvCell(e.paymentMethod || ''),
          escapeCsvCell(Number(e.debit).toFixed(2)),
          escapeCsvCell(Number(e.credit).toFixed(2)),
          escapeCsvCell(Number(e.balanceAfter).toFixed(2)),
        ].join(',')
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="ledger-${vendorHeader.name.replace(/[^a-z0-9]/gi, '_')}.csv"`
      );
      return res.send([header, ...csvLines].join('\n'));
    }

    const includeItems = req.query.includeItems !== '0' && !decodedCursor;

    const cursorWhere: Prisma.VendorLedgerEntryWhereInput = decodedCursor
      ? {
          AND: [
            baseWhere,
            {
              OR: [
                { entryDate: { lt: decodedCursor.entryDate } },
                { entryDate: decodedCursor.entryDate, createdAt: { lt: decodedCursor.createdAt } },
                { entryDate: decodedCursor.entryDate, createdAt: decodedCursor.createdAt, id: { lt: decodedCursor.id } },
              ],
            },
          ],
        }
      : baseWhere;

    const aggPromise = !isTypeFiltered
      ? prisma.$queryRaw<
          Array<{
            beforeCredit: Prisma.Decimal | null;
            beforeDebit: Prisma.Decimal | null;
            periodCredit: Prisma.Decimal | null;
            periodDebit: Prisma.Decimal | null;
          }>
        >`
          SELECT
            ${
              validFrom
                ? Prisma.sql`COALESCE(SUM(CASE WHEN "entryDate" < ${validFrom} THEN credit ELSE 0 END), 0)`
                : Prisma.sql`0`
            } AS "beforeCredit",
            ${
              validFrom
                ? Prisma.sql`COALESCE(SUM(CASE WHEN "entryDate" < ${validFrom} THEN debit ELSE 0 END), 0)`
                : Prisma.sql`0`
            } AS "beforeDebit",
            COALESCE(SUM(CASE WHEN 1=1
              ${validFrom ? Prisma.sql`AND "entryDate" >= ${validFrom}` : Prisma.empty}
              ${validTo ? Prisma.sql`AND "entryDate" <= ${validTo}` : Prisma.empty}
              THEN credit ELSE 0 END), 0) AS "periodCredit",
            COALESCE(SUM(CASE WHEN 1=1
              ${validFrom ? Prisma.sql`AND "entryDate" >= ${validFrom}` : Prisma.empty}
              ${validTo ? Prisma.sql`AND "entryDate" <= ${validTo}` : Prisma.empty}
              THEN debit ELSE 0 END), 0) AS "periodDebit"
          FROM "VendorLedgerEntry"
          WHERE "supplierId" = ${supplierId}
        `
      : prisma.vendorLedgerEntry
          .aggregate({
            where: baseWhere,
            _sum: { debit: true, credit: true },
          })
          .then((r) => [
            {
              beforeCredit: new Prisma.Decimal(0),
              beforeDebit: new Prisma.Decimal(0),
              periodCredit: r._sum.credit,
              periodDebit: r._sum.debit,
            },
          ]);

    const [vendor, aggRows, rows, linkedIngredients, legacyLogs] = await Promise.all([
      prisma.supplier.findUnique({
        where: { id: supplierId },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          address: true,
          currentBalance: true,
          totalPurchased: true,
          totalPaid: true,
          isActive: true,
        },
      }),
      aggPromise,
      prisma.vendorLedgerEntry.findMany({
        where: cursorWhere,
        take: limit + 1,
        orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          entryDate: true,
          type: true,
          refNumber: true,
          narration: true,
          debit: true,
          credit: true,
          balanceAfter: true,
          paymentMethod: true,
          purchaseInvoiceId: true,
          vendorPaymentId: true,
          vendorReturnId: true,
          createdAt: true,
          createdByUser: { select: { name: true } },
        },
      }),
      includeItems
        ? prisma.ingredient.findMany({
            where: { supplierId, isActive: true },
            select: {
              id: true,
              name: true,
              sku: true,
              currentStock: true,
              costPerBaseUnit: true,
              baseUnit: { select: { symbol: true } },
            },
            orderBy: { name: 'asc' },
          })
        : Promise.resolve([]),
      includeItems
        ? prisma.stockLog.findMany({
            where: { supplierId },
            orderBy: { createdAt: 'desc' },
            take: 25,
            select: {
              id: true,
              type: true,
              quantityDelta: true,
              unitCost: true,
              reason: true,
              createdAt: true,
              ingredient: { select: { name: true, baseUnit: { select: { symbol: true } } } },
              user: { select: { name: true } },
            },
          })
        : Promise.resolve([]),
    ]);

    if (!vendor) {
      return res.status(404).json({ error: 'Vendor not found' });
    }

    const agg = aggRows[0] || { beforeCredit: 0, beforeDebit: 0, periodCredit: 0, periodDebit: 0 };
    const openingBalance = isTypeFiltered
      ? 0
      : round2(Number(agg.beforeCredit || 0) - Number(agg.beforeDebit || 0));
    const periodDebit = round2(Number(agg.periodDebit || 0));
    const periodCredit = round2(Number(agg.periodCredit || 0));
    const closingBalance = isTypeFiltered
      ? round2(Number(vendor.currentBalance))
      : round2(openingBalance + periodCredit - periodDebit);

    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? encodeLedgerCursor(sliced[sliced.length - 1]) : null;

    return res.json({
      vendor: {
        id: vendor.id,
        name: vendor.name,
        phone: vendor.phone,
        email: vendor.email,
        address: vendor.address,
        currentBalance: round2(Number(vendor.currentBalance)),
        totalPurchased: round2(Number(vendor.totalPurchased)),
        totalPaid: round2(Number(vendor.totalPaid)),
        isActive: vendor.isActive,
        linkedItems: linkedIngredients.map((i) => ({
          id: i.id,
          name: i.name,
          sku: i.sku,
          unit: i.baseUnit.symbol,
          currentStock: Number(i.currentStock),
          costPerUnit: Number(i.costPerBaseUnit),
        })),
        legacyStockLogs: legacyLogs.map((l) => ({
          id: l.id,
          type: l.type,
          ingredientName: l.ingredient.name,
          unit: l.ingredient.baseUnit.symbol,
          quantityDelta: Number(l.quantityDelta),
          unitCost: l.unitCost !== null ? Number(l.unitCost) : null,
          reason: l.reason,
          userName: l.user.name,
          createdAt: l.createdAt,
        })),
      },
      period: {
        openingBalance,
        periodDebit,
        periodCredit,
        closingBalance,
      },
      entries: sliced.map((e) => ({
        id: e.id,
        entryDate: e.entryDate,
        type: e.type,
        refNumber: e.refNumber,
        narration: e.narration,
        debit: round2(Number(e.debit)),
        credit: round2(Number(e.credit)),
        balanceAfter: round2(Number(e.balanceAfter)),
        paymentMethod: e.paymentMethod,
        purchaseInvoiceId: e.purchaseInvoiceId,
        vendorPaymentId: e.vendorPaymentId,
        vendorReturnId: e.vendorReturnId,
        createdByName: e.createdByUser.name,
        createdAt: e.createdAt,
      })),
      nextCursor,
    });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to fetch vendor ledger');
  }
}
