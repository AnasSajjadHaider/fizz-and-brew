import { Request, Response } from 'express';
import { z } from 'zod';
import fs from 'fs';
import path from 'path';
import { prisma } from '../db/prisma.js';
import {
  ToggleAvailabilitySchema,
  CreateCategorySchema,
  UpdateCategorySchema,
  CreateProductSchema,
  UpdateProductSchema,
  VariantInputSchema,
} from '@fizz-and-brew/shared';
import { menuCache } from '../services/analyticsCache.js';
import {
  isCloudinaryConfigured,
  uploadImageToCloudinary,
  deleteImageFromCloudinary,
} from '../services/cloudinaryService.js';

const WebsiteVariantInputSchema = VariantInputSchema.extend({
  websitePrice: z.number().positive('Website price must be greater than zero').nullable().optional(),
});

const CreateProductWithWebsiteSchema = CreateProductSchema.extend({
  showOnWebsite: z.boolean().optional(),
  variants: z.array(WebsiteVariantInputSchema).min(1, 'At least one variant/price is required'),
});

const UpdateProductWithWebsiteSchema = UpdateProductSchema.extend({
  showOnWebsite: z.boolean().optional(),
  variants: z.array(WebsiteVariantInputSchema).optional(),
});

const uploadDir = path.resolve(process.cwd(), 'backend/uploads/products');

