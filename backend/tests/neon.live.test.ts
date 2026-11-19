import { describe, it, expect, afterAll } from 'vitest';
import { prisma } from '../src/db/prisma.js';

describe('Neon Serverless PostgreSQL (Live Integration Test)', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('connects to live Neon database and verifies seeded users', async () => {
    const users = await prisma.user.findMany();
    expect(users.length).toBeGreaterThanOrEqual(4);

    const admin = users.find((u) => u.username === 'admin');
    expect(admin).toBeDefined();
    expect(admin?.role).toBe('SUPER_ADMIN');

    const cashier = users.find((u) => u.username === 'cashier');
    expect(cashier).toBeDefined();
    expect(cashier?.role).toBe('COUNTER');
  });

  it('queries seeded units and base unit conversions from Neon', async () => {
    const ml = await prisma.unit.findUnique({ where: { symbol: 'ml' } });
    expect(ml).toBeDefined();

    const liter = await prisma.unit.findUnique({ where: { symbol: 'L' } });
    expect(liter).toBeDefined();
    expect(Number(liter?.conversionFactor)).toBe(1000);
  });

  it('queries seeded product variants and recipes from Neon', async () => {
    const frappe = await prisma.product.findFirst({
      where: { name: 'Caramel Frappe' },
      include: {
        variants: {
          include: {
            recipes: {
              include: { items: true },
            },
          },
        },
      },
    });

    expect(frappe).toBeDefined();
    expect(frappe?.variants.length).toBe(2);

    const regular = frappe?.variants.find((v) => v.name === 'Regular');
    expect(regular).toBeDefined();
    expect(Number(regular?.price)).toBe(850);
    expect(regular?.recipes[0].items.length).toBe(5); // Milk, Ice, Powder, Ice cream, Cup
  });

  it('executes atomic live transaction on Neon (Shift + Order)', async () => {
    const cashier = await prisma.user.findFirst({ where: { role: 'COUNTER' } });
    expect(cashier).toBeDefined();

    // 1. Open a test shift
    const shift = await prisma.shift.create({
      data: {
        userId: cashier!.id,
        openingFloat: 5000,
        status: 'OPEN',
      },
    });
    expect(shift.id).toBeDefined();
    expect(Number(shift.openingFloat)).toBe(5000);

    // 2. Query product variant
    const variant = await prisma.productVariant.findFirst({ where: { name: 'Regular' } });
    expect(variant).toBeDefined();

    // 3. Create a test order
    const order = await prisma.order.create({
      data: {
        invoiceNumber: `TEST-INV-${Date.now()}`,
        dailyTokenNumber: 999,
        orderType: 'DINE_IN',
        tableNumber: 'T-LIVE-NEON',
        shiftId: shift.id,
        createdByUserId: cashier!.id,
        cashierId: cashier!.id,
        status: 'PAID',
        subtotal: 850,
        discountAmount: 0,
        grandTotal: 850,
        paymentMethod: 'CASH',
        amountPaidCash: 850,
        items: {
          create: [
            {
              productVariantId: variant!.id,
              quantity: 1,
              unitPrice: 850,
              subtotal: 850,
            },
          ],
        },
      },
      include: { items: true },
    });

    expect(order.id).toBeDefined();
    expect(order.status).toBe('PAID');
    expect(order.items.length).toBe(1);

    // 4. Cleanup test records from live Neon DB
    await prisma.orderItem.deleteMany({ where: { orderId: order.id } });
    await prisma.order.delete({ where: { id: order.id } });
    await prisma.shift.delete({ where: { id: shift.id } });
  });
});

