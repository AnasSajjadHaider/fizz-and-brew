import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { prisma } from '../db/prisma';
import {
  invalidateAnalyticsCache,
  invalidatePromotionsCache,
  loyaltyConfigCache,
  menuCache,
  tablesCache,
  taxConfigCache,
} from './analyticsCache';

export type BackupTrigger = 'MANUAL' | 'SCHEDULED' | 'STARTUP_CATCHUP';

export function formatBackupFilename(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `fizz-brew-backup-${yyyy}-${mm}-${dd}_${hh}-${min}-${ss}.json`;
}

export function isCatchupNeeded(
  scheduleTime: string,
  lastBackupAt: Date | null,
  now: Date = new Date()
): boolean {
  const [hourStr, minStr] = scheduleTime.split(':');
  const hour = Number(hourStr);
  const minute = Number(minStr);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return false;

  const todayScheduled = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hour,
    minute,
    0,
    0
  );

  if (now < todayScheduled) return false;
  if (!lastBackupAt) return true;
  return lastBackupAt < todayScheduled;
}

export async function saveLocalBackup(
  filename: string,
  content: string,
  dir: string
): Promise<{ filePath: string; sizeBytes: number }> {
  const resolvedDir = path.resolve(dir);
  await fs.mkdir(resolvedDir, { recursive: true });
  const filePath = path.join(resolvedDir, filename);
  await fs.writeFile(filePath, content, 'utf8');
  const stat = await fs.stat(filePath);
  return { filePath, sizeBytes: stat.size };
}

export async function exportDatabaseSnapshot(): Promise<string> {
  const [
    users,
    shifts,
    cashMovements,
    units,
    ingredients,
    suppliers,
    stockLogs,
    purchaseInvoices,
    purchaseInvoiceItems,
    vendorPayments,
    vendorReturns,
    vendorReturnItems,
    vendorLedgerEntries,
    categories,
    products,
    productVariants,
    recipes,
    recipeItems,
    modifierGroups,
    modifiers,
    productModifierGroups,
    customers,
    loyaltyConfig,
    taxConfig,
    orders,
    orderItems,
    orderItemModifiers,
    systemCounters,
    promotions,
    orderAuditLogs,
    diningTables,
  ] = await Promise.all([
    prisma.user.findMany(),
    prisma.shift.findMany(),
    prisma.cashMovement.findMany(),
    prisma.unit.findMany(),
    prisma.ingredient.findMany(),
    prisma.supplier.findMany(),
    prisma.stockLog.findMany(),
    prisma.purchaseInvoice.findMany(),
    prisma.purchaseInvoiceItem.findMany(),
    prisma.vendorPayment.findMany(),
    prisma.vendorReturn.findMany(),
    prisma.vendorReturnItem.findMany(),
    prisma.vendorLedgerEntry.findMany(),
    prisma.category.findMany(),
    prisma.product.findMany(),
    prisma.productVariant.findMany(),
    prisma.recipe.findMany(),
    prisma.recipeItem.findMany(),
    prisma.modifierGroup.findMany(),
    prisma.modifier.findMany(),
    prisma.productModifierGroup.findMany(),
    prisma.customer.findMany(),
    prisma.loyaltyConfig.findMany(),
    prisma.taxConfig.findMany(),
    prisma.order.findMany(),
    prisma.orderItem.findMany(),
    prisma.orderItemModifier.findMany(),
    prisma.systemCounter.findMany(),
    prisma.promotion.findMany(),
    prisma.orderAuditLog.findMany(),
    prisma.diningTable.findMany(),
  ]);

  const snapshot = {
    meta: {
      app: 'Fizz & Brew POS',
      version: 1,
      exportedAt: new Date().toISOString(),
    },
    data: {
      users,
      shifts,
      cashMovements,
      units,
      ingredients,
      suppliers,
      stockLogs,
      purchaseInvoices,
      purchaseInvoiceItems,
      vendorPayments,
      vendorReturns,
      vendorReturnItems,
      vendorLedgerEntries,
      categories,
      products,
      productVariants,
      recipes,
      recipeItems,
      modifierGroups,
      modifiers,
      productModifierGroups,
      customers,
      loyaltyConfig,
      taxConfig,
      orders,
      orderItems,
      orderItemModifiers,
      systemCounters,
      promotions,
      orderAuditLogs,
      diningTables,
    },
  };

  return JSON.stringify(snapshot, null, 2);
}

interface GoogleDriveConfig {
  gdriveFolderId: string | null;
  gdriveClientId: string | null;
  gdriveClientSecret: string | null;
  gdriveRefreshToken: string | null;
}

