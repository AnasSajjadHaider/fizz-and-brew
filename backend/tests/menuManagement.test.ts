import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('Menu & Category Management API Tests', () => {
  let adminToken: string;
  let cashierToken: string;
  let testCategoryId: string;
  let testProductId: string;

  beforeAll(async () => {
    // 1. Admin login
    const adminRes = await request(app).post('/api/auth/login').send({
      username: 'admin',
      password: 'admin123',
    });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;

    // 2. Cashier login
    const cashierRes = await request(app).post('/api/auth/login').send({
      username: 'cashier',
      password: 'admin123',
    });
    expect(cashierRes.status).toBe(200);
    cashierToken = cashierRes.body.token;
  });

  afterAll(async () => {
    // Cleanup test data
    if (testProductId) {
      await prisma.productVariant.deleteMany({ where: { productId: testProductId } });
      await prisma.product.deleteMany({ where: { id: testProductId } });
    }
    if (testCategoryId) {
      await prisma.category.deleteMany({ where: { id: testCategoryId } });
    }
    await prisma.$disconnect();
  });

  it('blocks non-admin from creating a category (403 Forbidden)', async () => {
    const res = await request(app)
      .post('/api/menu/categories')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ name: 'Unauthorized Category' });
    expect(res.status).toBe(403);
  });

  it('validates category payload with Zod (rejects empty name)', async () => {
    const res = await request(app)
      .post('/api/menu/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: '' });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Invalid');
  });

  it('allows Super Admin to create a new category', async () => {
    const res = await request(app)
      .post('/api/menu/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Fresh Mocktails', sortOrder: 99 });
    expect(res.status).toBe(201);
    expect(res.body.category).toBeDefined();
    expect(res.body.category.name).toBe('Fresh Mocktails');
    testCategoryId = res.body.category.id;
  });

  it('allows Super Admin to update category details', async () => {
    const res = await request(app)
      .put(`/api/menu/categories/${testCategoryId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Signature Mocktails', sortOrder: 10 });
    expect(res.status).toBe(200);
    expect(res.body.category.name).toBe('Signature Mocktails');
  });

  it('validates product payload with Zod (rejects missing or negative variants)', async () => {
    const res = await request(app)
      .post('/api/menu/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        categoryId: testCategoryId,
        name: 'Electric Blue Lemonade',
        variants: [{ name: 'Regular', price: -50 }], // negative price!
      });
    expect(res.status).toBe(400);
  });

  it('creates product with multiple variants atomically in transaction', async () => {
    const res = await request(app)
      .post('/api/menu/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        categoryId: testCategoryId,
        name: 'Electric Blue Lemonade',
        description: 'Zesty citrus with sparkling soda',
        isKitchenItem: true,
        variants: [
          { name: 'Regular', price: 350, isDefault: true },
          { name: 'Large', price: 480, isDefault: false },
        ],
      });
    expect(res.status).toBe(201);
    expect(res.body.product).toBeDefined();
    expect(res.body.product.name).toBe('Electric Blue Lemonade');
    expect(res.body.product.variants).toHaveLength(2);
    testProductId = res.body.product.id;
  });

  it('updates product and its variants atomically', async () => {
    const res = await request(app)
      .put(`/api/menu/products/${testProductId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Electric Blue Lemonade (Special Edition)',
        variants: [
          { name: 'Regular', price: 380, isDefault: true },
          { name: 'Large', price: 520, isDefault: false },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.product.name).toBe('Electric Blue Lemonade (Special Edition)');
    expect(Number(res.body.product.variants[0].price)).toBe(380);
  });

  it('soft-deletes product without breaking database constraints', async () => {
    const res = await request(app)
      .delete(`/api/menu/products/${testProductId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    // Verify it is inactive
    const prodInDb = await prisma.product.findUnique({ where: { id: testProductId } });
    expect(prodInDb?.isActive).toBe(false);
  });

  it('soft-deletes category cleanly', async () => {
    const res = await request(app)
      .delete(`/api/menu/categories/${testCategoryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const catInDb = await prisma.category.findUnique({ where: { id: testCategoryId } });
    expect(catInDb?.isActive).toBe(false);
  });
});

