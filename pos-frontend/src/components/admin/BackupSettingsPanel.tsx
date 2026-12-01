import React, { useEffect, useRef, useState } from 'react';
import { Cloud, Download, HardDrive, Play, Save, RefreshCw, CheckCircle2, AlertTriangle, XCircle, RotateCcw, Upload } from 'lucide-react';

interface BackupConfig {
  id: number;
  scheduleTime: string;
  localEnabled: boolean;
  localDir: string;
  gdriveEnabled: boolean;
  gdriveFolderId: string | null;
  gdriveClientId: string | null;
  hasGdriveClientSecret: boolean;
  hasGdriveRefreshToken: boolean;
  lastBackupAt: string | null;
}

interface BackupLog {
  id: string;
  filename: string;
  sizeBytes: number;
  target: string;
  status: string;
  trigger: string;
  error: string | null;
  createdAt: string;
}

const API_BASE = window.location.protocol === 'file:' ? 'http://localhost:5000/api' : '/api';

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('fb_token');
  return token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
}

export const BackupSettingsPanel: React.FC = () => {
  const [config, setConfig] = useState<BackupConfig | null>(null);
  const [history, setHistory] = useState<BackupLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Editable form fields
  const [scheduleTime, setScheduleTime] = useState('23:00');
  const [localEnabled, setLocalEnabled] = useState(true);
  const [localDir, setLocalDir] = useState('backups');
  const [gdriveEnabled, setGdriveEnabled] = useState(false);
  const [gdriveFolderId, setGdriveFolderId] = useState('');
  const [gdriveClientId, setGdriveClientId] = useState('');
  const [gdriveClientSecret, setGdriveClientSecret] = useState('');
  const [gdriveRefreshToken, setGdriveRefreshToken] = useState('');

  // Restore snapshot state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [restoreFileName, setRestoreFileName] = useState('');
  const [parsedSnapshot, setParsedSnapshot] = useState<Record<string, any> | null>(null);
  const [restorePreview, setRestorePreview] = useState<{
    exportedAt: string;
    users: number;
    categories: number;
    products: number;
    orders: number;
    shifts: number;
  } | null>(null);
  const [adminPassword, setAdminPassword] = useState('');
  const [restoring, setRestoring] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [cfgRes, histRes] = await Promise.all([
        fetch(`${API_BASE}/admin/backup/config`, { headers: getAuthHeaders() }),
        fetch(`${API_BASE}/admin/backup/history`, { headers: getAuthHeaders() }),
      ]);
      if (cfgRes.ok) {
        const cfg: BackupConfig = await cfgRes.json();
        setConfig(cfg);
        setScheduleTime(cfg.scheduleTime || '23:00');
        setLocalEnabled(cfg.localEnabled);
        setLocalDir(cfg.localDir || 'backups');
        setGdriveEnabled(cfg.gdriveEnabled);
        setGdriveFolderId(cfg.gdriveFolderId || '');
        setGdriveClientId(cfg.gdriveClientId || '');
      }
      if (histRes.ok) {
        setHistory(await histRes.json());
      }
    } catch {
      setMessage({ type: 'error', text: 'Failed to load backup settings' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const payload: Record<string, unknown> = {
        scheduleTime,
        localEnabled,
        localDir,
        gdriveEnabled,
        gdriveFolderId: gdriveFolderId.trim() || null,
        gdriveClientId: gdriveClientId.trim() || null,
      };
      if (gdriveClientSecret.trim()) payload.gdriveClientSecret = gdriveClientSecret.trim();
      if (gdriveRefreshToken.trim()) payload.gdriveRefreshToken = gdriveRefreshToken.trim();

      const res = await fetch(`${API_BASE}/admin/backup/config`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');
      setConfig(data);
      setGdriveClientSecret('');
      setGdriveRefreshToken('');
      setMessage({ type: 'success', text: 'Backup schedule & settings saved.' });
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  const handleRunNow = async () => {
    setRunning(true);
    setMessage(null);
    try {
      const res = await fetch(`${API_BASE}/admin/backup/run`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Backup failed');
      setMessage({
        type: data.status === 'FAILED' ? 'error' : 'success',
        text:
          data.status === 'SUCCESS'
            ? `Backup completed: ${data.filename}`
            : `Backup ${data.status}: ${data.error || data.filename}`,
      });
      await loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Backup failed' });
    } finally {
      setRunning(false);
    }
  };

  const handleDownload = async () => {
    setMessage(null);
    try {
      const token = localStorage.getItem('fb_token');
      const res = await fetch(`${API_BASE}/admin/backup/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/);
      const filename = match?.[1] || `fizz-brew-backup-${Date.now()}.json`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Download failed' });
    }
  };

  const resetRestoreSelection = () => {
    setRestoreFileName('');
    setParsedSnapshot(null);
    setRestorePreview(null);
    setAdminPassword('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSnapshotFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setMessage(null);
    const file = e.target.files?.[0];
    if (!file) {
      resetRestoreSelection();
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      resetRestoreSelection();
      setMessage({ type: 'error', text: 'Backup file exceeds 4 MB limit.' });
      return;
    }

    try {
      const text = await file.text();
      const json = JSON.parse(text);
      if (
        !json ||
        json.meta?.app !== 'Fizz & Brew POS' ||
        json.meta?.version !== 1 ||
        !json.data ||
        !Array.isArray(json.data.users) ||
        json.data.users.length === 0
      ) {
        throw new Error('Invalid Fizz & Brew backup JSON file.');
      }

      setRestoreFileName(file.name);
      setParsedSnapshot(json);
      setRestorePreview({
        exportedAt: json.meta.exportedAt,
        users: json.data.users.length,
        categories: Array.isArray(json.data.categories) ? json.data.categories.length : 0,
        products: Array.isArray(json.data.products) ? json.data.products.length : 0,
        orders: Array.isArray(json.data.orders) ? json.data.orders.length : 0,
        shifts: Array.isArray(json.data.shifts) ? json.data.shifts.length : 0,
      });
    } catch (err) {
      resetRestoreSelection();
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not parse backup JSON file.',
      });
    }
  };

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedSnapshot || !adminPassword.trim()) return;

    setRestoring(true);
    setMessage(null);
    try {
      const res = await fetch(`${API_BASE}/admin/backup/restore`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          adminPassword,
          snapshot: parsedSnapshot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Restore failed');
      }

      const c = data.counts || {};
      resetRestoreSelection();
      setMessage({
        type: 'success',
        text: `Database restored (${c.products ?? 0} products, ${c.orders ?? 0} orders, ${c.shifts ?? 0} shifts). Refreshing...`,
      });
      await loadData();
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Restore failed' });
    } finally {
      setRestoring(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-sm text-gray-500">Loading backup settings...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Database Backup &amp; Google Drive Sync</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Old backups are never auto-deleted. If the PC is off at the scheduled time, a silent catch-up backup runs automatically on next startup.
          </p>
          {config?.lastBackupAt && (
            <p className="text-xs text-emerald-700 font-medium mt-1">
              Last successful backup: {new Date(config.lastBackupAt).toLocaleString()}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRunNow}
            disabled={running}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 disabled:opacity-50"
          >
            <Play className="w-4 h-4" />
            {running ? 'Backing up...' : 'Backup Now'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800"
          >
            <Download className="w-4 h-4" />
            Download Snapshot
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3 rounded-lg text-sm font-medium ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Configuration Form */}
      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Local Schedule Card */}
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-gray-900 font-semibold">
            <HardDrive className="w-5 h-5 text-amber-600" />
            <h3>Daily Schedule &amp; Local Disk</h3>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Daily Backup Time (24-hour)
            </label>
            <input
              type="time"
              value={scheduleTime}
              onChange={(e) => setScheduleTime(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              required
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={localEnabled}
              onChange={(e) => setLocalEnabled(e.target.checked)}
              className="rounded border-gray-300 text-amber-600"
            />
            Save backup files to local disk
          </label>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Local Backup Folder Path
            </label>
            <input
              type="text"
              value={localDir}
              onChange={(e) => setLocalDir(e.target.value)}
              placeholder="backups"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        {/* Google Drive Card */}
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-gray-900 font-semibold">
              <Cloud className="w-5 h-5 text-blue-600" />
              <h3>Google Drive Sync</h3>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={gdriveEnabled}
                onChange={(e) => setGdriveEnabled(e.target.checked)}
                className="rounded border-gray-300 text-blue-600"
              />
              Enable
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Google Drive Folder ID (optional)
            </label>
            <input
              type="text"
              value={gdriveFolderId}
              onChange={(e) => setGdriveFolderId(e.target.value)}
              placeholder="e.g. 1A2B3C4D5E..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              OAuth2 Client ID
            </label>
            <input
              type="text"
              value={gdriveClientId}
              onChange={(e) => setGdriveClientId(e.target.value)}
              placeholder="xxx.apps.googleusercontent.com"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Client Secret {config?.hasGdriveClientSecret ? '(Saved)' : ''}
              </label>
              <input
                type="password"
                value={gdriveClientSecret}
                onChange={(e) => setGdriveClientSecret(e.target.value)}
                placeholder={config?.hasGdriveClientSecret ? '••••••••' : 'Enter secret'}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Refresh Token {config?.hasGdriveRefreshToken ? '(Saved)' : ''}
              </label>
              <input
                type="password"
                value={gdriveRefreshToken}
                onChange={(e) => setGdriveRefreshToken(e.target.value)}
                placeholder={config?.hasGdriveRefreshToken ? '••••••••' : 'Enter token'}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Backup Settings'}
          </button>
        </div>
      </form>

      {/* Restore from JSON Snapshot */}
      <form onSubmit={handleRestoreSubmit} className="bg-white p-5 rounded-xl border border-red-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-gray-900 font-semibold">
            <RotateCcw className="w-5 h-5 text-red-600" />
            <h3>Restore from JSON Snapshot</h3>
          </div>
          <span className="text-xs font-medium text-red-700 bg-red-50 px-2.5 py-1 rounded-full border border-red-200">
            Super Admin Password Required
          </span>
        </div>

        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Restoring will replace all current menu, orders, shifts, and inventory data with the selected snapshot. Download a fresh snapshot first if you want to keep current records.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 text-sm font-semibold cursor-pointer border border-gray-300">
            <Upload className="w-4 h-4" />
            {restoreFileName ? 'Change JSON File' : 'Select Backup JSON'}
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleSnapshotFileChange}
              className="hidden"
            />
          </label>
          {restoreFileName && (
            <span className="text-xs font-mono text-gray-700">{restoreFileName}</span>
          )}
        </div>

        {restorePreview && (
          <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-200 text-xs text-gray-700 space-y-1.5">
            <p className="font-semibold text-gray-900">
              Snapshot Exported: {new Date(restorePreview.exportedAt).toLocaleString()}
            </p>
            <div className="flex flex-wrap gap-4 text-gray-600">
              <span>Users: <strong>{restorePreview.users}</strong></span>
              <span>Categories: <strong>{restorePreview.categories}</strong></span>
              <span>Products: <strong>{restorePreview.products}</strong></span>
              <span>Orders: <strong>{restorePreview.orders}</strong></span>
              <span>Shifts: <strong>{restorePreview.shifts}</strong></span>
            </div>
          </div>
        )}

        {parsedSnapshot && (
          <div className="flex flex-wrap items-end gap-3 pt-1">
            <div className="flex-1 min-w-[220px]">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Confirm Super Admin Password
              </label>
              <input
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Enter your admin password"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={restoring || !adminPassword.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4" />
              {restoring ? 'Restoring Database...' : 'Confirm & Restore Database'}
            </button>
          </div>
        )}
      </form>

      {/* Backup History */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200">
          <h3 className="text-sm font-bold text-gray-900">Backup History</h3>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-gray-900"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-gray-600 uppercase">
              <tr>
                <th className="px-4 py-2.5">Time</th>
                <th className="px-4 py-2.5">Filename</th>
                <th className="px-4 py-2.5">Trigger</th>
                <th className="px-4 py-2.5">Target</th>
                <th className="px-4 py-2.5">Size</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-gray-400">
                    No backups recorded yet.
                  </td>
                </tr>
              ) : (
                history.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2.5 whitespace-nowrap text-gray-600">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-gray-800">{log.filename}</td>
                    <td className="px-4 py-2.5">{log.trigger}</td>
                    <td className="px-4 py-2.5">{log.target}</td>
                    <td className="px-4 py-2.5">{(log.sizeBytes / 1024).toFixed(1)} KB</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold ${
                          log.status === 'SUCCESS'
                            ? 'bg-emerald-100 text-emerald-800'
                            : log.status === 'PARTIAL'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                        title={log.error || undefined}
                      >
                        {log.status === 'SUCCESS' && <CheckCircle2 className="w-3 h-3" />}
                        {log.status === 'PARTIAL' && <AlertTriangle className="w-3 h-3" />}
                        {log.status === 'FAILED' && <XCircle className="w-3 h-3" />}
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