function safeUnlink(relativeUrl?: string | null) {
  if (!relativeUrl || !relativeUrl.startsWith('/uploads/products/')) return;
  try {
    const filename = path.basename(relativeUrl);
    const fullPath = path.join(uploadDir, filename);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch (err) {
    console.warn('Failed to delete old image file from disk:', err);
  }
}

export async function getMenu(req: Request, res: Response) {
  try {
    if (req.query.channel === 'website') {
      const categories = await prisma.category.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          sortOrder: true,
          isTaxable: true,
          bannerImageUrl: true,
          products: {
            where: { isActive: true, showOnWebsite: true },
            select: {
              id: true,
              categoryId: true,
              name: true,
              description: true,
              imageUrl: true,
              websiteImageUrl: true,
              isKitchenItem: true,
              isAvailable: true,
              variants: {
                where: { isActive: true },
                select: {
                  id: true,
                  productId: true,
                  name: true,
                  price: true,
                  websitePrice: true,
                  isDefault: true,
                  isAvailable: true,
                },
              },
              modifierGroups: {
                where: { modifierGroup: { isActive: true } },
                select: {
                  modifierGroup: {
                    select: {
                      id: true,
                      name: true,
                      isRequired: true,
                      minSelection: true,
                      maxSelection: true,
                      modifiers: {
                        where: { isActive: true },
                        select: {
                          id: true,
                          modifierGroupId: true,
                          name: true,
                          extraPrice: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { sortOrder: 'asc' },
      });

      const websiteCategories = categories
        .map((cat) => ({
          ...cat,
          products: cat.products.map((prod) => ({
            ...prod,
            imageUrl: prod.websiteImageUrl ?? prod.imageUrl,
            variants: prod.variants.map((v) => ({
              id: v.id,
              productId: v.productId,
              name: v.name,
              price: Number(v.websitePrice ?? v.price),
              isDefault: v.isDefault,
              isAvailable: v.isAvailable,
            })),
          })),
        }))
        .filter((cat) => cat.products.length > 0);

      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      return res.json({ categories: websiteCategories });
    }

    const cached = menuCache.get();
    if (cached) {
      return res.json({ categories: cached });
    }

    const categories = await prisma.category.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        sortOrder: true,
        isTaxable: true,
        bannerImageUrl: true,
        products: {
          where: { isActive: true },
          select: {
            id: true,
            categoryId: true,
            name: true,
            description: true,
            imageUrl: true,
            websiteImageUrl: true,
            isKitchenItem: true,
            isAvailable: true,
            showOnWebsite: true,
            variants: {
              where: { isActive: true },
              select: {
                id: true,
                productId: true,
                name: true,
                price: true,
                websitePrice: true,
                costPrice: true,
                isDefault: true,
                isAvailable: true,
                recipes: {
                  select: {
                    id: true,
                    _count: { select: { items: true } },
                  },
                },
              },
            },
            modifierGroups: {
              where: { modifierGroup: { isActive: true } },
              select: {
                modifierGroup: {
                  select: {
                    id: true,
                    name: true,
                    isRequired: true,
                    minSelection: true,
                    maxSelection: true,
                    modifiers: {
                      where: { isActive: true },
                      select: {
                        id: true,
                        modifierGroupId: true,
                        name: true,
                        extraPrice: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });

    menuCache.set(categories);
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
      menuCache.invalidate();
      return res.json({ success: true, product: updated });
    } else {
      const updated = await prisma.productVariant.update({
        where: { id: targetId },
        data: { isAvailable },
      });
      menuCache.invalidate();
      return res.json({ success: true, variant: updated });
    }
  } catch (err: any) {
    console.error('Error in toggleAvailability:', err);
    return res.status(500).json({ error: 'Failed to toggle availability', details: err.message });
  }
}

let cachedUnits: { data: Array<{ id: string; name: string; symbol: string }>; ts: number } | null = null;
const UNITS_TTL_MS = 5 * 60 * 1000;

export async function getInventoryStatus(req: Request, res: Response) {
  try {
    const unitsPromise =
      cachedUnits && Date.now() - cachedUnits.ts < UNITS_TTL_MS
        ? Promise.resolve(cachedUnits.data)
        : prisma.unit
          .findMany({
            select: { id: true, name: true, symbol: true },
            orderBy: { name: 'asc' },
          })
          .then((rows) => {
            cachedUnits = { data: rows, ts: Date.now() };
            return rows;
          });

    const [ingredients, units, suppliers] = await Promise.all([
      prisma.ingredient.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          sku: true,
          type: true,
          supplierId: true,
          currentStock: true,
          lowStockThreshold: true,
          costPerBaseUnit: true,
          baseUnit: { select: { symbol: true } },
          supplier: { select: { name: true } },
        },
        orderBy: { name: 'asc' },
      }),
      unitsPromise,
      prisma.supplier.findMany({
        where: { isActive: true },
        select: { id: true, name: true, phone: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const formatted = ingredients.map((ing) => {
      const current = Number(ing.currentStock);
      const threshold = Number(ing.lowStockThreshold);
      return {
        id: ing.id,
        name: ing.name,
        sku: ing.sku,
        type: ing.type,
        unit: ing.baseUnit.symbol,
        supplierId: ing.supplierId,
        supplierName: ing.supplier?.name || null,
        currentStock: current,
        lowStockThreshold: threshold,
        isLowStock: current <= threshold,
        isNegative: current < 0,
        costPerUnit: Number(ing.costPerBaseUnit),
      };
    });

    return res.json({ ingredients: formatted, units, suppliers });
  } catch (err: any) {
    console.error('Error in getInventoryStatus:', err);
    return res.status(500).json({ error: 'Failed to fetch inventory status', details: err.message });
  }
}

export async function uploadProductImage(req: Request, res: Response) {
  try {
    const { id } = req.params;
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded' });
    }

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Delete previous physical file / Cloudinary asset to avoid waste
    safeUnlink(product.imageUrl);
    await deleteImageFromCloudinary(product.imageUrl);

    // Prefer Cloudinary when configured; otherwise fall back to Base64 (serverless) or local disk
    const imageUrl =
      isCloudinaryConfigured() && req.file.buffer
        ? await uploadImageToCloudinary(req.file.buffer, req.file.mimetype)
        : req.file.buffer
          ? `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`
          : `/uploads/products/${req.file.filename}`;
    const updated = await prisma.product.update({
      where: { id },
      data: { imageUrl },
    });
    menuCache.invalidate();

    return res.json({ success: true, product: updated });
  } catch (err: any) {
    console.error('Error in uploadProductImage:', err);
    return res.status(500).json({ error: 'Failed to upload product image', details: err.message });
  }
}

export async function removeProductImage(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Delete previous physical file from disk
    safeUnlink(product.imageUrl);
    await deleteImageFromCloudinary(product.imageUrl);

    const updated = await prisma.product.update({
      where: { id },
      data: { imageUrl: null },
    });
    menuCache.invalidate();

    return res.json({ success: true, product: updated });
  } catch (err: any) {
    console.error('Error in removeProductImage:', err);
    return res.status(500).json({ error: 'Failed to remove product image', details: err.message });
  }
}

// --- Menu & Category Management CRUD (Super Admin) ---

export async function createCategory(req: Request, res: Response) {
  try {
    const parsed = CreateCategorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
    }
    const { name, sortOrder, isTaxable } = parsed.data;

    let finalSortOrder = sortOrder;
    if (finalSortOrder === undefined) {
      const maxSort = await prisma.category.findFirst({
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });
      finalSortOrder = (maxSort?.sortOrder ?? 0) + 1;
    }

    const category = await prisma.category.create({
      data: {
        name,
        sortOrder: finalSortOrder,
        isTaxable: isTaxable ?? true,
        isActive: true,
      },
    });
    menuCache.invalidate();

    return res.status(201).json({ success: true, category });
  } catch (err: any) {
    console.error('Error in createCategory:', err);
    return res.status(500).json({ error: 'Failed to create category', details: err.message });
  }
}

export async function updateCategory(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const parsed = UpdateCategorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
    }

    const category = await prisma.category.update({
      where: { id },
      data: parsed.data,
    });
    menuCache.invalidate();

    return res.json({ success: true, category });
  } catch (err: any) {
    console.error('Error in updateCategory:', err);
    return res.status(500).json({ error: 'Failed to update category', details: err.message });
  }
}

export async function deleteCategory(req: Request, res: Response) {
  try {
    const { id } = req.params;
    // Soft delete category and its products atomically to protect past orders
    await prisma.$transaction([
      prisma.category.update({
        where: { id },
        data: { isActive: false },
      }),
      prisma.product.updateMany({
        where: { categoryId: id },
        data: { isActive: false },
      }),
    ]);
    menuCache.invalidate();

    return res.json({ success: true, message: 'Category deleted successfully' });
  } catch (err: any) {
    console.error('Error in deleteCategory:', err);
    return res.status(500).json({ error: 'Failed to delete category', details: err.message });
  }
}

export async function createProduct(req: Request, res: Response) {
  try {
    const parsed = CreateProductWithWebsiteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
    }

    const { categoryId, name, description, isKitchenItem, isAvailable, showOnWebsite, variants } = parsed.data;

    // Atomic transaction for Product + Variants
    const product = await prisma.$transaction(async (tx) => {
      const newProduct = await tx.product.create({
        data: {
          categoryId,
          name,
          description: description || null,
          isKitchenItem: isKitchenItem ?? true,
          isAvailable: isAvailable ?? true,
          showOnWebsite: showOnWebsite ?? true,
          isActive: true,
        },
      });

      const createdVariants = [];
      for (let i = 0; i < variants.length; i++) {
        const v = variants[i];
        const newVar = await tx.productVariant.create({
          data: {
            productId: newProduct.id,
            name: v.name,
            price: v.price,
            ...(v.websitePrice !== undefined && { websitePrice: v.websitePrice }),
            costPrice: v.costPrice ?? 0,
            isDefault: v.isDefault ?? i === 0,
            isAvailable: v.isAvailable ?? true,
            isActive: true,
          },
        });
        createdVariants.push(newVar);
      }

      return {
        ...newProduct,
        variants: createdVariants,
      };
    });
    menuCache.invalidate();

    return res.status(201).json({ success: true, product });
  } catch (err: any) {
    console.error('Error in createProduct:', err);
    return res.status(500).json({ error: 'Failed to create product', details: err.message });
  }
}

export async function updateProduct(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const parsed = UpdateProductWithWebsiteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
    }

    const { categoryId, name, description, isKitchenItem, isAvailable, showOnWebsite, isActive, variants } = parsed.data;

    const product = await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id },
        data: {
          ...(categoryId && { categoryId }),
          ...(name && { name }),
          ...(description !== undefined && { description }),
          ...(isKitchenItem !== undefined && { isKitchenItem }),
          ...(isAvailable !== undefined && { isAvailable }),
          ...(showOnWebsite !== undefined && { showOnWebsite }),
          ...(isActive !== undefined && { isActive }),
        },
      });

      if (variants && variants.length > 0) {
        for (let i = 0; i < variants.length; i++) {
          const v = variants[i];
          if (v.id) {
            await tx.productVariant.update({
              where: { id: v.id },
              data: {
                name: v.name,
                price: v.price,
                ...(v.websitePrice !== undefined && { websitePrice: v.websitePrice }),
                costPrice: v.costPrice ?? 0,
                isDefault: v.isDefault ?? i === 0,
                isAvailable: v.isAvailable ?? true,
              },
            });
          } else {
            const existingVar = await tx.productVariant.findFirst({
              where: { productId: id, name: v.name, isActive: true },
            });
            if (existingVar) {
              await tx.productVariant.update({
                where: { id: existingVar.id },
                data: {
                  price: v.price,
                  ...(v.websitePrice !== undefined && { websitePrice: v.websitePrice }),
                  costPrice: v.costPrice ?? 0,
                  isDefault: v.isDefault ?? i === 0,
                  isAvailable: v.isAvailable ?? true,
                },
              });
            } else {
              await tx.productVariant.create({
                data: {
                  productId: id,
                  name: v.name,
                  price: v.price,
                  ...(v.websitePrice !== undefined && { websitePrice: v.websitePrice }),
                  costPrice: v.costPrice ?? 0,
                  isDefault: v.isDefault ?? i === 0,
                  isAvailable: v.isAvailable ?? true,
                  isActive: true,
                },
              });
            }
          }
        }
      }

      const refreshed = await tx.product.findUnique({
        where: { id },
        include: {
          variants: { where: { isActive: true } },
          category: true,
        },
      });

      return refreshed;
    });
    menuCache.invalidate();

    return res.json({ success: true, product });
  } catch (err: any) {
    console.error('Error in updateProduct:', err);
    return res.status(500).json({ error: 'Failed to update product', details: err.message });
  }
}

export async function deleteProduct(req: Request, res: Response) {
  try {
    const { id } = req.params;
    // Soft delete to protect past orders and financial auditing
    await prisma.$transaction([
      prisma.product.update({
        where: { id },
        data: { isActive: false },
      }),
      prisma.productVariant.updateMany({
        where: { productId: id },
        data: { isActive: false },
      }),
    ]);
    menuCache.invalidate();

    return res.json({ success: true, message: 'Product deleted successfully' });
  } catch (err: any) {
    console.error('Error in deleteProduct:', err);
    return res.status(500).json({ error: 'Failed to delete product', details: err.message });
  }
}

// --- MODIFIER GROUPS & MODIFIERS (ADD-ONS & TOPPINGS) ---

const modifierGroupSchema = z.object({
  name: z.string().min(1).max(80),
  isRequired: z.boolean().optional().default(false),
  minSelection: z.number().int().min(0).optional().default(0),
  maxSelection: z.number().int().min(1).optional().default(5),
});

const modifierSchema = z.object({
  name: z.string().min(1).max(80),
  extraPrice: z.number().min(0),
  ingredientId: z.string().uuid().nullable().optional(),
  ingredientQuantity: z.number().positive().nullable().optional(),
});

export async function getModifierGroups(_req: Request, res: Response) {
  try {
    const groups = await prisma.modifierGroup.findMany({
      where: { isActive: true },
      include: {
        modifiers: {
          where: { isActive: true },
          include: {
            ingredient: {
              select: {
                id: true,
                name: true,
                baseUnit: { select: { symbol: true } },
              },
            },
          },
          orderBy: { name: 'asc' },
        },
        products: {
          select: {
            product: { select: { id: true, categoryId: true } },
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    const formatted = groups.map((g) => {
      const categoryIds = Array.from(new Set(g.products.map((p) => p.product.categoryId)));
      return {
        id: g.id,
        name: g.name,
        isRequired: g.isRequired,
        minSelection: g.minSelection,
        maxSelection: g.maxSelection,
        categoryIds,
        modifiers: g.modifiers.map((m) => ({
          id: m.id,
          modifierGroupId: m.modifierGroupId,
          name: m.name,
          extraPrice: Number(m.extraPrice),
          ingredientId: m.ingredientId,
          ingredientQuantity: m.ingredientQuantity ? Number(m.ingredientQuantity) : null,
          ingredient: m.ingredient
            ? {
              id: m.ingredient.id,
              name: m.ingredient.name,
              unitSymbol: m.ingredient.baseUnit.symbol,
            }
            : null,
        })),
      };
    });

    return res.json({ modifierGroups: formatted });
  } catch (err: any) {
    console.error('Error in getModifierGroups:', err);
    return res.status(500).json({ error: 'Failed to fetch modifier groups' });
  }
}

export async function createModifierGroup(req: Request, res: Response) {
  try {
    const parsed = modifierGroupSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
    }
    const group = await prisma.modifierGroup.create({ data: parsed.data });
    menuCache.invalidate();
    return res.status(201).json({ modifierGroup: group });
  } catch (err: any) {
    console.error('Error in createModifierGroup:', err);
    return res.status(500).json({ error: 'Failed to create modifier group' });
  }
}

export async function updateModifierGroup(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const parsed = modifierGroupSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
    }
    const group = await prisma.modifierGroup.update({ where: { id }, data: parsed.data });
    menuCache.invalidate();
    return res.json({ modifierGroup: group });
  } catch (err: any) {
    console.error('Error in updateModifierGroup:', err);
    return res.status(500).json({ error: 'Failed to update modifier group' });
  }
}

export async function deleteModifierGroup(req: Request, res: Response) {
  try {
    const { id } = req.params;
    await prisma.$transaction(async (tx) => {
      await tx.productModifierGroup.deleteMany({ where: { modifierGroupId: id } });
      const usedInOrders = await tx.orderItemModifier.count({
        where: { modifier: { modifierGroupId: id } },
      });
      if (usedInOrders === 0) {
        await tx.modifierGroup.delete({ where: { id } });
      } else {
        await tx.modifierGroup.update({ where: { id }, data: { isActive: false } });
        await tx.modifier.updateMany({ where: { modifierGroupId: id }, data: { isActive: false } });
      }
    });
    menuCache.invalidate();
    return res.json({ success: true });
  } catch (err: any) {
    console.error('Error in deleteModifierGroup:', err);
    return res.status(500).json({ error: 'Failed to delete modifier group' });
  }
}

export async function createModifier(req: Request, res: Response) {
  try {
    const { id: modifierGroupId } = req.params;
    const parsed = modifierSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
    }
    const modifier = await prisma.modifier.create({
      data: {
        modifierGroupId,
        name: parsed.data.name,
        extraPrice: parsed.data.extraPrice,
        ingredientId: parsed.data.ingredientId ?? null,
        ingredientQuantity: parsed.data.ingredientQuantity ?? null,
      },
    });
    menuCache.invalidate();
    return res.status(201).json({ modifier });
  } catch (err: any) {
    console.error('Error in createModifier:', err);
    return res.status(500).json({ error: 'Failed to create modifier' });
  }
}

export async function updateModifier(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const parsed = modifierSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
    }
    const modifier = await prisma.modifier.update({
      where: { id },
      data: parsed.data,
    });
    menuCache.invalidate();
    return res.json({ modifier });
  } catch (err: any) {
    console.error('Error in updateModifier:', err);
    return res.status(500).json({ error: 'Failed to update modifier' });
  }
}

