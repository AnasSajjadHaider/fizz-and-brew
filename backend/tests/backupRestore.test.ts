import { describe, it, expect, afterAll } from 'vitest';
import { prisma } from '../src/db/prisma.js';
import {
  exportDatabaseSnapshot,
  restoreDatabaseSnapshot,
} from '../src/services/backup.service.js';

describe('Backup Restore Service', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects invalid snapshot structure or wrong meta.app', async () => {
    await expect(
      restoreDatabaseSnapshot({
        meta: { app: 'Other POS', version: 1, exportedAt: new Date().toISOString() },
        data: {},
      })
    ).rejects.toThrow(/Invalid backup snapshot/i);
  });

  it('rejects snapshot with empty users array', async () => {
    const raw = JSON.parse(await exportDatabaseSnapshot());
    raw.data.users = [];

    await expect(restoreDatabaseSnapshot(raw)).rejects.toThrow(/Invalid backup snapshot/i);
  });

  it('roundtrips exportDatabaseSnapshot() -> restoreDatabaseSnapshot() atomically including self-referencing Units', async () => {
    await prisma.category.deleteMany({ where: { name: '__RESTORE_TEST_TEMP_CAT__' } });
    const originalJson = await exportDatabaseSnapshot();
    const snapshot = JSON.parse(originalJson);

    const tempCategory = await prisma.category.create({
      data: { name: '__RESTORE_TEST_TEMP_CAT__', sortOrder: 999, isActive: true },
    });
    expect(tempCategory.id).toBeDefined();

    const result = await restoreDatabaseSnapshot(snapshot);
    expect(result.counts.users).toBe(snapshot.data.users.length);
    expect(result.counts.categories).toBe(snapshot.data.categories.length);
    expect(result.counts.products).toBe(snapshot.data.products.length);

    const foundTemp = await prisma.category.findFirst({
      where: { name: '__RESTORE_TEST_TEMP_CAT__' },
    });
    expect(foundTemp).toBeNull();

    const unitsAfter = await prisma.unit.findMany();
    expect(unitsAfter.length).toBe(snapshot.data.units.length);
  }, 60000);
});

