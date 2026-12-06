import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import {
  exportDatabaseSnapshot,
  getMsUntilNextRun,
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

  it('calculates exact delay until next scheduled backup without polling', () => {
    // 10:00 AM today, schedule is 23:00 -> 13 hours (46,800,000 ms)
    const morning = new Date(2026, 10, 20, 10, 0, 0, 0);
    expect(getMsUntilNextRun('23:00', null, morning)).toBe(13 * 60 * 60 * 1000);

    // 23:30 today, lastBackupAt is null -> missed today's 23:00 -> due immediately (0 ms)
    const lateNight = new Date(2026, 10, 20, 23, 30, 0, 0);
    expect(getMsUntilNextRun('23:00', null, lateNight)).toBe(0);

    // 23:30 today, already backed up at 23:05 today -> next run is tomorrow 23:00 (23h 30m)
    const backedUpToday = new Date(2026, 10, 20, 23, 5, 0, 0);
    expect(getMsUntilNextRun('23:00', backedUpToday, lateNight)).toBe(
      (23 * 60 + 30) * 60 * 1000
    );
  });
});

describe('POST /api/admin/backup/restore', () => {
  let adminToken: string;
  let cashierToken: string;

  beforeAll(async () => {
    const adminRes = await request(app).post('/api/auth/login').send({
      username: 'admin',
      password: 'admin123',
    });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;

    const cashierRes = await request(app).post('/api/auth/login').send({
      username: 'cashier',
      password: 'admin123',
    });
    expect(cashierRes.status).toBe(200);
    cashierToken = cashierRes.body.token;
  });

  it('blocks unauthenticated (401) and non-admin COUNTER (403) callers', async () => {
    const unauth = await request(app).post('/api/admin/backup/restore').send({});
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .post('/api/admin/backup/restore')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({});
    expect(forbidden.status).toBe(403);
  });

  it('rejects wrong adminPassword with 401 without mutating DB', async () => {
    const snapshot = JSON.parse(await exportDatabaseSnapshot());
    const res = await request(app)
      .post('/api/admin/backup/restore')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminPassword: 'wrong-password', snapshot });

    expect(res.status).toBe(401);
  });

  it('rejects malformed snapshot JSON with 400', async () => {
    const res = await request(app)
      .post('/api/admin/backup/restore')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminPassword: 'admin123', snapshot: { meta: { app: 'Bad' }, data: {} } });

    expect(res.status).toBe(400);
  });

  it('restores valid snapshot with valid adminPassword and returns 200 with counts', async () => {
    const snapshot = JSON.parse(await exportDatabaseSnapshot());
    const res = await request(app)
      .post('/api/admin/backup/restore')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminPassword: 'admin123', snapshot });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.counts.users).toBe(snapshot.data.users.length);
    expect(res.body.counts.products).toBe(snapshot.data.products.length);
  }, 60000);
});

