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

// In-memory telemetry cache for ultra-low latency (< 5ms response on refreshes)
let cachedAnalytics: { data: any; timestamp: number } | null = null;
const CACHE_TTL_MS = 8000; // 8 seconds TTL

export function invalidateAnalyticsCache() {
  cachedAnalytics = null;
}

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
      movements: true,
      orders: {
        where: { status: 'PAID' },
        select: {
          grandTotal: true,
          amountPaidCash: true,
          amountPaidCard: true,
          amountPaidDigital: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  const formatted = shifts.map((s) => {
    const totalCashSales = ShiftAccountingService.extractTotalCashSales(
      s.orders.map((o) => ({
        paymentMethod: 'CASH',
        amountPaidCash: Number(o.amountPaidCash),
      }))
    );
    const totalCardSales = ShiftAccountingService.roundCurrency(
      s.orders.reduce((sum, o) => sum + Number(o.amountPaidCard), 0)
    );
    const totalSales = ShiftAccountingService.roundCurrency(
      s.orders.reduce((sum, o) => sum + Number(o.grandTotal), 0)
    );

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
      totalSales,
      cashIn,
      cashOut,
      expectedCash: s.closingExpectedCash !== null && s.closingExpectedCash !== undefined ? Number(s.closingExpectedCash) : null,
      countedCash: s.closingCountedCash !== null && s.closingCountedCash !== undefined ? Number(s.closingCountedCash) : null,
      variance: s.variance !== null && s.variance !== undefined ? Number(s.variance) : null,
      notes: s.notes,
      movementsCount: s.movements.length,
      ordersCount: s.orders.length,
    };
  });

  return res.json({ shifts: formatted });
}

export async function getAnalyticsSummary(req: Request, res: Response) {
  // Return instantly from memory if cached within TTL
  if (cachedAnalytics && Date.now() - cachedAnalytics.timestamp < CACHE_TTL_MS) {
    return res.json(cachedAnalytics.data);
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  // Parallelize database queries to minimize latency over remote Neon DB
  const [todayOrders, ingredients, activeCashiersCount, activeShift] = await Promise.all([
    prisma.order.findMany({
      where: {
        status: 'PAID',
        createdAt: { gte: startOfDay },
      },
      select: {
        grandTotal: true,
        taxAmount: true,
        amountPaidCash: true,
        amountPaidCard: true,
      },
    }),
    prisma.ingredient.findMany({
      where: { isActive: true },
      select: {
        id: true,
        currentStock: true,
        lowStockThreshold: true,
      },
    }),
    prisma.shift.count({
      where: { status: 'OPEN' },
    }),
    prisma.shift.findFirst({
      where: { status: 'OPEN' },
      include: {
        user: { select: { id: true, name: true, username: true } },
        orders: {
          where: { status: 'PAID' },
          select: { grandTotal: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const totalRevenue = todayOrders.reduce((sum, o) => sum + Number(o.grandTotal), 0);
  const todayTaxCollected = todayOrders.reduce((sum, o) => sum + Number(o.taxAmount || 0), 0);
  const totalCash = todayOrders.reduce((sum, o) => sum + Number(o.amountPaidCash), 0);
  const totalCard = todayOrders.reduce((sum, o) => sum + Number(o.amountPaidCard), 0);

  let lowStockCount = 0;
  let negativeStockCount = 0;

  for (const ing of ingredients) {
    const cur = Number(ing.currentStock);
    const thr = Number(ing.lowStockThreshold);
    if (cur < 0) {
      negativeStockCount++;
      lowStockCount++;
    } else if (cur <= thr) {
      lowStockCount++;
    }
  }

  const formattedShift = activeShift
    ? {
        id: activeShift.id,
        cashierName: activeShift.user.name,
        cashierUsername: activeShift.user.username,
        startTime: activeShift.startTime,
        openingFloat: Number(activeShift.openingFloat),
        totalSales: activeShift.orders.reduce((sum, o) => sum + Number(o.grandTotal), 0),
        ordersCount: activeShift.orders.length,
      }
    : null;

  const summary = {
    totalRevenue,
    todayTaxCollected: Math.round(todayTaxCollected * 100) / 100,
    totalCash,
    totalCard,
    todayOrdersCount: todayOrders.length,
    lowStockCount,
    negativeStockCount,
    activeCashiersCount,
    totalIngredientsCount: ingredients.length,
    activeShift: formattedShift,
  };

  cachedAnalytics = { data: summary, timestamp: Date.now() };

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

  return res.json({ success: true, user: updated });
}

export async function adjustInventory(req: Request, res: Response) {
  const parsed = AdjustInventorySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid stock adjustment payload' });
  }

  const { ingredientId, quantityChange, type, supplierId, unitCost, reason } = parsed.data;
  const userId = req.user!.userId;

  if (type === 'WASTAGE_SPOILAGE' && (!reason || !reason.trim())) {
    return res.status(400).json({ error: 'A specific reason is required for wastage or spoilage logging.' });
  }

  const delta = type === 'WASTAGE_SPOILAGE' ? -Math.abs(quantityChange) : quantityChange;
  const logType =
    type === 'RESTOCK_PURCHASE' ? 'RESTOCK' : type === 'WASTAGE_SPOILAGE' ? 'WASTAGE' : 'ADJUSTMENT';

  const result = await prisma.$transaction(async (tx) => {
    const ingredient = await tx.ingredient.findUnique({
      where: { id: ingredientId },
      select: { id: true, name: true, currentStock: true, costPerBaseUnit: true },
    });
    if (!ingredient) {
      return { error: 'Ingredient not found', status: 404 as const };
    }

    if (supplierId) {
      const sup = await tx.supplier.findUnique({ where: { id: supplierId }, select: { id: true } });
      if (!sup) {
        return { error: 'Selected supplier not found', status: 400 as const };
      }
    }

    const nextCost =
      type === 'RESTOCK_PURCHASE' && unitCost !== null && unitCost !== undefined
        ? RecipeDeductionService.calculateWeightedAverageCost({
            existingStock: Number(ingredient.currentStock),
            existingCost: Number(ingredient.costPerBaseUnit),
            incomingQty: delta,
            incomingCost: unitCost,
          })
        : undefined;

    const updated = await tx.ingredient.update({
      where: { id: ingredientId },
      data: {
        currentStock: { increment: delta },
        ...(nextCost !== undefined ? { costPerBaseUnit: nextCost } : {}),
        ...(type === 'RESTOCK_PURCHASE' && supplierId ? { supplierId } : {}),
      },
      include: { baseUnit: { select: { symbol: true } } },
    });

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

    return { status: 200 as const, updated };
  });

  if ('error' in result) {
    return res.status(result.status).json({ error: result.error });
  }

  invalidateAnalyticsCache();

  return res.json({
    success: true,
    ingredient: {
      id: result.updated.id,
      name: result.updated.name,
      newStock: Number(result.updated.currentStock),
      unit: result.updated.baseUnit.symbol,
      type,
      reason,
    },
  });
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
  const parsed = CreateSupplierSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid supplier payload' });
  }

  const supplier = await prisma.supplier.create({
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      address: parsed.data.address || null,
    },
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      address: true,
    },
  });

  return res.status(201).json({ success: true, supplier });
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

  return res.json({ success: true, recipeId: result.recipeId, itemsCount: result.itemsCount });
}
