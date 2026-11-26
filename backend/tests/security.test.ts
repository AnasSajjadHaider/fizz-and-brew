import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('Security Hardening Verification', () => {
  let adminToken: string;
  let waiterToken: string;

  beforeAll(async () => {
    const adminRes = await request(app).post('/api/auth/login').send({
      username: 'admin',
      password: 'admin123',
    });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;

    const waiterRes = await request(app).post('/api/auth/login').send({
      username: 'waiter',
      password: 'admin123',
    });
    expect(waiterRes.status).toBe(200);
    waiterToken = waiterRes.body.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('blocks unauthenticated requests to /api/auth/verify-admin-password (401)', async () => {
    const res = await request(app)
      .post('/api/auth/verify-admin-password')
      .send({ adminPassword: 'admin123' });
    expect(res.status).toBe(401);
  });

  it('blocks WAITER from restricted endpoints (403)', async () => {
    const endpoints: Array<{ method: 'get' | 'post'; path: string; body?: any }> = [
      { method: 'get', path: '/api/orders' },
      { method: 'get', path: '/api/customers' },
      { method: 'get', path: '/api/customers/lookup?phone=03001234567' },
      { method: 'get', path: '/api/inventory' },
      { method: 'post', path: '/api/shifts/cash-movement', body: { type: 'CASH_OUT', amount: 100, reason: 'test' } },
      { method: 'post', path: '/api/orders/nonexistent-id/cancel', body: { reason: 'test', adminPassword: 'admin123' } },
    ];

    for (const ep of endpoints) {
      const req = request(app)[ep.method](ep.path).set('Authorization', `Bearer ${waiterToken}`);
      const res = ep.body ? await req.send(ep.body) : await req;
      expect(res.status).toBe(403);
    }
  });

  it('rejects weak password in createStaffUser with 400 Zod validation', async () => {
    const res = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Test Staff',
        username: 'test_weak_user',
        password: '123',
        role: 'WAITER',
      });
    expect(res.status).toBe(400);
  });

  it('sets security headers and hides x-powered-by', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
  });

  it('rate limits repeated login attempts with 429', async () => {
    // Already made 2 login calls in beforeAll; send 9 more to exceed 10 in 15m window
    let got429 = false;
    for (let i = 0; i < 10; i++) {
      const res = await request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', '10.99.99.99')
        .send({ username: 'nonexistent_rate_test', password: 'wrongpassword' });
      if (res.status === 429) {
        got429 = true;
        expect(res.headers['retry-after']).toBeDefined();
        break;
      }
    }
    expect(got429).toBe(true);
  });
});

