const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
  runPowerShell: (command) => ipcRenderer.invoke('run-powershell', command),
  saveFile: (data) => ipcRenderer.invoke('save-file', data),
  getPath: (name) => ipcRenderer.invoke('get-path', name),
  showOpenDialog: (options) => ipcRenderer.invoke('show-open-dialog', options),
  showSaveDialog: (options) => ipcRenderer.invoke('show-save-dialog', options),
  executeSystemAction: (action, payload) => ipcRenderer.invoke('execute-system-action', { action, payload }),
  checkIsAdmin: () => ipcRenderer.invoke('check-is-admin'),
  restartAsAdmin: () => ipcRenderer.invoke('restart-as-admin'),
  quitApp: () => ipcRenderer.send('app-quit'),
  minimizeApp: () => ipcRenderer.send('app-minimize'),
  maximizeApp: () => ipcRenderer.send('app-toggle-maximize'),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  platform: process.platform
});
