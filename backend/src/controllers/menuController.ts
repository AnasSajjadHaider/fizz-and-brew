import { Request, Response } from 'express';
import { prisma } from '../db/prisma.js';
import { ToggleAvailabilitySchema } from '@fizz-and-brew/shared';

export async function getMenu(req: Request, res: Response) {
  try {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      include: {
        products: {
          where: { isActive: true },
          include: {
            variants: {
              where: { isActive: true },
            },
            modifierGroups: {
              include: {
                modifierGroup: {
                  include: {
                    modifiers: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });

    return res.json({ categories });
  } catch (err: any) {
    console.error('Error in getMenu:', err);
    return res.status(500).json({ error: 'Failed to fetch menu', details: err.message });
  }
}

export async function toggleAvailability(req: Request, res: Response) {
  try {
    const parsed = ToggleAvailabilitySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
    }

    const { targetType, targetId, isAvailable } = parsed.data;

    if (targetType === 'PRODUCT') {
      const updated = await prisma.product.update({
        where: { id: targetId },
        data: { isAvailable },
      });
      return res.json({ success: true, product: updated });
    } else {
      const updated = await prisma.productVariant.update({
        where: { id: targetId },
        data: { isAvailable },
      });
      return res.json({ success: true, variant: updated });
    }
  } catch (err: any) {
    console.error('Error in toggleAvailability:', err);
    return res.status(500).json({ error: 'Failed to toggle availability', details: err.message });
  }
}

export async function getInventoryStatus(req: Request, res: Response) {
  try {
    const ingredients = await prisma.ingredient.findMany({
      include: { baseUnit: true },
      orderBy: { name: 'asc' },
    });

    const formatted = ingredients.map((ing) => {
      const current = Number(ing.currentStock);
      const threshold = Number(ing.lowStockThreshold);
      return {
        id: ing.id,
        name: ing.name,
        sku: ing.sku,
        unit: ing.baseUnit.symbol,
        currentStock: current,
        lowStockThreshold: threshold,
        isLowStock: current <= threshold,
        isNegative: current < 0,
        costPerUnit: Number(ing.costPerBaseUnit),
      };
    });

    return res.json({ ingredients: formatted });
  } catch (err: any) {
    console.error('Error in getInventoryStatus:', err);
    return res.status(500).json({ error: 'Failed to fetch inventory status', details: err.message });
  }
}