export async function deleteModifier(req: Request, res: Response) {
  try {
    const { id } = req.params;
    await prisma.$transaction(async (tx) => {
      const usedInOrders = await tx.orderItemModifier.count({ where: { modifierId: id } });
      if (usedInOrders === 0) {
        await tx.modifier.delete({ where: { id } });
      } else {
        await tx.modifier.update({ where: { id }, data: { isActive: false } });
      }
    });
    menuCache.invalidate();
    return res.json({ success: true });
  } catch (err: any) {
    console.error('Error in deleteModifier:', err);
    return res.status(500).json({ error: 'Failed to delete modifier' });
  }
}

export async function assignModifierGroupToCategories(req: Request, res: Response) {
  try {
    const { id: modifierGroupId } = req.params;
    const schema = z.object({ categoryIds: z.array(z.string().uuid()) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
    }

    const products = await prisma.product.findMany({
      where: { categoryId: { in: parsed.data.categoryIds }, isActive: true },
      select: { id: true },
    });

    await prisma.$transaction(async (tx) => {
      await tx.productModifierGroup.deleteMany({ where: { modifierGroupId } });
      if (products.length > 0) {
        await tx.productModifierGroup.createMany({
          data: products.map((p) => ({ productId: p.id, modifierGroupId })),
          skipDuplicates: true,
        });
      }
    });

    menuCache.invalidate();
    return res.json({ success: true, assignedProductCount: products.length });
  } catch (err: any) {
    console.error('Error in assignModifierGroupToCategories:', err);
    return res.status(500).json({ error: 'Failed to assign modifier group' });
  }
}



