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

  it('blocks delete (409) when ingredient is used in an active recipe', async () => {
    const activeRecipeIng = await prisma.recipeItem.findFirst({
      where: {
        recipe: { productVariant: { isActive: true, product: { isActive: true } } },
        ingredient: { isActive: true },
      },
      select: { ingredientId: true },
    });
    if (!activeRecipeIng) return;

    const res = await request(app)
      .delete(`/api/admin/inventory/ingredients/${activeRecipeIng.ingredientId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminPassword: 'admin123' });

    expect(res.status).toBe(409);
    expect(res.body.error).toContain('Cannot delete');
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

