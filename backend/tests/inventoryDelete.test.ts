import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('DELETE /api/admin/inventory/ingredients/:id', () => {
  let adminToken = '';
  let unitId = '';
  const createdIds: string[] = [];
  const testSku = `TEST-DEL-${Date.now()}`;

  beforeAll(async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      username: 'admin',
      password: 'admin123',
    });
    expect(loginRes.status).toBe(200);
    adminToken = loginRes.body.token;

    const unit = await prisma.unit.findFirst({ select: { id: true } });
    expect(unit).toBeDefined();
    unitId = unit!.id;
  });

  afterAll(async () => {
    if (createdIds.length > 0) {
      await prisma.stockLog.deleteMany({ where: { ingredientId: { in: createdIds } } });
      await prisma.ingredient.deleteMany({ where: { id: { in: createdIds } } });
    }
  });

  it('rejects delete with invalid admin password (403)', async () => {
    const milk = await prisma.ingredient.findFirst({ where: { isActive: true } });
    expect(milk).toBeDefined();

    const res = await request(app)
      .delete(`/api/admin/inventory/ingredients/${milk!.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminPassword: 'wrong-password' });

    expect(res.status).toBe(403);
  });

  it('auto-unlinks from recipes and modifiers on delete while preserving stock/accounting logs', async () => {
    const uniqueSuffix = Date.now();
    const createRes = await request(app)
      .post('/api/admin/inventory/ingredients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Linked Delete Item ${uniqueSuffix}`,
        sku: `TEST-LINKED-${uniqueSuffix}`,
        type: 'RAW_MATERIAL',
        baseUnitId: unitId,
        currentStock: 50,
        lowStockThreshold: 5,
        costPerBaseUnit: 12,
      });
    expect(createRes.status).toBe(201);
    const ingId = createRes.body.ingredient.id;
    createdIds.push(ingId);

    // Find an existing recipe and create a temporary modifier group/modifier linked to this ingredient
    const existingRecipe = await prisma.recipe.findFirst({ select: { id: true } });
    expect(existingRecipe).toBeDefined();

    const recipeItem = await prisma.recipeItem.create({
      data: {
        recipeId: existingRecipe!.id,
        ingredientId: ingId,
        quantityRequired: 10,
      },
    });

    const modGroup = await prisma.modifierGroup.create({
      data: {
        name: `Test Mod Group ${uniqueSuffix}`,
        modifiers: {
          create: {
            name: `Test Mod ${uniqueSuffix}`,
            extraPrice: 50,
            ingredientId: ingId,
            ingredientQuantity: 5,
          },
        },
      },
      include: { modifiers: true },
    });
    const modId = modGroup.modifiers[0].id;

    try {
      const res = await request(app)
        .delete(`/api/admin/inventory/ingredients/${ingId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ adminPassword: 'admin123' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.removedFromRecipes).toBe(1);
      expect(res.body.unlinkedFromModifiers).toBe(1);

      // RecipeItem should be removed
      const remainingRecipeItem = await prisma.recipeItem.findUnique({ where: { id: recipeItem.id } });
      expect(remainingRecipeItem).toBeNull();

      // Modifier should still exist, with ingredientId & ingredientQuantity cleared
      const updatedMod = await prisma.modifier.findUnique({ where: { id: modId } });
      expect(updatedMod).not.toBeNull();
      expect(updatedMod!.ingredientId).toBeNull();
      expect(updatedMod!.ingredientQuantity).toBeNull();

      // Historical StockLog created on initial stock should still be preserved
      const logs = await prisma.stockLog.findMany({ where: { ingredientId: ingId } });
      expect(logs.length).toBeGreaterThan(0);

      // Ingredient should be soft-deleted
      const archivedIng = await prisma.ingredient.findUnique({ where: { id: ingId } });
      expect(archivedIng).not.toBeNull();
      expect(archivedIng!.isActive).toBe(false);
    } finally {
      await prisma.recipeItem.deleteMany({ where: { id: recipeItem.id } });
      await prisma.modifierGroup.deleteMany({ where: { id: modGroup.id } });
    }
  });

  it('atomically soft-deletes an unlinked ingredient, hides it from inventory, and frees its SKU', async () => {
    const createRes = await request(app)
      .post('/api/admin/inventory/ingredients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Temp Delete Item',
        sku: testSku,
        type: 'RAW_MATERIAL',
        baseUnitId: unitId,
        currentStock: 0,
        lowStockThreshold: 5,
        costPerBaseUnit: 10,
      });
    expect(createRes.status).toBe(201);
    const firstId = createRes.body.ingredient.id;
    createdIds.push(firstId);

    const delRes = await request(app)
      .delete(`/api/admin/inventory/ingredients/${firstId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminPassword: 'admin123' });
    expect(delRes.status).toBe(200);
    expect(delRes.body.success).toBe(true);

    const invRes = await request(app)
      .get('/api/inventory')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invRes.status).toBe(200);
    expect(invRes.body.ingredients.some((i: any) => i.id === firstId)).toBe(false);

    // Verify SKU can be reused immediately
    const recreateRes = await request(app)
      .post('/api/admin/inventory/ingredients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Temp Reused SKU Item',
        sku: testSku,
        type: 'RAW_MATERIAL',
        baseUnitId: unitId,
        currentStock: 0,
        lowStockThreshold: 5,
        costPerBaseUnit: 10,
      });
    expect(recreateRes.status).toBe(201);
    createdIds.push(recreateRes.body.ingredient.id);
  });
});

