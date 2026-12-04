const { app, BrowserWindow, screen, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn, execFileSync, spawnSync } = require('child_process');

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

// Write crash log to userData so we can inspect it
function writeCrashLog(msg) {
  try {
    const logPath = path.join(app.getPath('userData'), 'startup-error.log');
    const timestamp = new Date().toISOString();
    fs.appendFileSync(logPath, `[${timestamp}] ${msg}\n`);
  } catch (_) { }
}

async function startLocalPostgresAndBackend() {
  if (!app.isPackaged || backendProcess) return;

  const { pgBinDir, pgDataDir, pgLogFile } = getPgPaths();
  const backendDir = path.join(process.resourcesPath, 'backend');

  writeCrashLog(`Starting up. pgBinDir=${pgBinDir} pgDataDir=${pgDataDir} backendDir=${backendDir}`);
  writeCrashLog(`pgsql bin exists: ${fs.existsSync(pgBinDir)}`);
  writeCrashLog(`server.cjs exists: ${fs.existsSync(path.join(backendDir, 'server.cjs'))}`);

  const initdbExe = path.join(pgBinDir, 'initdb.exe');
  const pgCtlExe = path.join(pgBinDir, 'pg_ctl.exe');
  const pgIsReadyExe = path.join(pgBinDir, 'pg_isready.exe');
  const createdbExe = path.join(pgBinDir, 'createdb.exe');
  const psqlExe = path.join(pgBinDir, 'psql.exe');

  // Check binaries exist
  if (!fs.existsSync(initdbExe)) {
    writeCrashLog(`FATAL: initdb.exe not found at ${initdbExe}`);
    throw new Error(`PostgreSQL binaries not found.\nExpected: ${pgBinDir}\n\nPlease reinstall Fizz & Brew POS.`);
  }

  // 1. Initialize local pgdata on first launch
  if (!fs.existsSync(path.join(pgDataDir, 'PG_VERSION'))) {
    writeCrashLog('Running initdb (first launch)...');
    fs.mkdirSync(pgDataDir, { recursive: true });
    try {
      execFileSync(initdbExe, [
        '-D', pgDataDir,
        '-U', 'postgres',
        '-A', 'trust',
        '--encoding=UTF8',
        '--locale=C',
      ], { windowsHide: true, timeout: 60000 });
      writeCrashLog('initdb OK');
    } catch (err) {
      writeCrashLog(`initdb FAILED: ${err.message}\n${err.stderr || ''}`);
      throw new Error(`Database initialization failed.\n\n${err.message}\n\nTry running as Administrator.`);
    }
  }

  // 2. Stop any stale PostgreSQL on our port first
  try {
    execFileSync(pgCtlExe, ['-D', pgDataDir, 'stop', '-m', 'fast'], {
      windowsHide: true, timeout: 15000,
    });
    writeCrashLog('Stopped stale pg instance');
    await sleep(800);
  } catch (_) {
    // Not running — that's fine
  }

  // 3. Start local PostgreSQL on port 5433 (no -w flag = non-blocking start)
  writeCrashLog('Starting pg_ctl...');
  try {
    execFileSync(pgCtlExe, [
      '-D', pgDataDir,
      '-o', `-p ${PG_PORT} -h 127.0.0.1`,
      '-l', pgLogFile,
      'start',
    ], { windowsHide: true, timeout: 120000 }); // 2 min — antivirus scan can be slow
    pgStarted = true;
    writeCrashLog('pg_ctl start OK');
  } catch (err) {
    // ETIMEDOUT from pg_ctl itself is OK if postgres actually started —
    // fall through and let pg_isready confirm
    writeCrashLog(`pg_ctl start result: ${err.message} (will verify with pg_isready)`);
    pgStarted = true; // mark as started, pg_isready will confirm
  }

  // 4. Wait for PostgreSQL to accept connections (up to 60s — antivirus can be slow)
  writeCrashLog('Waiting for pg_isready...');
  let pgReady = false;
  for (let i = 0; i < 120; i++) {
    try {
      execFileSync(pgIsReadyExe, ['-h', '127.0.0.1', '-p', PG_PORT, '-U', 'postgres'], {
        windowsHide: true, timeout: 3000,
      });
      pgReady = true;
      writeCrashLog(`pg_isready OK after ${i * 500}ms`);
      break;
    } catch (_) {
      await sleep(500);
    }
  }
  if (!pgReady) {
    writeCrashLog('PostgreSQL never became ready after 60s');
    throw new Error(`PostgreSQL did not respond after 60 seconds.\n\nThis is usually caused by antivirus software blocking PostgreSQL.\nPlease add an exclusion for the app folder in your antivirus.\n\nCheck log: ${pgLogFile}`);
  }

  // 5. Create 'fizzbrew' database, apply schema, seed on first run
  try {
    // Check if DB exists
    const dbCheck = execFileSync(
      psqlExe,
      ['-h', '127.0.0.1', '-p', PG_PORT, '-U', 'postgres', '-tAc',
        "SELECT 1 FROM pg_database WHERE datname='fizzbrew'"],
      { encoding: 'utf8', windowsHide: true, timeout: 10000 }
    ).trim();

    if (dbCheck !== '1') {
      239dab2fe85718053cfbd4326f29a0dd8b747c3a3c66833f71d6380c7b986738e8aaa724f2b3591bc0b6df173698aa1c
      writeCrashLog('Creating fizzbrew DB...');
      execFileSync(createdbExe, ['-h', '127.0.0.1', '-p', PG_PORT, '-U', 'postgres', 'fizzbrew'], {
        windowsHide: true, timeout: 10000,
      });
    }

    // Check if schema is applied (Unit table is a good canary)
    const tableCheck = execFileSync(
      psqlExe,
      ['-h', '127.0.0.1', '-p', PG_PORT, '-U', 'postgres', '-d', 'fizzbrew', '-tAc',
        "SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='Unit' LIMIT 1"],
      { encoding: 'utf8', windowsHide: true, timeout: 10000 }
    ).trim();

    if (tableCheck !== '1') {
      writeCrashLog('Applying schema.sql...');
      // Use ON_ERROR_STOP so psql fails fast on schema errors
      execFileSync(psqlExe, [
        '-h', '127.0.0.1', '-p', PG_PORT, '-U', 'postgres',
        '-d', 'fizzbrew',
        '-v', 'ON_ERROR_STOP=1',
        '-f', path.join(backendDir, 'schema.sql'),
      ], { windowsHide: true, timeout: 120000 });
      writeCrashLog('schema.sql applied OK');

      const seedEnv = {
        ...process.env,
        ELECTRON_RUN_AS_NODE: '1',
        DATABASE_URL: LOCAL_DB_URL,
        DATABASE_URL_UNPOOLED: LOCAL_DB_URL,
      };
      writeCrashLog('Running seed.cjs...');
      execFileSync(process.execPath, [path.join(backendDir, 'seed.cjs')], {
        cwd: backendDir, env: seedEnv, windowsHide: true, timeout: 120000,
      });
      writeCrashLog('Running seed-menu.cjs...');
      execFileSync(process.execPath, [path.join(backendDir, 'seed-menu.cjs')], {
        cwd: backendDir, env: seedEnv, windowsHide: true, timeout: 120000,
      });
      writeCrashLog('DB seeding done');
    } else {
      writeCrashLog('Schema already applied, skipping seed');
    }
  } catch (err) {
    writeCrashLog(`DB setup FAILED: ${err.message}`);
    throw new Error(`Database setup failed.\n\n${err.message}`);
  }

  // 6. Start bundled backend server
  writeCrashLog('Starting backend server...');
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

  backendProcess.on('exit', (code) => {
    writeCrashLog(`Backend server exited with code ${code}`);
  });

  await sleep(1500);
  writeCrashLog('Backend server spawned, waiting 1.5s done');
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
      execFileSync(path.join(pgBinDir, 'pg_ctl.exe'), ['-D', pgDataDir, 'stop', '-m', 'fast'], {
        windowsHide: true, timeout: 10000,
      });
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
    writeCrashLog(`Failed to get printers: ${err.message}`);
    return [];
  }
});

app.whenReady().then(async () => {
  try {
    await startLocalPostgresAndBackend();
    createWindows();
  } catch (err) {
    writeCrashLog(`FATAL startup error: ${err.message}`);
    // Show a proper error dialog instead of silently dying
    const logPath = path.join(app.getPath('userData'), 'startup-error.log');
    await dialog.showMessageBox({
      type: 'error',
      title: 'Fizz & Brew POS — Startup Error',
      message: 'The application could not start.',
      detail: `${err.message}\n\nError log: ${logPath}`,
      buttons: ['Close'],
    });
    app.quit();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
