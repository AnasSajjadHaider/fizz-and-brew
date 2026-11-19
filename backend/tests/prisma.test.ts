import { describe, it, expect } from 'vitest';
import { prisma } from '../src/db/prisma.js';

describe('Prisma Client Initialization (Seam Test)', () => {
  it('instantiates PrismaClient with all domain models exposed', () => {
    expect(prisma).toBeDefined();
    expect(prisma.user).toBeDefined();
    expect(prisma.shift).toBeDefined();
    expect(prisma.cashMovement).toBeDefined();
    expect(prisma.order).toBeDefined();
    expect(prisma.orderItem).toBeDefined();
    expect(prisma.recipe).toBeDefined();
    expect(prisma.ingredient).toBeDefined();
    expect(prisma.promotion).toBeDefined();
    expect(prisma.orderAuditLog).toBeDefined();
  });
});

