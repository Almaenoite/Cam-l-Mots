// desktop/preload.js — Pont sécurisé entre Electron (Windows) et web/js/auth.js
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cameleMotsDesktop', {
    openExternal: (url) => ipcRenderer.invoke('open-external', url),
    onAuthCallback: (callback) => {
        if (typeof callback !== 'function') return;
        ipcRenderer.on('auth-callback', (_event, url) => callback(url));
    }
});
