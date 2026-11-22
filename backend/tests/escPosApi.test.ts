import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('ESC/POS Print API Integration Tests', () => {
  let authToken = '';
  let testOrderId = '';

  beforeAll(async () => {
    // 1. Authenticate as Cashier/Admin
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });

    authToken = loginRes.body.token;

    // 2. Fetch or create a test order for printing
    const existingOrder = await prisma.order.findFirst({
      where: { status: { in: ['PAID', 'PUNCHED', 'DRAFT'] } },
      select: { id: true },
    });

    if (existingOrder) {
      testOrderId = existingOrder.id;
    } else {
      const variant = await prisma.productVariant.findFirst();
      const createRes = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          orderType: 'DINE_IN',
          tableNumber: 'T-02',
          customerName: 'Zain',
          customerPhone: '03009876543',
          items: [{ productVariantId: variant!.id, quantity: 1, modifierIds: [] }],
        });
      testOrderId = createRes.body.order.id;
    }
  });

  it('fetches 80mm Barista KOT print payload with base64 ESC/POS buffer and ASCII preview', async () => {
    const res = await request(app)
      .get(`/api/orders/${testOrderId}/escpos/kot?width=80`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.width).toBe(80);
    expect(res.body.text).toContain('FIZZ & BREW');
    expect(res.body.text).toContain('* KITCHEN TOKEN *');
    expect(res.body.escposBase64).toBeDefined();

    const decodedBuffer = Buffer.from(res.body.escposBase64, 'base64');
    expect(decodedBuffer.length).toBeGreaterThan(30);
  });

  it('fetches 58mm Barista KOT print payload with compact divider', async () => {
    const res = await request(app)
      .get(`/api/orders/${testOrderId}/escpos/kot?width=58`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.width).toBe(58);
    expect(res.body.text).toContain('--------------------------------');
  });

  it('fetches 80mm Customer Receipt print payload with total payable and branding', async () => {
    const res = await request(app)
      .get(`/api/orders/${testOrderId}/escpos/receipt?width=80`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.width).toBe(80);
    expect(res.body.text).toContain('FIZZ & BREW');
    expect(res.body.text).toContain('THE SPOT FOR CHILL');
    expect(res.body.text).toContain('TOTAL PAYABLE:');
    expect(res.body.escposBase64).toBeDefined();
  });

  it('fetches 58mm Customer Receipt print payload with 32-col layout', async () => {
    const res = await request(app)
      .get(`/api/orders/${testOrderId}/escpos/receipt?width=58`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.width).toBe(58);
    expect(res.body.text).toContain('================================');
  });

  it('returns 404 for non-existent order print request', async () => {
    const res = await request(app)
      .get('/api/orders/non-existent-order-id/escpos/receipt')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Order not found');
  });
});
