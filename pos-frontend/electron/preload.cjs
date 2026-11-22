const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  printSilent: (payload) => ipcRenderer.invoke('print-thermal-silent', payload),
  getPrinters: () => ipcRenderer.invoke('get-printers'),
});
