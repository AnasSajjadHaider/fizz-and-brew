import { Request, Response } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../db/prisma';
import {
  BackupSnapshotSchema,
  exportDatabaseSnapshot,
  formatBackupFilename,
  getOrCreateBackupConfig,
  isBackupOrRestoreInProgress,
  restoreDatabaseSnapshot,
  runBackup,
  scheduleNextBackup,
} from '../services/backup.service';

const updateBackupConfigSchema = z.object({
  scheduleTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Schedule time must be in HH:mm (24-hour) format')
    .optional(),
  localEnabled: z.boolean().optional(),
  localDir: z
    .string()
    .trim()
    .min(1)
    .max(260)
    .refine((p) => !p.includes('..') && !p.startsWith('/') && !p.startsWith('\\') && !/^[a-zA-Z]:/.test(p), {
      message: 'Local backup directory must be a safe relative folder name (e.g. backups)',
    })
    .optional(),
  gdriveEnabled: z.boolean().optional(),
  gdriveFolderId: z.string().max(200).nullable().optional(),
  gdriveClientId: z.string().max(300).nullable().optional(),
  gdriveClientSecret: z.string().max(300).nullable().optional(),
  gdriveRefreshToken: z.string().max(500).nullable().optional(),
});

function maskConfig(config: Awaited<ReturnType<typeof getOrCreateBackupConfig>>) {
  return {
    id: config.id,
    scheduleTime: config.scheduleTime,
    localEnabled: config.localEnabled,
    localDir: config.localDir,
    gdriveEnabled: config.gdriveEnabled,
    gdriveFolderId: config.gdriveFolderId,
    gdriveClientId: config.gdriveClientId,
    hasGdriveClientSecret: Boolean(config.gdriveClientSecret),
    hasGdriveRefreshToken: Boolean(config.gdriveRefreshToken),
    lastBackupAt: config.lastBackupAt,
    updatedAt: config.updatedAt,
  };
}

export async function getBackupConfig(_req: Request, res: Response): Promise<void> {
  try {
    const config = await getOrCreateBackupConfig();
    res.json(maskConfig(config));
  } catch (err) {
    console.error('getBackupConfig error:', err);
    res.status(500).json({ error: 'Failed to load backup configuration' });
  }
}

export async function updateBackupConfig(req: Request, res: Response): Promise<void> {
  try {
    const parsed = updateBackupConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid backup config' });
      return;
    }

    await getOrCreateBackupConfig();
    const data = { ...parsed.data };
    // Preserve existing secrets if empty string is sent
    if (data.gdriveClientSecret === '') delete data.gdriveClientSecret;
    if (data.gdriveRefreshToken === '') delete data.gdriveRefreshToken;

    const updated = await prisma.backupConfig.update({
      where: { id: 1 },
      data,
    });

    scheduleNextBackup(updated);

    res.json(maskConfig(updated));
  } catch (err) {
    console.error('updateBackupConfig error:', err);
    res.status(500).json({ error: 'Failed to update backup configuration' });
  }
}

export async function triggerManualBackup(_req: Request, res: Response): Promise<void> {
  try {
    const log = await runBackup('MANUAL');
    res.json(log);
  } catch (err) {
    console.error('triggerManualBackup error:', err);
    res.status(500).json({ error: 'Failed to run backup' });
  }
}

export async function triggerCronBackup(req: Request, res: Response): Promise<void> {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = req.headers.authorization;
    const isVercelCronHeader = req.headers['x-vercel-cron'] === '1';
    const hasValidSecret = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

    if (!hasValidSecret && !(!cronSecret && isVercelCronHeader)) {
      res.status(401).json({ error: 'Unauthorized cron request' });
      return;
    }

    const config = await getOrCreateBackupConfig();
    if (!config.localEnabled && !config.gdriveEnabled) {
      res.json({ skipped: true, reason: 'No backup targets enabled' });
      return;
    }

    const log = await runBackup('SCHEDULED');
    res.json({ ok: true, log });
  } catch (err) {
    console.error('triggerCronBackup error:', err);
    res.status(500).json({ error: 'Failed to run scheduled backup' });
  }
}

export async function downloadBackup(_req: Request, res: Response): Promise<void> {
  try {
    const content = await exportDatabaseSnapshot();
    const filename = formatBackupFilename(new Date());
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(content);
  } catch (err) {
    console.error('downloadBackup error:', err);
    res.status(500).json({ error: 'Failed to export database backup' });
  }
}

export async function getBackupHistory(_req: Request, res: Response): Promise<void> {
  try {
    const logs = await prisma.backupLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json(logs);
  } catch (err) {
    console.error('getBackupHistory error:', err);
    res.status(500).json({ error: 'Failed to load backup history' });
  }
}

const restoreBackupBodySchema = z.object({
  adminPassword: z.string().min(1, 'Admin password is required'),
  snapshot: BackupSnapshotSchema,
});

export async function restoreBackup(req: Request, res: Response): Promise<void> {
  try {
    const parsed = restoreBackupBodySchema.safeParse(req.body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue?.path.join('.') || 'payload';
      res.status(400).json({ error: `Invalid backup restore payload (${field}): ${issue?.message || 'invalid input'}` });
      return;
    }

    if (isBackupOrRestoreInProgress()) {
      res.status(409).json({ error: 'A backup or restore operation is already in progress' });
      return;
    }

    const userId = req.user?.userId;
    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const adminUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!adminUser || !adminUser.isActive) {
      res.status(401).json({ error: 'Account not found or disabled' });
      return;
    }

    const passwordValid = await bcrypt.compare(parsed.data.adminPassword, adminUser.passwordHash);
    if (!passwordValid) {
      res.status(401).json({ error: 'Invalid Admin password' });
      return;
    }

    const result = await restoreDatabaseSnapshot(parsed.data.snapshot);
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('restoreBackup error:', err);
    res.status(500).json({ error: 'Failed to restore backup snapshot' });
  }
}

