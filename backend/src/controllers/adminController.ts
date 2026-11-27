import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import {
  UserRole,
  CreateIngredientSchema,
  CreateSupplierSchema,
  AdjustInventorySchema,
  UpsertRecipeSchema,
} from '@fizz-and-brew/shared';
import { prisma } from '../db/prisma.js';
import { ShiftAccountingService } from '../services/ShiftAccountingService.js';
import { RecipeDeductionService } from '../services/RecipeDeductionService.js';
import { VendorNarrationService } from '../services/VendorNarrationService.js';
import {
  getCachedAnalytics,
  setCachedAnalytics,
  invalidateAnalyticsCache,
  menuCache,
} from '../services/analyticsCache.js';
import { invalidateUserAuthCache } from '../middleware/auth.js';
import {
  HttpError,
  handleControllerError,
  getNextVendorDocNumber,
  appendVendorLedgerEntry,
  assertAndRecordCashDrawerMovement,
  lockActiveSupplier,
  lockAndFetchActiveIngredients,
  batchAdjustIngredientStock,
  updateSupplierAccountingStats,
} from './vendorController.js';

export { invalidateAnalyticsCache };

export async function getShiftHistory(req: Request, res: Response) {
  const shifts = await prisma.shift.findMany({
    include: {
      user: {
        select: {
          id: true,
          name: true,
          username: true,
          role: true,
        },
      },
      movements: {
        include: {
          user: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  const shiftIds = shifts.map((s) => s.id);
  const orderGroups =
    shiftIds.length > 0
      ? await prisma.order.groupBy({
          by: ['shiftId'],
          where: { shiftId: { in: shiftIds }, status: 'PAID' },
          _sum: {
            grandTotal: true,
            amountPaidCash: true,
            amountPaidCard: true,
            amountPaidDigital: true,
          },
          _count: { _all: true },
        })
      : [];

  const orderAggMap = new Map(orderGroups.map((g) => [g.shiftId, g]));

  const formatted = shifts.map((s) => {
    const agg = orderAggMap.get(s.id);
    const totalCashSales = ShiftAccountingService.roundCurrency(Number(agg?._sum.amountPaidCash || 0));
    const totalCardSales = ShiftAccountingService.roundCurrency(Number(agg?._sum.amountPaidCard || 0));
    const totalDigitalSales = ShiftAccountingService.roundCurrency(Number(agg?._sum.amountPaidDigital || 0));
    const totalSales = ShiftAccountingService.roundCurrency(Number(agg?._sum.grandTotal || 0));

    const { cashIn, cashOut } = ShiftAccountingService.summarizeMovements(
      s.movements.map((m) => ({ type: m.type, amount: Number(m.amount) }))
    );

    return {
      id: s.id,
      cashierName: s.user.name,
      cashierUsername: s.user.username,
      startTime: s.startTime,
      endTime: s.endTime,
      status: s.status,
      openingFloat: ShiftAccountingService.roundCurrency(Number(s.openingFloat)),
      cashSales: totalCashSales,
      cardSales: totalCardSales,
      digitalSales: totalDigitalSales,
      totalSales,
      cashIn,
      cashOut,
      expectedCash: s.closingExpectedCash !== null && s.closingExpectedCash !== undefined ? Number(s.closingExpectedCash) : null,
      countedCash: s.closingCountedCash !== null && s.closingCountedCash !== undefined ? Number(s.closingCountedCash) : null,
      variance: s.variance !== null && s.variance !== undefined ? Number(s.variance) : null,
      notes: s.notes,
      movementsCount: s.movements.length,
      movements: s.movements.map((m) => ({
        id: m.id,
        type: m.type,
        amount: ShiftAccountingService.roundCurrency(Number(m.amount)),
        reason: m.reason,
        userName: m.user?.name || 'Staff',
        createdAt: m.createdAt,
      })),
      ordersCount: agg?._count._all ?? 0,
    };
  });

  return res.json({ shifts: formatted });
}

export async function getAnalyticsSummary(req: Request, res: Response) {
  // Return instantly from memory if cached within TTL
  const cached = getCachedAnalytics();
  if (cached) {
    return res.json(cached);
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  // Parallelize database aggregates to minimize payload & latency over remote Neon DB
  const [todayAgg, ingStatsRows, activeCashiersCount, activeShift] = await Promise.all([
    prisma.order.aggregate({
      where: {
        status: 'PAID',
        createdAt: { gte: startOfDay },
      },
      _sum: {
        grandTotal: true,
        taxAmount: true,
        amountPaidCash: true,
        amountPaidCard: true,
        amountPaidDigital: true,
      },
      _count: { _all: true },
    }),
    prisma.$queryRaw<Array<{ total: number; low_stock: number; negative_stock: number }>>`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE "currentStock" <= "lowStockThreshold")::int AS low_stock,
        COUNT(*) FILTER (WHERE "currentStock" < 0)::int AS negative_stock
      FROM "Ingredient"
      WHERE "isActive" = true
    `,
    prisma.shift.count({
      where: { status: 'OPEN' },
    }),
    prisma.shift.findFirst({
      where: { status: 'OPEN' },
      select: {
        id: true,
        startTime: true,
        openingFloat: true,
        user: { select: { name: true, username: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const activeShiftAgg = activeShift
    ? await prisma.order.aggregate({
        where: { shiftId: activeShift.id, status: 'PAID' },
        _sum: { grandTotal: true },
        _count: { _all: true },
      })
    : null;

  const ingStats = ingStatsRows[0] || { total: 0, low_stock: 0, negative_stock: 0 };

  const formattedShift = activeShift
    ? {
        id: activeShift.id,
        cashierName: activeShift.user.name,
        cashierUsername: activeShift.user.username,
        startTime: activeShift.startTime,
        openingFloat: Number(activeShift.openingFloat),
        totalSales: Number(activeShiftAgg?._sum.grandTotal || 0),
        ordersCount: activeShiftAgg?._count._all ?? 0,
      }
    : null;

  const summary = {
    totalRevenue: Number(todayAgg._sum.grandTotal || 0),
    todayTaxCollected: Math.round(Number(todayAgg._sum.taxAmount || 0) * 100) / 100,
    totalCash: Number(todayAgg._sum.amountPaidCash || 0),
    totalCard: Number(todayAgg._sum.amountPaidCard || 0),
    totalDigital: Number(todayAgg._sum.amountPaidDigital || 0),
    todayOrdersCount: todayAgg._count._all,
    lowStockCount: Number(ingStats.low_stock || 0),
    negativeStockCount: Number(ingStats.negative_stock || 0),
    activeCashiersCount,
    totalIngredientsCount: Number(ingStats.total || 0),
    activeShift: formattedShift,
  };

  setCachedAnalytics(summary);

  return res.json(summary);
}

export async function updateStaffUser(req: Request, res: Response) {
  const { id } = req.params;
  const { name, username, role, password } = req.body;

  if (!name || !username || !role) {
    return res.status(400).json({ error: 'Name, username, and role are required' });
  }

  // Prevent admin from demoting themselves from SUPER_ADMIN
  if (req.user!.userId === id && role !== UserRole.SUPER_ADMIN) {
    return res.status(400).json({ error: 'You cannot remove Super Admin role from your own account.' });
  }

  // Check if username is taken by another user
  const existing = await prisma.user.findFirst({
    where: {
      username: username.trim().toLowerCase(),
      NOT: { id },
    },
  });
  if (existing) {
    return res.status(400).json({ error: 'Username is already taken by another employee.' });
  }

  const updateData: any = {
    name: name.trim(),
    username: username.trim().toLowerCase(),
    role: role as UserRole,
  };

  if (password && password.trim()) {
    if (password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters long.' });
    }
    const salt = await bcrypt.genSalt(10);
    updateData.passwordHash = await bcrypt.hash(password, salt);
  }

  const updated = await prisma.user.update({
    where: { id },
    data: updateData,
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });
  invalidateUserAuthCache(id);

  return res.json({ success: true, user: updated });
}

export async function toggleUserStatus(req: Request, res: Response) {
  const { id } = req.params;
  const { isActive } = req.body;

  // Review Focus 1: Prevent admin from deactivating their own account
  if (req.user!.userId === id && isActive === false) {
    return res.status(400).json({ error: 'You cannot deactivate your own account.' });
  }

  const updated = await prisma.user.update({
    where: { id },
    data: { isActive: Boolean(isActive) },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      isActive: true,
    },
  });
  invalidateUserAuthCache(id);

  return res.json({ success: true, user: updated });
}

export async function adjustInventory(req: Request, res: Response) {
  try {
    const parsed = AdjustInventorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid stock adjustment payload' });
    }

    const {
      ingredientId,
      quantityChange,
      type,
      supplierId,
      unitCost,
      reason,
      recordPurchaseBill,
      paidAmount,
      paymentMethod,
      unitLabel,
      unitMultiplier,
    } = parsed.data;
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    if (type === 'RESTOCK_PURCHASE' && quantityChange <= 0) {
      return res.status(400).json({ error: 'Restock quantity must be positive.' });
    }

    if (type === 'WASTAGE_SPOILAGE' && (!reason || !reason.trim())) {
      return res.status(400).json({ error: 'A specific reason is required for wastage or spoilage logging.' });
    }

    if (paidAmount && paidAmount > 0 && !paymentMethod) {
      return res.status(400).json({ error: 'Payment method is required when paid amount is greater than zero.' });
    }

    const delta = type === 'WASTAGE_SPOILAGE' ? -Math.abs(quantityChange) : quantityChange;
    const logType =
      type === 'RESTOCK_PURCHASE' ? 'RESTOCK' : type === 'WASTAGE_SPOILAGE' ? 'WASTAGE' : 'ADJUSTMENT';

    const result = await prisma.$transaction(
      async (tx) => {
        const ingMap = await lockAndFetchActiveIngredients(tx, [ingredientId]);
        const ingredient = ingMap.get(ingredientId)!;

        let supplierRecord: { id: string; name: string; isActive: boolean } | null = null;
        if (supplierId) {
          supplierRecord = await lockActiveSupplier(tx, supplierId);
        }

        const nextCost =
          type === 'RESTOCK_PURCHASE' && unitCost !== null && unitCost !== undefined
            ? RecipeDeductionService.calculateWeightedAverageCost({
                existingStock: Number(ingredient.currentStock),
                existingCost: Number(ingredient.costPerBaseUnit),
                incomingQty: delta,
                incomingCost: unitCost,
              })
            : null;

        let purchaseInvoiceSummary: {
          id: string;
          invoiceNumber: string;
          totalAmount: number;
          paidAmount: number;
          status: string;
        } | null = null;

        if (type === 'RESTOCK_PURCHASE' && supplierRecord && recordPurchaseBill) {
          const now = new Date();
          const mult = unitMultiplier && unitMultiplier > 0 ? unitMultiplier : 1;
          const cleanLabel = unitLabel?.trim() || ingredient.baseUnitSymbol;
          const qtyInUnit = Math.round((Math.abs(delta) / mult) * 10000) / 10000;
          const baseCost = unitCost !== null && unitCost !== undefined ? unitCost : 0;
          const unitCostInUnit = Math.round(baseCost * mult * 10000) / 10000;
          const totalAmount = Math.round(Math.abs(delta) * baseCost * 100) / 100;
          const cleanPaid = Math.round(Math.max(0, paidAmount || 0) * 100) / 100;
          const applied = Math.round(Math.min(cleanPaid, totalAmount) * 100) / 100;
          const invStatus =
            applied >= totalAmount - 0.005 && totalAmount > 0
              ? 'PAID'
              : applied > 0
              ? 'PARTIAL'
              : totalAmount === 0
              ? 'PAID'
              : 'UNPAID';

          const invoiceNumber = await getNextVendorDocNumber(tx, 'PURCHASE_INVOICE', 'PUR');

          let shiftId: string | null = null;
          let cashMovementId: string | null = null;
          if (cleanPaid > 0 && paymentMethod === 'CASH_DRAWER') {
            const drawerRes = await assertAndRecordCashDrawerMovement(tx, {
              userId,
              role: userRole,
              direction: 'OUT',
              amount: cleanPaid,
              reason: `Vendor Pay: ${supplierRecord.name} (#${invoiceNumber})`,
            });
            shiftId = drawerRes.shiftId;
            cashMovementId = drawerRes.cashMovementId;
          }

          const createdInv = await tx.purchaseInvoice.create({
            data: {
              invoiceNumber,
              supplierId: supplierRecord.id,
              invoiceDate: now,
              subtotal: totalAmount,
              discountAmount: 0,
              otherCharges: 0,
              totalAmount,
              paidAmount: applied,
              status: invStatus,
              notes: reason || null,
              createdByUserId: userId,
              items: {
                create: [
                  {
                    ingredientId,
                    quantity: qtyInUnit,
                    unitLabel: cleanLabel,
                    unitMultiplier: mult,
                    baseQuantity: Math.abs(delta),
                    unitCostInput: unitCostInUnit,
                    costPerBaseUnit: baseCost,
                    lineTotal: totalAmount,
                  },
                ],
              },
            },
          });

          const narration = VendorNarrationService.formatPurchase({
            invoiceNumber,
            items: [{ name: ingredient.name, displayQtyUnit: `${qtyInUnit} ${cleanLabel}` }],
            totalAmount,
            paidAmount: 0,
          });

          await appendVendorLedgerEntry(tx, {
            supplierId: supplierRecord.id,
            entryDate: now,
            type: 'PURCHASE',
            refNumber: invoiceNumber,
            narration,
            debit: 0,
            credit: totalAmount,
            purchaseInvoiceId: createdInv.id,
            createdByUserId: userId,
          });

          const payDate = new Date(now.getTime() + 1);
          if (cleanPaid > 0 && paymentMethod) {
            const paymentNumber = await getNextVendorDocNumber(tx, 'VENDOR_PAYMENT', 'PAY');
            const pay = await tx.vendorPayment.create({
              data: {
                paymentNumber,
                supplierId: supplierRecord.id,
                purchaseInvoiceId: createdInv.id,
                shiftId,
                cashMovementId,
                paymentDate: payDate,
                amount: cleanPaid,
                paymentMethod,
                notes: `Against #${invoiceNumber}`,
                createdByUserId: userId,
              },
            });

            const payNarration = VendorNarrationService.formatPayment({
              paymentNumber,
              paymentMethod,
              settledInvoices: [invoiceNumber],
              amount: cleanPaid,
              isAdvance: cleanPaid > totalAmount,
            });

            await appendVendorLedgerEntry(tx, {
              supplierId: supplierRecord.id,
              entryDate: payDate,
              type: 'PAYMENT',
              refNumber: paymentNumber,
              narration: payNarration,
              debit: cleanPaid,
              credit: 0,
              paymentMethod,
              purchaseInvoiceId: createdInv.id,
              vendorPaymentId: pay.id,
              createdByUserId: userId,
            });
          }

          await updateSupplierAccountingStats(tx, {
            supplierId: supplierRecord.id,
            addPurchased: totalAmount,
            addPaid: cleanPaid,
            txDate: cleanPaid > 0 ? payDate : now,
          });

          purchaseInvoiceSummary = {
            id: createdInv.id,
            invoiceNumber: createdInv.invoiceNumber,
            totalAmount,
            paidAmount: applied,
            status: invStatus,
          };
        }

        await batchAdjustIngredientStock(tx, [
          {
            id: ingredientId,
            delta,
            nextCost,
            supId: type === 'RESTOCK_PURCHASE' && supplierId ? supplierId : null,
          },
        ]);

        await tx.stockLog.create({
          data: {
            ingredientId,
            supplierId: supplierId || null,
            userId,
            type: logType,
            quantityDelta: delta,
            unitCost: unitCost ?? null,
            reason: reason || null,
          },
        });

        return {
          newStock: Math.round((Number(ingredient.currentStock) + delta) * 10000) / 10000,
          name: ingredient.name,
          unit: ingredient.baseUnitSymbol,
          purchaseInvoiceSummary,
        };
      },
      { maxWait: 10000, timeout: 15000 }
    );

    invalidateAnalyticsCache();

    return res.json({
      success: true,
      ingredient: {
        id: ingredientId,
        name: result.name,
        newStock: result.newStock,
        unit: result.unit,
        type,
        reason,
      },
      ...(result.purchaseInvoiceSummary ? { purchaseInvoice: result.purchaseInvoiceSummary } : {}),
    });
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    return handleControllerError(res, err, 'Failed to adjust inventory');
  }
}

export async function createIngredient(req: Request, res: Response) {
  const parsed = CreateIngredientSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid raw material payload' });
  }

  const { name, sku, type, baseUnitId, supplierId, currentStock, lowStockThreshold, costPerBaseUnit } = parsed.data;
  const normalizedSku = sku.toUpperCase();
  const userId = req.user!.userId;

  const [unit, existingSku, supplier] = await Promise.all([
    prisma.unit.findUnique({ where: { id: baseUnitId }, select: { id: true, symbol: true } }),
    prisma.ingredient.findUnique({ where: { sku: normalizedSku }, select: { id: true } }),
    supplierId ? prisma.supplier.findUnique({ where: { id: supplierId }, select: { id: true, name: true } }) : null,
  ]);

  if (!unit) {
    return res.status(400).json({ error: 'Invalid measurement unit selected' });
  }
  if (existingSku) {
    return res.status(400).json({ error: `SKU "${normalizedSku}" already exists` });
  }
  if (supplierId && !supplier) {
    return res.status(400).json({ error: 'Selected supplier not found' });
  }

  const created = await prisma.$transaction(async (tx) => {
    const ing = await tx.ingredient.create({
      data: {
        name,
        sku: normalizedSku,
        type,
        baseUnitId,
        supplierId: supplierId || null,
        currentStock,
        lowStockThreshold,
        costPerBaseUnit,
      },
      include: {
        baseUnit: { select: { symbol: true } },
        supplier: { select: { id: true, name: true } },
      },
    });

    if (currentStock > 0) {
      await tx.stockLog.create({
        data: {
          ingredientId: ing.id,
          supplierId: supplierId || null,
          userId,
          type: 'RESTOCK',
          quantityDelta: currentStock,
          unitCost: costPerBaseUnit > 0 ? costPerBaseUnit : null,
          reason: 'Opening stock',
        },
      });
    }

    return ing;
  });

  invalidateAnalyticsCache();

  return res.status(201).json({
    success: true,
    ingredient: {
      id: created.id,
      name: created.name,
      sku: created.sku,
      type: created.type,
      unit: created.baseUnit.symbol,
      supplierId: created.supplierId,
      supplierName: created.supplier?.name || null,
      currentStock: Number(created.currentStock),
      lowStockThreshold: Number(created.lowStockThreshold),
      isLowStock: Number(created.currentStock) <= Number(created.lowStockThreshold),
      isNegative: Number(created.currentStock) < 0,
      costPerUnit: Number(created.costPerBaseUnit),
    },
  });
}

export async function getIngredientLogs(req: Request, res: Response) {
  const { ingredientId } = req.params;
  const logs = await prisma.stockLog.findMany({
    where: { ingredientId },
    orderBy: { createdAt: 'desc' },
    take: 30,
    select: {
      id: true,
      type: true,
      quantityDelta: true,
      unitCost: true,
      reason: true,
      createdAt: true,
      supplier: { select: { name: true } },
      user: { select: { name: true } },
    },
  });

  return res.json({
    logs: logs.map((l) => ({
      id: l.id,
      type: l.type,
      quantityDelta: Number(l.quantityDelta),
      unitCost: l.unitCost !== null ? Number(l.unitCost) : null,
      reason: l.reason,
      supplierName: l.supplier?.name || null,
      userName: l.user.name,
      createdAt: l.createdAt,
    })),
  });
}

export async function getSuppliers(req: Request, res: Response) {
  const suppliers = await prisma.supplier.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      address: true,
      createdAt: true,
      ingredients: {
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          sku: true,
          currentStock: true,
          baseUnit: { select: { symbol: true } },
        },
        orderBy: { name: 'asc' },
      },
      stockLogs: {
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          type: true,
          quantityDelta: true,
          unitCost: true,
          reason: true,
          createdAt: true,
          ingredient: {
            select: {
              name: true,
              baseUnit: { select: { symbol: true } },
            },
          },
          user: { select: { name: true } },
        },
      },
    },
  });

  const formatted = suppliers.map((s) => {
    const purchases = s.stockLogs.map((l) => {
      const qty = Number(l.quantityDelta);
      const cost = l.unitCost !== null ? Number(l.unitCost) : null;
      const totalCost = cost !== null && qty > 0 ? Math.round(qty * cost * 100) / 100 : null;
      return {
        id: l.id,
        type: l.type,
        ingredientName: l.ingredient.name,
        unit: l.ingredient.baseUnit.symbol,
        quantityDelta: qty,
        unitCost: cost,
        totalCost,
        reason: l.reason,
        userName: l.user.name,
        createdAt: l.createdAt,
      };
    });

    const restocks = purchases.filter((p) => p.type === 'RESTOCK');
    const totalSpent = Math.round(
      restocks.reduce((sum, p) => sum + (p.totalCost || 0), 0) * 100
    ) / 100;

    return {
      id: s.id,
      name: s.name,
      phone: s.phone,
      email: s.email,
      address: s.address,
      createdAt: s.createdAt,
      linkedItems: s.ingredients.map((i) => ({
        id: i.id,
        name: i.name,
        sku: i.sku,
        unit: i.baseUnit.symbol,
        currentStock: Number(i.currentStock),
      })),
      purchasesCount: restocks.length,
      totalSpent,
      lastPurchaseAt: restocks[0]?.createdAt || null,
      purchases,
    };
  });

  return res.json({ suppliers: formatted });
}

export async function createSupplier(req: Request, res: Response) {
  try {
    const parsed = CreateSupplierSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid supplier payload' });
    }

    const { name, phone, email, address, openingBalance } = parsed.data;

    const supplier = await prisma.$transaction(async (tx) => {
      const created = await tx.supplier.create({
        data: {
          name,
          phone: phone || null,
          email: email || null,
          address: address || null,
        },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          address: true,
          currentBalance: true,
        },
      });

      if (openingBalance && openingBalance.amount > 0) {
        const entryDate = openingBalance.entryDate ? new Date(openingBalance.entryDate) : new Date();
        const cleanAmt = Math.round(openingBalance.amount * 100) / 100;
        const credit = openingBalance.balanceType === 'PAYABLE' ? cleanAmt : 0;
        const debit = openingBalance.balanceType === 'ADVANCE' ? cleanAmt : 0;
        const narration = VendorNarrationService.formatOpening({
          balanceType: openingBalance.balanceType,
          amount: cleanAmt,
          notes: openingBalance.notes,
        });

        const entry = await appendVendorLedgerEntry(tx, {
          supplierId: created.id,
          entryDate,
          type: 'OPENING',
          refNumber: 'OPEN-BAL',
          narration,
          debit,
          credit,
          idempotencyKey: openingBalance.idempotencyKey || null,
          createdByUserId: req.user!.userId,
        });

        await updateSupplierAccountingStats(tx, { supplierId: created.id, txDate: entryDate });
        return { ...created, currentBalance: entry.currentSupplierBalance };
      }

      return { ...created, currentBalance: Number(created.currentBalance) };
    });

    return res.status(201).json({ success: true, supplier });
  } catch (err) {
    return handleControllerError(res, err, 'Failed to create vendor');
  }
}

export async function getVariantRecipe(req: Request, res: Response) {
  const { variantId } = req.params;
  const recipe = await prisma.recipe.findFirst({
    where: { productVariantId: variantId },
    select: {
      id: true,
      productVariantId: true,
      items: {
        select: {
          id: true,
          ingredientId: true,
          quantityRequired: true,
          ingredient: {
            select: {
              id: true,
              name: true,
              type: true,
              costPerBaseUnit: true,
              baseUnit: { select: { symbol: true } },
            },
          },
        },
      },
    },
  });

  if (!recipe) {
    return res.json({ recipe: null });
  }

  return res.json({
    recipe: {
      id: recipe.id,
      productVariantId: recipe.productVariantId,
      items: recipe.items.map((i) => ({
        id: i.id,
        ingredientId: i.ingredientId,
        quantityRequired: Number(i.quantityRequired),
        ingredientName: i.ingredient.name,
        ingredientType: i.ingredient.type,
        unit: i.ingredient.baseUnit.symbol,
        costPerUnit: Number(i.ingredient.costPerBaseUnit),
      })),
    },
  });
}

export async function upsertVariantRecipe(req: Request, res: Response) {
  const { variantId } = req.params;
  const parsed = UpsertRecipeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid recipe payload' });
  }

  // Merge duplicate ingredientIds cleanly
  const merged = new Map<string, number>();
  for (const item of parsed.data.items) {
    const prev = merged.get(item.ingredientId) || 0;
    merged.set(item.ingredientId, Math.round((prev + item.quantityRequired) * 10000) / 10000);
  }
  const uniqueIngredientIds = Array.from(merged.keys());

  const result = await prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({
      where: { id: variantId },
      select: { id: true },
    });
    if (!variant) {
      return { error: 'Product variant not found', status: 404 as const };
    }

    if (uniqueIngredientIds.length > 0) {
      const foundIngredients = await tx.ingredient.findMany({
        where: { id: { in: uniqueIngredientIds }, isActive: true },
        select: { id: true },
      });
      if (foundIngredients.length !== uniqueIngredientIds.length) {
        return { error: 'One or more selected ingredients do not exist', status: 400 as const };
      }
    }

    const existingRecipe = await tx.recipe.findFirst({
      where: { productVariantId: variantId },
      select: { id: true },
    });

    const recipeId = existingRecipe
      ? existingRecipe.id
      : (await tx.recipe.create({ data: { productVariantId: variantId }, select: { id: true } })).id;

    await tx.recipeItem.deleteMany({ where: { recipeId } });

    if (uniqueIngredientIds.length > 0) {
      await tx.recipeItem.createMany({
        data: uniqueIngredientIds.map((ingredientId) => ({
          recipeId,
          ingredientId,
          quantityRequired: merged.get(ingredientId)!,
        })),
      });
    }

    return { status: 200 as const, recipeId, itemsCount: uniqueIngredientIds.length };
  });

  if ('error' in result) {
    return res.status(result.status).json({ error: result.error });
  }

  menuCache.invalidate();
  return res.json({ success: true, recipeId: result.recipeId, itemsCount: result.itemsCount });
}
