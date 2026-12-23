// HostBridge · API mínima entre renderer y proceso principal.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('evadHost', {
  getBuildInfo: () => ipcRenderer.invoke('host:getBuildInfo'),
  getSettings: () => ipcRenderer.invoke('host:getSettings'),
  saveSettings: (s) => ipcRenderer.invoke('host:saveSettings', s),
  exportSummary: (text) => ipcRenderer.invoke('host:exportSummary', String(text)),
  onOperator: (cb) => { ipcRenderer.on('host:operator', () => cb()); },
});
