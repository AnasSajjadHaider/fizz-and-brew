const { app, BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn, execFileSync } = require('child_process');

let primaryWindow = null;
let customerWindow = null;
let backendProcess = null;
let pgStarted = false;

const PG_PORT = '5433';
const LOCAL_DB_URL = `postgresql://postgres@127.0.0.1:${PG_PORT}/fizzbrew`;

function getPgPaths() {
  const pgBinDir = path.join(process.resourcesPath, 'pgsql', 'bin');
  const pgDataDir = path.join(app.getPath('userData'), 'pgdata');
  const pgLogFile = path.join(app.getPath('userData'), 'postgres.log');
  return { pgBinDir, pgDataDir, pgLogFile };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startLocalPostgresAndBackend() {
  if (!app.isPackaged || backendProcess) return;

  const { pgBinDir, pgDataDir, pgLogFile } = getPgPaths();
  const backendDir = path.join(process.resourcesPath, 'backend');

  const initdbExe = path.join(pgBinDir, 'initdb.exe');
  const pgCtlExe = path.join(pgBinDir, 'pg_ctl.exe');
  const pgIsReadyExe = path.join(pgBinDir, 'pg_isready.exe');
  const createdbExe = path.join(pgBinDir, 'createdb.exe');
  const psqlExe = path.join(pgBinDir, 'psql.exe');

  // 1. Initialize local pgdata on first launch
  if (!fs.existsSync(path.join(pgDataDir, 'PG_VERSION'))) {
    fs.mkdirSync(pgDataDir, { recursive: true });
    execFileSync(initdbExe, ['-D', pgDataDir, '-U', 'postgres', '-A', 'trust', '--encoding=UTF8', '--locale=C'], {
      windowsHide: true,
    });
  }

  // 2. Start local PostgreSQL on port 5433
  execFileSync(pgCtlExe, ['-D', pgDataDir, '-o', `-p ${PG_PORT} -h 127.0.0.1`, '-l', pgLogFile, 'start'], {
    windowsHide: true,
  });
  pgStarted = true;

  // 3. Wait for PostgreSQL to accept connections
  for (let i = 0; i < 30; i++) {
    try {
      execFileSync(pgIsReadyExe, ['-h', '127.0.0.1', '-p', PG_PORT, '-U', 'postgres'], { windowsHide: true });
      break;
    } catch {
      await sleep(300);
    }
  }

  // 4. Create 'fizzbrew' database, apply schema, and seed menu on first run
  const dbCheck = execFileSync(
    psqlExe,
    ['-h', '127.0.0.1', '-p', PG_PORT, '-U', 'postgres', '-tAc', "SELECT 1 FROM pg_database WHERE datname='fizzbrew'"],
    { encoding: 'utf8', windowsHide: true }
  ).trim();

  if (dbCheck !== '1') {
    execFileSync(createdbExe, ['-h', '127.0.0.1', '-p', PG_PORT, '-U', 'postgres', 'fizzbrew'], { windowsHide: true });
    execFileSync(
      psqlExe,
      ['-h', '127.0.0.1', '-p', PG_PORT, '-U', 'postgres', '-d', 'fizzbrew', '-f', path.join(backendDir, 'schema.sql')],
      { windowsHide: true }
    );
    const seedEnv = {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      DATABASE_URL: LOCAL_DB_URL,
      DATABASE_URL_UNPOOLED: LOCAL_DB_URL,
    };
    execFileSync(process.execPath, [path.join(backendDir, 'seed.cjs')], { cwd: backendDir, env: seedEnv, windowsHide: true });
    execFileSync(process.execPath, [path.join(backendDir, 'seed-menu.cjs')], { cwd: backendDir, env: seedEnv, windowsHide: true });
  }

  // 5. Start bundled backend server pointing to local PostgreSQL
  const serverEntry = path.join(backendDir, 'server.cjs');
  backendProcess = spawn(process.execPath, [serverEntry], {
    cwd: backendDir,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      PORT: '5000',
      DATABASE_URL: LOCAL_DB_URL,
      DATABASE_URL_UNPOOLED: LOCAL_DB_URL,
    },
    stdio: 'ignore',
    windowsHide: true,
  });

  await sleep(1200);
}

function createWindows() {
  const displays = screen.getAllDisplays();
  const primaryDisplay = screen.getPrimaryDisplay();
  const secondaryDisplay = displays.find((d) => d.id !== primaryDisplay.id);

  // 1. Primary POS Window (Cashier Counter)
  primaryWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    title: 'Fizz & Brew POS Counter',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const startUrl = process.env.VITE_DEV_SERVER_URL || `file://${path.join(__dirname, '../dist/index.html')}`;
  primaryWindow.loadURL(startUrl);

  // 2. Secondary Display Window (Customer Facing Screen)
  if (secondaryDisplay) {
    const { x, y, width, height } = secondaryDisplay.bounds;
    customerWindow = new BrowserWindow({
      x,
      y,
      width,
      height,
      frame: false,
      fullscreen: true,
      title: 'Fizz & Brew Customer Display',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
    });

    const customerUrl = process.env.VITE_DEV_SERVER_URL
      ? `${process.env.VITE_DEV_SERVER_URL}/#/customer-display`
      : `file://${path.join(__dirname, '../dist/index.html')}#/customer-display`;

    customerWindow.loadURL(customerUrl);
  }

  primaryWindow.on('closed', () => {
    primaryWindow = null;
    if (customerWindow) {
      customerWindow.close();
      customerWindow = null;
    }
  });
}

app.on('will-quit', () => {
  if (backendProcess) {
    backendProcess.kill();
    backendProcess = null;
  }
  if (pgStarted && app.isPackaged) {
    try {
      const { pgBinDir, pgDataDir } = getPgPaths();
      execFileSync(path.join(pgBinDir, 'pg_ctl.exe'), ['-D', pgDataDir, 'stop', '-m', 'fast'], { windowsHide: true });
    } catch {
      // Ignore shutdown errors
    }
    pgStarted = false;
  }
});

// IPC handler for Silent 1-Click 80mm/58mm Thermal Printing
ipcMain.handle('print-thermal-silent', async (_event, { html, printerName }) => {
  if (!html) return { success: false, error: 'No slip HTML provided' };

  const printWin = new BrowserWindow({
    show: false,
    width: 340,
    height: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  try {
    await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

    const result = await new Promise((resolve) => {
      printWin.webContents.print(
        {
          silent: true,
          deviceName: printerName || undefined,
          printBackground: true,
          margins: { marginType: 'none' },
        },
        (success, failureReason) => {
          if (success) {
            resolve({ success: true });
          } else {
            resolve({ success: false, error: failureReason || 'Print failed' });
          }
        }
      );
    });

    return result;
  } catch (err) {
    return { success: false, error: err.message };
  } finally {
    if (!printWin.isDestroyed()) {
      printWin.close();
    }
  }
});

// IPC handler to query attached system printers
ipcMain.handle('get-printers', async () => {
  if (!primaryWindow) return [];
  try {
    const printers = await primaryWindow.webContents.getPrintersAsync();
    return printers;
  } catch (err) {
    console.error('Failed to get printers:', err);
    return [];
  }
});

app.whenReady().then(async () => {
  await startLocalPostgresAndBackend();
  createWindows();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
