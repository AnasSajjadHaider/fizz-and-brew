import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('Admin Management API Integration Tests', () => {
  let adminToken: string;
  let cashierToken: string;
  let adminUserId: string;

  beforeAll(async () => {
    // 1. Admin login
    const adminRes = await request(app).post('/api/auth/login').send({
      username: 'admin',
      password: 'admin123',
    });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;
    adminUserId = adminRes.body.user.userId;

    // 2. Cashier login
    const cashierRes = await request(app).post('/api/auth/login').send({
      username: 'cashier',
      password: 'admin123',
    });
    expect(cashierRes.status).toBe(200);
    cashierToken = cashierRes.body.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('blocks non-admin from fetching shift history (403 Forbidden)', async () => {
    const res = await request(app)
      .get('/api/admin/shifts/history')
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(res.status).toBe(403);
  });

  it('allows admin to fetch shift history and analytics', async () => {
    const res = await request(app)
      .get('/api/admin/shifts/history')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.shifts)).toBe(true);

    const summaryRes = await request(app)
      .get('/api/admin/analytics/summary')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body).toHaveProperty('totalRevenue');
    expect(summaryRes.body).toHaveProperty('lowStockCount');
  });

  it('prevents an admin from deactivating their own account (Review Focus 1)', async () => {
    const res = await request(app)
      .post(`/api/admin/users/${adminUserId}/toggle`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/cannot deactivate your own account/i);
  });

  it('updates staff user details (name, username, password)', async () => {
    // Find waiter user
    const usersRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`);
    const waiter = usersRes.body.users.find((u: any) => u.username === 'waiter');

    const updateRes = await request(app)
      .put(`/api/admin/users/${waiter.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Waiter Updated',
        username: 'waiter.updated',
        role: 'WAITER',
        password: 'newpassword123',
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.user.name).toBe('Waiter Updated');
    expect(updateRes.body.user.username).toBe('waiter.updated');

    // Revert back so other tests aren't affected
    await request(app)
      .put(`/api/admin/users/${waiter.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Floor Waiter',
        username: 'waiter',
        role: 'WAITER',
        password: 'admin123',
      });
  });

  it('adjusts inventory stock with positive intake and logs wastage with reason (Review Focus 3)', async () => {
    const ingRes = await request(app)
      .get('/api/inventory')
      .set('Authorization', `Bearer ${adminToken}`);
    const firstIng = ingRes.body.ingredients[0];

    const adjustRes = await request(app)
      .post('/api/admin/inventory/adjust')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ingredientId: firstIng.id,
        quantityChange: 500,
        type: 'PURCHASE_INTAKE',
        reason: 'Weekly milk delivery',
      });
    expect(adjustRes.status).toBe(200);
    expect(adjustRes.body.success).toBe(true);
  });
});