export async function uploadToGoogleDrive(
  filename: string,
  content: string,
  config: GoogleDriveConfig
): Promise<string> {
  if (!config.gdriveClientId || !config.gdriveClientSecret || !config.gdriveRefreshToken) {
    throw new Error('Google Drive OAuth2 credentials are incomplete');
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: config.gdriveClientId,
      client_secret: config.gdriveClientSecret,
      refresh_token: config.gdriveRefreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Google OAuth token error: ${tokenRes.status} ${errText}`);
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    throw new Error('Google OAuth did not return an access_token');
  }

  const boundary = `fizz_brew_boundary_${Date.now()}`;
  const metadata: Record<string, unknown> = {
    name: filename,
    mimeType: 'application/json',
  };
  if (config.gdriveFolderId) {
    metadata.parents = [config.gdriveFolderId];
  }

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Google Drive upload error: ${uploadRes.status} ${errText}`);
  }

  const uploadData = (await uploadRes.json()) as { id?: string };
  return uploadData.id || 'uploaded';
}

export async function getOrCreateBackupConfig() {
  return prisma.backupConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      scheduleTime: '23:00',
      localEnabled: true,
      localDir: 'backups',
      gdriveEnabled: false,
    },
  });
}

let isBackupRunning = false;

export async function runBackup(trigger: BackupTrigger) {
  if (isBackupRunning) {
    throw new Error('A backup is already in progress');
  }

  isBackupRunning = true;
  const now = new Date();
  const filename = formatBackupFilename(now);

  try {
    const config = await getOrCreateBackupConfig();
    const content = await exportDatabaseSnapshot();
    const sizeBytes = Buffer.byteLength(content, 'utf8');

    const errors: string[] = [];
    let localOk = false;
    let gdriveOk = false;

    if (config.localEnabled) {
      try {
        await saveLocalBackup(filename, content, config.localDir || 'backups');
        localOk = true;
      } catch (err) {
        errors.push(`Local: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    if (config.gdriveEnabled) {
      try {
        await uploadToGoogleDrive(filename, content, config);
        gdriveOk = true;
      } catch (err) {
        errors.push(`Google Drive: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    const target =
      config.localEnabled && config.gdriveEnabled
        ? 'BOTH'
        : config.gdriveEnabled
        ? 'GDRIVE'
        : 'LOCAL';

    const anyOk = localOk || gdriveOk;
    const status = errors.length === 0 ? 'SUCCESS' : anyOk ? 'PARTIAL' : 'FAILED';

    const log = await prisma.backupLog.create({
      data: {
        filename,
        sizeBytes,
        target,
        status,
        trigger,
        error: errors.length > 0 ? errors.join(' | ') : null,
      },
    });

    if (anyOk) {
      const updatedConfig = await prisma.backupConfig.update({
        where: { id: 1 },
        data: { lastBackupAt: now },
      });
      if (schedulerStarted) {
        scheduleNextBackup(updatedConfig);
      }
    }

    return log;
  } finally {
    isBackupRunning = false;
  }
}

export function getMsUntilNextRun(
  scheduleTime: string,
  lastBackupAt: Date | null,
  now: Date = new Date()
): number | null {
  const [hourStr, minStr] = scheduleTime.split(':');
  const hour = Number(hourStr);
  const minute = Number(minStr);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return null;

  if (isCatchupNeeded(scheduleTime, lastBackupAt, now)) {
    return 0;
  }

  const nextRun = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hour,
    minute,
    0,
    0
  );
  if (now >= nextRun) {
    nextRun.setDate(nextRun.getDate() + 1);
  }

  return Math.max(1000, nextRun.getTime() - now.getTime());
}

let schedulerTimer: NodeJS.Timeout | null = null;
let schedulerStarted = false;

export function scheduleNextBackup(config: {
  scheduleTime: string;
  localEnabled: boolean;
  gdriveEnabled: boolean;
  lastBackupAt: Date | null;
}): void {
  if (schedulerTimer) {
    clearTimeout(schedulerTimer);
    schedulerTimer = null;
  }

  if (!config.localEnabled && !config.gdriveEnabled) return;

  const delayMs = getMsUntilNextRun(config.scheduleTime, config.lastBackupAt, new Date());
  if (delayMs === null) return;

  schedulerTimer = setTimeout(async () => {
    schedulerTimer = null;
    try {
      const freshConfig = await getOrCreateBackupConfig();
      if (!freshConfig.localEnabled && !freshConfig.gdriveEnabled) return;

      if (isCatchupNeeded(freshConfig.scheduleTime, freshConfig.lastBackupAt, new Date())) {
        console.log('[Backup] Running scheduled daily backup...');
        await runBackup('SCHEDULED');
        console.log('[Backup] Scheduled daily backup completed.');
      } else {
        scheduleNextBackup(freshConfig);
      }
    } catch (err) {
      console.error('[Backup] Scheduled backup failed:', err);
      // Retry in 15 minutes on transient failure instead of polling every 60s
      schedulerTimer = setTimeout(() => {
        void checkAndRunCatchupBackup();
      }, 15 * 60_000);
    }
  }, delayMs);
}

export async function checkAndRunCatchupBackup(): Promise<void> {
  try {
    const config = await getOrCreateBackupConfig();
    if (!config.localEnabled && !config.gdriveEnabled) {
      scheduleNextBackup(config);
      return;
    }

    if (isCatchupNeeded(config.scheduleTime, config.lastBackupAt, new Date())) {
      console.log('[Backup] Missed scheduled backup detected — running silent startup catch-up...');
      await runBackup('STARTUP_CATCHUP');
      console.log('[Backup] Silent startup catch-up completed.');
    } else {
      scheduleNextBackup(config);
    }
  } catch (err) {
    console.error('[Backup] Startup catch-up failed:', err);
  }
}

export function startBackupScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  // Run silent catch-up check once shortly after server boot, then arm a single setTimeout
  setTimeout(() => {
    void checkAndRunCatchupBackup();
  }, 3000);
}

const snapshotRowSchema = z.record(z.any());

export const BackupSnapshotSchema = z.object({
  meta: z.object({
    app: z.literal('Fizz & Brew POS'),
    version: z.literal(1),
    exportedAt: z.string().min(1),
  }),
  data: z.object({
    users: z.array(snapshotRowSchema).min(1, 'Snapshot must contain at least one user'),
    shifts: z.array(snapshotRowSchema),
    cashMovements: z.array(snapshotRowSchema),
    units: z.array(snapshotRowSchema),
    ingredients: z.array(snapshotRowSchema),
    suppliers: z.array(snapshotRowSchema),
    stockLogs: z.array(snapshotRowSchema),
    purchaseInvoices: z.array(snapshotRowSchema),
    purchaseInvoiceItems: z.array(snapshotRowSchema),
    vendorPayments: z.array(snapshotRowSchema),
    vendorReturns: z.array(snapshotRowSchema),
    vendorReturnItems: z.array(snapshotRowSchema),
    vendorLedgerEntries: z.array(snapshotRowSchema),
    categories: z.array(snapshotRowSchema),
    products: z.array(snapshotRowSchema),
    productVariants: z.array(snapshotRowSchema),
    recipes: z.array(snapshotRowSchema),
    recipeItems: z.array(snapshotRowSchema),
    modifierGroups: z.array(snapshotRowSchema),
    modifiers: z.array(snapshotRowSchema),
    productModifierGroups: z.array(snapshotRowSchema),
    customers: z.array(snapshotRowSchema),
    loyaltyConfig: z.array(snapshotRowSchema),
    taxConfig: z.array(snapshotRowSchema),
    orders: z.array(snapshotRowSchema),
    orderItems: z.array(snapshotRowSchema),
    orderItemModifiers: z.array(snapshotRowSchema),
    systemCounters: z.array(snapshotRowSchema),
    promotions: z.array(snapshotRowSchema),
    orderAuditLogs: z.array(snapshotRowSchema),
    diningTables: z.array(snapshotRowSchema),
  }),
});

export type BackupSnapshot = z.infer<typeof BackupSnapshotSchema>;

export function isBackupOrRestoreInProgress(): boolean {
  return isBackupRunning;
}

async function insertIfNonEmpty(
  delegate: { createMany: (args: { data: any[] }) => Promise<unknown> },
  rows: Record<string, any>[]
): Promise<void> {
  if (rows.length > 0) {
    await delegate.createMany({ data: rows });
  }
}

export async function restoreDatabaseSnapshot(rawSnapshot: unknown): Promise<{
  restoredAt: string;
  counts: {
    users: number;
    categories: number;
    products: number;
    orders: number;
    shifts: number;
  };
}> {
  const parsed = BackupSnapshotSchema.safeParse(rawSnapshot);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const pathLabel = firstIssue?.path.join('.') || 'snapshot';
    throw new Error(`Invalid backup snapshot: ${pathLabel} — ${firstIssue?.message || 'malformed data'}`);
  }

  if (isBackupRunning) {
    throw new Error('A backup or restore operation is already in progress');
  }

  isBackupRunning = true;
  const { data } = parsed.data;

  try {
    await prisma.$transaction(
      async (tx) => {
        // 1. Clear self-referencing Unit.baseUnitId before deleting units
        await tx.unit.updateMany({ data: { baseUnitId: null } });

        // 2. Delete all domain tables in strict child -> parent FK order (preserving BackupConfig & BackupLog)
        await tx.orderItemModifier.deleteMany({});
        await tx.orderAuditLog.deleteMany({});
        await tx.orderItem.deleteMany({});
        await tx.order.deleteMany({});
        await tx.cashMovement.deleteMany({});
        await tx.stockLog.deleteMany({});
        await tx.vendorLedgerEntry.deleteMany({});
        await tx.vendorReturnItem.deleteMany({});
        await tx.vendorReturn.deleteMany({});
        await tx.vendorPayment.deleteMany({});
        await tx.purchaseInvoiceItem.deleteMany({});
        await tx.purchaseInvoice.deleteMany({});
        await tx.shift.deleteMany({});
        await tx.productModifierGroup.deleteMany({});
        await tx.recipeItem.deleteMany({});
        await tx.recipe.deleteMany({});
        await tx.modifier.deleteMany({});
        await tx.productVariant.deleteMany({});
        await tx.product.deleteMany({});
        await tx.modifierGroup.deleteMany({});
        await tx.category.deleteMany({});
        await tx.ingredient.deleteMany({});
        await tx.supplier.deleteMany({});
        await tx.customer.deleteMany({});
        await tx.promotion.deleteMany({});
        await tx.diningTable.deleteMany({});
        await tx.unit.deleteMany({});
        await tx.loyaltyConfig.deleteMany({});
        await tx.taxConfig.deleteMany({});
        await tx.systemCounter.deleteMany({});
        await tx.user.deleteMany({});

        // 3. Re-insert all domain tables in strict parent -> child FK order
        await insertIfNonEmpty(tx.user, data.users);

        const baseUnits = data.units.filter((u) => !u.baseUnitId);
        const derivedUnits = data.units.filter((u) => Boolean(u.baseUnitId));
        await insertIfNonEmpty(tx.unit, baseUnits);
        await insertIfNonEmpty(tx.unit, derivedUnits);

        await insertIfNonEmpty(tx.loyaltyConfig, data.loyaltyConfig);
        await insertIfNonEmpty(tx.taxConfig, data.taxConfig);
        await insertIfNonEmpty(tx.systemCounter, data.systemCounters);
        await insertIfNonEmpty(tx.diningTable, data.diningTables);
        await insertIfNonEmpty(tx.promotion, data.promotions);
        await insertIfNonEmpty(tx.customer, data.customers);
        await insertIfNonEmpty(tx.supplier, data.suppliers);
        await insertIfNonEmpty(tx.ingredient, data.ingredients);
        await insertIfNonEmpty(tx.category, data.categories);
        await insertIfNonEmpty(tx.modifierGroup, data.modifierGroups);
        await insertIfNonEmpty(tx.product, data.products);
        await insertIfNonEmpty(tx.modifier, data.modifiers);
        await insertIfNonEmpty(tx.productVariant, data.productVariants);
        await insertIfNonEmpty(tx.recipe, data.recipes);
        await insertIfNonEmpty(tx.productModifierGroup, data.productModifierGroups);
        await insertIfNonEmpty(tx.recipeItem, data.recipeItems);
        await insertIfNonEmpty(tx.shift, data.shifts);
        await insertIfNonEmpty(tx.purchaseInvoice, data.purchaseInvoices);
        await insertIfNonEmpty(tx.cashMovement, data.cashMovements);
        await insertIfNonEmpty(tx.purchaseInvoiceItem, data.purchaseInvoiceItems);
        await insertIfNonEmpty(tx.vendorPayment, data.vendorPayments);
        await insertIfNonEmpty(tx.vendorReturn, data.vendorReturns);
        await insertIfNonEmpty(tx.vendorReturnItem, data.vendorReturnItems);
        await insertIfNonEmpty(tx.vendorLedgerEntry, data.vendorLedgerEntries);
        await insertIfNonEmpty(tx.order, data.orders);
        await insertIfNonEmpty(tx.orderItem, data.orderItems);
        await insertIfNonEmpty(tx.orderAuditLog, data.orderAuditLogs);
        await insertIfNonEmpty(tx.stockLog, data.stockLogs);
        await insertIfNonEmpty(tx.orderItemModifier, data.orderItemModifiers);
      },
      { timeout: 60000, maxWait: 10000 }
    );

    menuCache.invalidate();
    tablesCache.invalidate();
    invalidatePromotionsCache();
    taxConfigCache.invalidate();
    loyaltyConfigCache.invalidate();
    invalidateAnalyticsCache();

    return {
      restoredAt: new Date().toISOString(),
      counts: {
        users: data.users.length,
        categories: data.categories.length,
        products: data.products.length,
        orders: data.orders.length,
        shifts: data.shifts.length,
      },
    };
  } finally {
    isBackupRunning = false;
  }
}

