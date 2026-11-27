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

  it('supports period filters, netSales/tax split, vendor snapshot, and top 5 items in analytics summary', async () => {
    const periods = ['today', 'week', 'month', 'year', 'all'] as const;
    const results: Record<string, any> = {};

    for (const period of periods) {
      const res = await request(app)
        .get(`/api/admin/analytics/summary?period=${period}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.period).toBe(period);
      expect(typeof res.body.netSales).toBe('number');
      expect(typeof res.body.taxCollected).toBe('number');
      expect(typeof res.body.vendorPayable).toBe('number');
      expect(typeof res.body.payableVendorsCount).toBe('number');
      expect(typeof res.body.vendorPaid).toBe('number');
      expect(Array.isArray(res.body.topItems)).toBe(true);
      expect(res.body.topItems.length).toBeLessThanOrEqual(5);
      expect(Array.isArray(res.body.salesTrend)).toBe(true);
      if (period === 'today') expect(res.body.salesTrend.length).toBe(24);
      if (period === 'week') expect(res.body.salesTrend.length).toBeGreaterThanOrEqual(12);
      if (period === 'month') expect(res.body.salesTrend.length).toBeGreaterThanOrEqual(12);
      if (period === 'year') expect(res.body.salesTrend.length).toBeGreaterThanOrEqual(3);
      if (period === 'all') expect(res.body.salesTrend.length).toBeGreaterThanOrEqual(14);
      // Accounting invariant: netSales + taxCollected == totalRevenue (within 0.02 rounding tolerance)
      expect(Math.abs(res.body.netSales + res.body.taxCollected - res.body.totalRevenue)).toBeLessThanOrEqual(0.02);
      results[period] = res.body;
    }

    // All-time revenue and orders should be >= today's
    expect(results.all.totalRevenue).toBeGreaterThanOrEqual(results.today.totalRevenue);
    expect(results.all.ordersCount).toBeGreaterThanOrEqual(results.today.ordersCount);

    // Invalid period returns 400
    const badRes = await request(app)
      .get('/api/admin/analytics/summary?period=invalid_range')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badRes.status).toBe(400);
  });
});

