const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  printSilent: (payload) => ipcRenderer.invoke('print-thermal-silent', payload),
});

