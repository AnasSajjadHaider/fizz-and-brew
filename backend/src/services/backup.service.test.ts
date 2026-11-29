import { describe, it, expect } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { isCatchupNeeded, saveLocalBackup, formatBackupFilename } from './backup.service';

describe('backup.service', () => {
  describe('formatBackupFilename', () => {
    it('formats timestamped json filename', () => {
      const date = new Date(2026, 10, 29, 23, 5, 9);
      expect(formatBackupFilename(date)).toBe('fizz-brew-backup-2026-11-29_23-05-09.json');
    });
  });

  describe('isCatchupNeeded', () => {
    it('returns true when now is past scheduleTime and lastBackupAt is null', () => {
      const now = new Date(2026, 10, 29, 23, 30, 0);
      expect(isCatchupNeeded('23:00', null, now)).toBe(true);
    });

    it('returns false when now is before scheduleTime and lastBackupAt is null', () => {
      const now = new Date(2026, 10, 29, 22, 0, 0);
      expect(isCatchupNeeded('23:00', null, now)).toBe(false);
    });

    it('returns false when lastBackupAt is already today after scheduleTime', () => {
      const now = new Date(2026, 10, 29, 23, 45, 0);
      const lastBackupAt = new Date(2026, 10, 29, 23, 5, 0);
      expect(isCatchupNeeded('23:00', lastBackupAt, now)).toBe(false);
    });

    it('returns true when lastBackupAt was yesterday', () => {
      const now = new Date(2026, 10, 29, 23, 10, 0);
      const lastBackupAt = new Date(2026, 10, 28, 23, 5, 0);
      expect(isCatchupNeeded('23:00', lastBackupAt, now)).toBe(true);
    });
  });

  describe('saveLocalBackup', () => {
    it('creates directory if missing and preserves existing backups', async () => {
      const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fb-backup-test-'));
      const targetDir = path.join(tmpDir, 'nested-backups');

      const file1 = await saveLocalBackup('fizz-brew-backup-1.json', '{"a":1}', targetDir);
      const file2 = await saveLocalBackup('fizz-brew-backup-2.json', '{"a":2}', targetDir);

      const files = await fs.readdir(targetDir);
      expect(files).toContain('fizz-brew-backup-1.json');
      expect(files).toContain('fizz-brew-backup-2.json');
      expect(file1.sizeBytes).toBeGreaterThan(0);
      expect(file2.sizeBytes).toBeGreaterThan(0);

      await fs.rm(tmpDir, { recursive: true, force: true });
    });
  });
});

