const { app, BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');

let primaryWindow = null;
let customerWindow = null;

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

app.whenReady().then(createWindows);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
